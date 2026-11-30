'use strict';
/**
 * api.js — API операционной системы для приложений (WebSAOS API 2.0).
 *
 * Приложения работают в <iframe> с песочницей (непрозрачный origin) и не имеют прямого
 * доступа к ОС. Единственный канал — postMessage: в код приложения автоматически
 * вставляется клиентский скрипт, создающий объект `saos` с Promise-методами.
 *
 *   приложение:  saos.fs.read('/Мой файл.txt')            → parent.postMessage({__saos:'call', id, method, args})
 *   ОС:          OSAPI.dispatch() → обработчик → iframe.contentWindow.postMessage({__saos:'result', id, ok, …})
 *
 * Разрешения: каждое приложение имеет список perms (выданные) и denied (отклонённые).
 * При первом обращении к группе методов без разрешения ОС спрашивает пользователя.
 * «Доверенные» приложения (sandbox === false, режим совместимости с 1.13) проверок не проходят.
 */

/** Описание групп разрешений (используется в редакторе и диалогах) */
const PERMS = {
  notify: { name: 'Уведомления', desc: 'показывать уведомления ОС' },
  window: { name: 'Окно', desc: 'менять заголовок/размер и закрывать своё окно' },
  dialog: { name: 'Диалоги', desc: 'показывать системные диалоги alert/confirm/prompt' },
  system: { name: 'Система', desc: 'читать версию ОС и имя пользователя' },
  storage: { name: 'Хранилище', desc: 'личное хранилище приложения (изолировано от других)' },
  game: { name: 'Рекорды', desc: 'сохранять рекорды и читать таблицы лидеров' },
  theme: { name: 'Тема', desc: 'читать и менять тему оформления ОС' },
  fs: { name: 'Файлы', desc: 'читать и изменять файлы пользователя' },
  apps: { name: 'Приложения', desc: 'получать список и запускать приложения' },
};

/** Разрешения по умолчанию для приложений, установленных из файла */
const DEFAULT_PERMS = ['notify', 'window', 'dialog', 'system', 'storage', 'game'];

/** Клиентский скрипт, который вставляется в каждое приложение.
 *  Внимание: без template literals и без строки "</script>" — он встраивается в srcdoc. */
const SHIM_SRC = [
  '(function () {',
  '  if (window.saos) return;',
  '  var seq = 0, pending = {}, listeners = {};',
  '  function call(method, args) {',
  '    return new Promise(function (resolve, reject) {',
  '      var id = ++seq;',
  '      pending[id] = { resolve: resolve, reject: reject };',
  '      parent.postMessage({ __saos: "call", id: id, method: method, args: args || [] }, "*");',
  '    });',
  '  }',
  '  window.addEventListener("message", function (e) {',
  '    var d = e.data;',
  '    if (!d || d.__saos !== "result" || !pending[d.id]) return;',
  '    var p = pending[d.id];',
  '    delete pending[d.id];',
  '    if (d.ok) p.resolve(d.result); else p.reject(new Error(d.error || "API error"));',
  '  });',
  '  window.addEventListener("message", function (e) {',
  '    var d = e.data;',
  '    if (!d || d.__saos !== "event") return;',
  '    (listeners[d.event] || []).forEach(function (cb) { try { cb(d.data); } catch (err) { console.error("[saos] listener", err); } });',
  '  });',
  '  function ns(methods) {',
  '    var o = {};',
  '    methods.forEach(function (m) {',
  '      var short = m.indexOf(".") >= 0 ? m.slice(m.indexOf(".") + 1) : m;',
  '      o[short] = function () { return call(m, Array.prototype.slice.call(arguments)); };',
  '    });',
  '    return o;',
  '  }',
  '  window.saos = {',
  '    version: "2.0",',
  '    call: call,',
  '    on: function (event, cb) { (listeners[event] = listeners[event] || []).push(cb); },',
  '    notify: function (msg, type) { return call("notify.notify", [msg, type]); },',
  '    window: ns(["window.setTitle", "window.setSize", "window.close", "window.getId"]),',
  '    dialog: ns(["dialog.alert", "dialog.confirm", "dialog.prompt"]),',
  '    system: ns(["system.info"]),',
  '    storage: ns(["storage.get", "storage.set", "storage.remove", "storage.keys"]),',
  '    game: ns(["game.submitScore", "game.leaderboard"]),',
  '    theme: ns(["theme.get", "theme.list", "theme.apply", "theme.setVar"]),',
  '    fs: ns(["fs.list", "fs.read", "fs.write", "fs.mkdir", "fs.remove", "fs.exists", "fs.move"]),',
  '    apps: ns(["apps.list", "apps.launch"])',
  '  };',
  '  window.dispatchEvent(new Event("saos-ready"));',
  '})();',
].join('\n');

const OSAPI = {
  /** Без allow-same-origin: приложение не имеет доступа к родительскому окну */
  SANDBOX_ISOLATED: 'allow-scripts allow-forms allow-modals allow-popups allow-downloads',
  /** Режим совместимости с 1.13 (прямой доступ к parent) */
  SANDBOX_TRUSTED: 'allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-downloads',

  /** contentWindow → контекст приложения */
  contexts: new WeakMap(),
  /** appId → контекст */
  byApp: new Map(),
  _permQueue: Promise.resolve(),
  _themeTimer: null,

  init() {
    window.addEventListener('message', e => this.onMessage(e));
  },

  /** Привязать iframe к приложению */
  attach(iframe, { appId, winId, trusted }) {
    const ctx = { iframe, appId, winId, trusted: !!trusted };
    this.contexts.set(iframe.contentWindow, ctx);
    this.byApp.set(appId, ctx);
    return ctx;
  },

  detach(appId) { this.byApp.delete(appId); },

  /** Собрать HTML приложения с клиентским API-скриптом (сохраняем <head>, чтобы не ломать режим документа) */
  buildSrcdoc(code) {
    const src = String(code || '');
    const shim = '<script>' + SHIM_SRC + '</' + 'script>';
    if (/<head[^>]*>/i.test(src)) return src.replace(/<head[^>]*>/i, m => m + shim);
    if (/<html[^>]*>/i.test(src)) return src.replace(/<html[^>]*>/i, m => m + '<head>' + shim + '</head>');
    if (/<body[^>]*>/i.test(src)) return src.replace(/<body[^>]*>/i, m => m + shim);
    return shim + src;
  },

  // ------------------------------ transport ------------------------------
  onMessage(e) {
    const d = e.data;
    if (!d || d.__saos !== 'call' || typeof d.method !== 'string') return;
    const ctx = this.contexts.get(e.source);
    if (!ctx) return; // сообщение не от нашего приложения
    this.dispatch(ctx, d).then(
      result => this.reply(ctx, d.id, true, result),
      err => this.reply(ctx, d.id, false, String((err && err.message) || err)),
    );
  },

  reply(ctx, id, ok, payload) {
    if (!ctx.iframe.isConnected) return;
    const win = ctx.iframe.contentWindow;
    if (!win) return;
    try {
      win.postMessage({ __saos: 'result', id, ok, result: ok ? payload : undefined, error: ok ? undefined : payload }, '*');
    } catch (e) { console.warn('[saos] reply failed', e); }
  },

  async dispatch(ctx, { method, args }) {
    const dot = method.indexOf('.');
    const ns = dot > 0 ? method.slice(0, dot) : '';
    const name = dot > 0 ? method.slice(dot + 1) : '';
    const group = this.handlers[ns];
    const fn = group ? group[name] : null;
    if (typeof fn !== 'function') throw new Error(`Неизвестный метод API: ${method}`);
    if (!ctx.trusted) await this.ensurePerm(ctx, ns);
    return fn(ctx, Array.isArray(args) ? args : []);
  },

  // ------------------------------ разрешения ------------------------------
  async ensurePerm(ctx, perm) {
    const app = VFS.apps[ctx.appId];
    if (!app) throw new Error('Приложение не найдено');
    if (!Array.isArray(app.perms)) app.perms = [];
    if (!Array.isArray(app.denied)) app.denied = [];
    if (app.perms.includes(perm)) return;
    if (app.denied.includes(perm)) throw new Error(`Приложению запрещён доступ: ${(PERMS[perm] || {}).name || perm}`);
    // Запросы к пользователю выполняются строго по очереди
    const run = this._permQueue.then(() => this.askPerm(app, perm));
    this._permQueue = run.catch(() => false);
    const granted = await run;
    if (!granted) throw new Error(`Пользователь отклонил доступ: ${(PERMS[perm] || {}).name || perm}`);
  },

  async askPerm(app, perm) {
    const p = PERMS[perm] || { name: perm, desc: '' };
    const ok = await MODAL.confirm(
      `Приложение «${app.name}» запрашивает доступ — ${p.name}: ${p.desc}.`,
      { title: '🔐 Запрос разрешения', okText: 'Разрешить', cancelText: 'Отклонить' },
    );
    if (ok) app.perms.push(perm); else app.denied.push(perm);
    await VFS.saveApps();
    notify(ok ? `«${app.name}»: разрешение «${p.name}» выдано` : `«${app.name}»: в доступе отказано`, ok ? 'success' : 'info');
    return ok;
  },

  // ------------------------------ события ОС → приложение ------------------------------
  /** Отправить событие всем окнам приложения */
  emitTo(appId, event, data) {
    const ctx = this.byApp.get(appId);
    if (!ctx || !ctx.iframe.isConnected) return;
    try { ctx.iframe.contentWindow.postMessage({ __saos: 'event', event, data }, '*'); } catch (e) { /* окно могло закрыться */ }
  },

  /** Событие "theme" — с дебаунсом, чтобы не спамить при движении ползунков */
  emitTheme() {
    clearTimeout(this._themeTimer);
    this._themeTimer = setTimeout(() => {
      const t = VFS.config.theme || {};
      const vars = {};
      for (const k in t) if (k.startsWith('--')) vars[k] = t[k];
      this.byApp.forEach((ctx, appId) => this.emitTo(appId, 'theme', { preset: t.preset || null, vars }));
    }, 300);
  },

  // ------------------------------ обработчики методов ------------------------------
  handlers: {
    notify: {
      async notify(ctx, [msg, type]) {
        notify(msg, ['info', 'success', 'error'].includes(type) ? type : 'info');
        return true;
      },
    },
    window: {
      setTitle(ctx, [title]) { WM.setTitle(ctx.winId, String(title ?? '')); return true; },
      setSize(ctx, [w, h]) { WM.setSize(ctx.winId, w, h); return true; },
      close(ctx) { WM.close(ctx.winId, true); return true; },
      getId(ctx) { return ctx.winId; },
    },
    dialog: {
      alert(ctx, [msg, title]) { return MODAL.alert(msg, title || 'Сообщение'); },
      confirm(ctx, [msg, title]) { return MODAL.confirm(msg, { title: title || 'Подтверждение' }); },
      prompt(ctx, [msg, def, title]) { return MODAL.prompt(msg, { title: title || 'Ввод', value: def ?? '' }); },
    },
    system: {
      info() {
        return {
          version: OS.version,
          user: VFS.currentUser,
          uptime: Math.round((Date.now() - OS.bootedAt) / 1000),
          preset: (VFS.config.theme || {}).preset || null,
          online: navigator.onLine,
        };
      },
    },
    storage: {
      async get(ctx, [key]) { return (await VFS.appData(ctx.appId))[String(key)]; },
      async set(ctx, [key, value]) {
        const d = await VFS.appData(ctx.appId);
        d[String(key)] = value === undefined ? null : value;
        await VFS.saveAppData(ctx.appId);
        return true;
      },
      async remove(ctx, [key]) {
        const d = await VFS.appData(ctx.appId);
        delete d[String(key)];
        await VFS.saveAppData(ctx.appId);
        return true;
      },
      async keys(ctx) { return Object.keys(await VFS.appData(ctx.appId)); },
    },
    game: {
      async submitScore(ctx, [gameId, score]) { return GameService.submitScore(gameId ?? ctx.appId, score); },
      leaderboard(ctx, [gameId]) { return GameService.getLeaderboard(gameId ?? ctx.appId); },
    },
    theme: {
      get() {
        const t = VFS.config.theme || {};
        const vars = {};
        for (const k in t) if (k.startsWith('--')) vars[k] = t[k];
        return { preset: t.preset || null, light: !!t.isLightMode, vars };
      },
      list() { return Object.entries(Themes).map(([id, t]) => ({ id, name: t.name })); },
      apply(ctx, [id]) {
        if (!Themes[id]) throw new Error('Тема не найдена: ' + id);
        CC.applyThemePreset(id);
        return true;
      },
      setVar(ctx, [name, value]) {
        if (!/^--[a-z0-9_-]+$/i.test(String(name))) throw new Error('Имя CSS-переменной должно начинаться с "--"');
        OS.setVar(String(name), String(value));
        return true;
      },
    },
    fs: {
      list(ctx, [path]) { return VFS.list(path || '/'); },
      read(ctx, [path]) {
        const c = VFS.read(path);
        if (c === null) throw new Error('Файл не найден: ' + path);
        return c;
      },
      write(ctx, [path, content]) {
        const p = VFS.write(path, content ?? '');
        if (!p) throw new Error('Нельзя записать файл по пути ' + path);
        VFS.saveFiles();
        FM.refreshIfOpen();
        return p;
      },
      mkdir(ctx, [path]) {
        const p = VFS.mkdir(path);
        VFS.saveFiles();
        FM.refreshIfOpen();
        return p;
      },
      remove(ctx, [path]) {
        const n = VFS.remove(path);
        VFS.saveFiles();
        FM.refreshIfOpen();
        return n;
      },
      exists(ctx, [path]) { return VFS.exists(path); },
      move(ctx, [src, dst]) {
        const r = VFS.move(src, dst);
        if (!r.ok) throw new Error(r.error);
        VFS.saveFiles();
        FM.refreshIfOpen();
        return r.path;
      },
    },
    apps: {
      list() {
        return Object.entries(VFS.apps).map(([id, a]) => ({ id, name: a.name, icon: a.icon, type: a.type }));
      },
      launch(ctx, [id]) {
        if (!VFS.apps[id]) throw new Error('Приложение не найдено: ' + id);
        WM.runApp(id);
        return true;
      },
    },
  },
};
