'use strict';
/**
 * vfs.js — хранилище WebSAOS 2.0.
 *
 *  • idb  — тонкая обёртка над IndexedDB (одна object store «store», ключ → значение).
 *  • VFS  — виртуальная файловая система (плоская карта "путь → запись"),
 *           конфиг пользователя, список пользователей, приложения, папки стола,
 *           а также изолированное ключевое хранилище для приложений (API saos.storage).
 *
 * Соглашения о путях: каталоги заканчиваются на «/», корень — «/».
 * Запись файла:  { type: 'file', content: string, modified: number }
 * Запись каталога: { type: 'dir' }
 */

// ---------------------------------------------------------------------------
// IndexedDB
// ---------------------------------------------------------------------------
window.idb = {
  db: null,

  /** Открыть базу (создать при первом запуске) */
  init() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('WebSAOS_VFS', 1);
      req.onupgradeneeded = e => {
        if (!e.target.result.objectStoreNames.contains('store')) {
          e.target.result.createObjectStore('store');
        }
      };
      req.onsuccess = e => { this.db = e.target.result; resolve(); };
      req.onerror = () => reject(req.error || new Error('Не удалось открыть IndexedDB'));
      req.onblocked = () => reject(new Error('IndexedDB заблокирована другой вкладкой'));
    });
  },

  /** Прочитать значение по ключу (undefined, если нет) */
  get(key) {
    return new Promise((resolve, reject) => {
      const req = this.db.transaction('store').objectStore('store').get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  /** Записать значение (резолвится после подтверждения транзакции) */
  set(key, val) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('store', 'readwrite');
      tx.objectStore('store').put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  },

  /** Удалить ключ */
  del(key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('store', 'readwrite');
      tx.objectStore('store').delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  /** Все ключи */
  keys() {
    return new Promise((resolve, reject) => {
      const req = this.db.transaction('store').objectStore('store').getAllKeys();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  /** Полная очистка */
  clear() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('store', 'readwrite');
      tx.objectStore('store').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },
};

// ---------------------------------------------------------------------------
// Виртуальная файловая система
// ---------------------------------------------------------------------------
window.VFS = {
  currentUser: '',
  users: {},     // { имя: { icon, pass } }
  apps: {},      // { id: { name, icon, type:'internal'|'url', code|url, deskFolderId, sandbox, perms, denied, storeId, desc } }
  folders: {},   // { id: { name } }  — папки рабочего стола
  config: {},    // настройки текущего пользователя
  files: {},     // { '/путь/': {type:'dir'} | '/путь/файл': {type:'file', content} }
  _appData: {},  // кэш хранилищ приложений { appId: {key: value} }

  // ------------------------- Пользователи -------------------------
  async loadSystem() {
    await window.idb.init();
    this.users = (await window.idb.get('websaos_users_data')) || { Admin: { icon: '👑', pass: '' } };
  },

  async saveUsers() { await window.idb.set('websaos_users_data', this.users); },

  /** Загрузить все данные пользователя */
  async loadUser(user) {
    this.currentUser = user;
    this.apps = (await window.idb.get(`apps_${user}`)) || {};
    this.folders = (await window.idb.get(`desk_folders_${user}`)) || {};
    this.config = (await window.idb.get(`websaos_config_${user}`)) || {};
    this.files = await window.idb.get(`files_${user}`);
    this._appData = {};
    if (!this.files || Object.keys(this.files).length === 0) {
      this.files = {
        '/': { type: 'dir' },
        '/Добро пожаловать.txt': {
          type: 'file',
          content: [
            'WebSAOS 2.0 — браузерная операционная система.',
            '',
            'Что нового:',
            '  • Меню «Пуск» с поиском (кнопка 📱 или Alt+S)',
            '  • Часы и центр уведомлений в трее (справа внизу)',
            '  • Менеджер задач (Alt+M)',
            '  • Горячие клавиши и переключение окон Alt+Tab / Alt+X',
            '  • Терминал с командами: help, ls, cat, theme, neofetch...',
            '  • API для приложений saos.* — см. Каталог приложений и файл API.md',
            '',
            'Горячие клавиши: Alt+S Пуск · Alt+T Терминал · Alt+E Файлы · Alt+M Задачи ·',
            '  Alt+D Свернуть всё · Alt+Tab / Alt+X Переключение окон · Esc Закрыть меню',
          ].join('\n'),
        },
        '/API.txt': { type: 'file', content: this.apiHelpText() },
      };
      await this.saveFiles();
    }
    this.migrateLegacyApps();
  },

  /** Краткая справка по API для пользователей без интернета */
  apiHelpText() {
    return [
      'API ПРИЛОЖЕНИЙ WebSAOS 2.0 (объект saos внутри приложения)',
      '',
      'Все методы асинхронные (возвращают Promise).',
      '',
      'saos.notify(текст, тип)                   — уведомление ОС (info/success/error)',
      'saos.window.setTitle(текст)              — заголовок окна приложения',
      'saos.window.setSize(ширина, высота)      — размер окна',
      'saos.window.close()                      — закрыть окно',
      'saos.dialog.alert / confirm / prompt     — системные диалоги',
      'saos.system.info()                       — версия, пользователь, аптайм',
      'saos.storage.get/set/remove/keys(key)    — личное хранилище приложения',
      'saos.game.submitScore(id, очки)          — сохранить рекорд',
      'saos.game.leaderboard(id)                — таблица рекордов',
      'saos.theme.get() / list() / apply(id)    — темы',
      'saos.theme.setVar(\'--accent\', \'#f00\')   — CSS-переменная',
      'saos.fs.list(\'/\') / read / write / mkdir / remove / exists / move',
      'saos.apps.list() / saos.apps.launch(id)',
      'saos.on(\'close\' | \'theme\', cb)           — события от ОС',
      '',
      'Разрешения (fs, apps, theme) запрашиваются у пользователя при первом обращении.',
    ].join('\r\n');
  },

  /** Приложения из 1.13 не имеют флага sandbox — считаем их «доверенными»,
   *  чтобы они продолжили работать (у них был прямой доступ к parent). */
  migrateLegacyApps() {
    let changed = false;
    for (const id in this.apps) {
      const a = this.apps[id];
      if (a.sandbox === undefined) { a.sandbox = false; changed = true; }
      if (!Array.isArray(a.perms)) a.perms = [];
      if (!Array.isArray(a.denied)) a.denied = [];
    }
    if (changed) this.saveApps();
  },

  // ------------------------- Сохранение -------------------------
  saveApps() { return window.idb.set(`apps_${this.currentUser}`, this.apps).then(() => OS.updateStorageChart()); },
  saveFolders() { return window.idb.set(`desk_folders_${this.currentUser}`, this.folders); },
  saveConfig() { return window.idb.set(`websaos_config_${this.currentUser}`, this.config); },
  saveFiles() { return window.idb.set(`files_${this.currentUser}`, this.files).then(() => OS.updateStorageChart()); },

  // ------------------------- Пути -------------------------
  /** Нормализовать путь: «a/../b/./c» → «/b/c»; каталоги получают «/» на конце */
  normalize(path, asDir = false) {
    const str = String(path == null ? '/' : path).replace(/\\/g, '/').trim();
    const isDirInput = str === '' || str === '/' || str.endsWith('/');
    const parts = [];
    for (const seg of str.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') { parts.pop(); continue; }
      parts.push(seg);
    }
    const joined = '/' + parts.join('/');
    if (joined === '/') return '/';
    const isDir = asDir || isDirInput;
    return joined + (isDir ? '/' : '');
  },

  isDirPath(path) { return this.normalize(path).endsWith('/'); },

  exists(path) { return Object.prototype.hasOwnProperty.call(this.files, this.normalize(path)); },

  /** Является ли path каталогом (или корнем) */
  isDir(path) {
    const p = this.normalize(path);
    return p === '/' || (this.files[p] && this.files[p].type === 'dir');
  },

  fileName(path) {
    const p = this.normalize(path);
    const parts = p.split('/').filter(Boolean);
    return parts[parts.length - 1] || '/';
  },

  parentDir(path) {
    const p = this.normalize(path);
    const parts = p.split('/').filter(Boolean);
    parts.pop();
    return parts.length ? '/' + parts.join('/') + '/' : '/';
  },

  /** Содержит ли path подстроку name (нужно для безопасности move/rename) */
  isInside(child, ancestorDir) {
    const c = this.normalize(child, true);
    const a = this.normalize(ancestorDir, true);
    return c.startsWith(a);
  },

  // ------------------------- Чтение -------------------------
  /** Содержимое файла или null */
  read(path) {
    const rec = this.files[this.normalize(path)];
    return rec && rec.type === 'file' ? (rec.content ?? '') : null;
  },

  /** Список записей каталога: [{ name, path, type:'dir'|'file', size, modified }] */
  list(dirPath = '/') {
    const dir = this.normalize(dirPath, true);
    const seen = new Set();
    const out = [];
    for (const key in this.files) {
      if (key === dir || !key.startsWith(dir)) continue;
      const rel = key.slice(dir.length);
      if (!rel) continue;
      if (rel.includes('/')) {
        const name = rel.slice(0, rel.indexOf('/'));
        const dpath = dir + name + '/';
        if (seen.has(dpath)) continue;
        seen.add(dpath);
        out.push({ name, path: dpath, type: 'dir', size: 0, modified: this.files[key].modified || 0 });
      } else {
        const rec = this.files[key];
        out.push({ name: rel, path: key, type: 'file', size: (rec.content || '').length, modified: rec.modified || 0 });
      }
    }
    out.sort((a, b) => (b.type === 'dir') - (a.type === 'dir') || a.name.localeCompare(b.name, 'ru'));
    return out;
  },

  // ------------------------- Запись -------------------------
  /** Создать каталог (и все родительские) */
  mkdir(path) {
    const p = this.normalize(path, true);
    const parts = p.split('/').filter(Boolean);
    let cur = '/';
    this.files['/'] = { type: 'dir' };
    for (const seg of parts) { cur += seg + '/'; if (!this.files[cur]) this.files[cur] = { type: 'dir' }; }
    return p;
  },

  /** Записать текст в файл (родительские каталоги создаются автоматически) */
  write(path, content) {
    const p = this.normalize(path);
    if (p === '/') return false;
    this.mkdir(this.parentDir(p));
    const prev = this.files[p];
    this.files[p] = { type: 'file', content: String(content ?? ''), modified: Date.now(), created: prev?.created || Date.now() };
    return p;
  },

  /** Удалить файл или каталог рекурсивно. Возвращает число удалённых записей. */
  remove(path) {
    const p = this.normalize(path);
    if (p === '/') return 0;
    if (p.endsWith('/')) {
      const keys = Object.keys(this.files).filter(k => k.startsWith(p));
      keys.forEach(k => delete this.files[k]);
      return keys.length;
    }
    if (this.files[p]) { delete this.files[p]; return 1; }
    return 0;
  },

  /** Переместить файл/каталог в другой каталог. Безопасно: нельзя переместить каталог в самого себя. */
  move(srcPath, dstDir) {
    const src = this.normalize(srcPath);
    const dst = this.normalize(dstDir, true);
    if (src === '/') return { ok: false, error: 'Нельзя переместить корень' };
    if (!this.files[src] && !this.files[src + '/']) return { ok: false, error: 'Источник не найден' };
    if (!this.isDir(dst)) return { ok: false, error: 'Цель не является каталогом' };
    const srcDir = src.endsWith('/') ? src : src + '/';
    if (this.isInside(dst, srcDir)) return { ok: false, error: 'Нельзя переместить каталог внутрь самого себя' };
    const isDirSrc = !!this.files[srcDir];
    const newBase = dst + this.fileName(src) + (isDirSrc ? '/' : '');
    if (this.files[newBase]) return { ok: false, error: 'В целевом каталоге уже есть запись с таким именем' };
    // Сначала собираем ключи, потом переносим — не мутируем объект во время обхода.
    const keys = isDirSrc ? Object.keys(this.files).filter(k => k.startsWith(srcDir)) : [src];
    for (const k of keys) {
      const nk = newBase + (isDirSrc ? k.slice(srcDir.length) : '');
      this.files[nk] = this.files[k];
    }
    for (const k of keys) delete this.files[k];
    return { ok: true, path: newBase, moved: keys.length };
  },

  /** Переименовать файл или каталог в том же каталоге */
  rename(path, newName) {
    const clean = String(newName || '').replace(/[/\\]/g, '').trim();
    if (!clean) return { ok: false, error: 'Пустое имя' };
    const p = this.normalize(path);
    const isDirSrc = p.endsWith('/');
    const target = this.parentDir(p) + clean + (isDirSrc ? '/' : '');
    if (target === p) return { ok: true, path: p };
    if (this.files[target]) return { ok: false, error: 'Имя уже занято' };
    const keys = isDirSrc ? Object.keys(this.files).filter(k => k.startsWith(p)) : [p];
    for (const k of keys) this.files[target + (isDirSrc ? k.slice(p.length) : '')] = this.files[k];
    for (const k of keys) delete this.files[k];
    return { ok: true, path: target };
  },

  /** Количество файлов и суммарный размер */
  stats() {
    let files = 0, bytes = 0;
    for (const k in this.files) {
      const r = this.files[k];
      if (r.type === 'file') { files++; bytes += (r.content || '').length; }
    }
    return { files, dirs: Object.keys(this.files).length - files, bytes };
  },

  // ------------------------- Хранилище приложений (API saos.storage) -------------------------
  appDataKey(appId) { return `appdata_${this.currentUser}_${appId}`; },

  /** Получить объект-хранилище приложения (кэшируется) */
  async appData(appId) {
    if (!this._appData[appId]) {
      const raw = await window.idb.get(this.appDataKey(appId));
      this._appData[appId] = raw && typeof raw === 'object' ? raw : {};
    }
    return this._appData[appId];
  },

  saveAppData(appId) { return window.idb.set(this.appDataKey(appId), this._appData[appId] || {}); },

  /** Удалить данные приложения (при удалении приложения) */
  async removeAppData(appId) {
    delete this._appData[appId];
    await window.idb.del(this.appDataKey(appId));
  },
};
