'use strict';
/**
 * apps.js — установка, менеджер и редактор приложений WebSAOS 2.0.
 *
 * Модель приложения (VFS.apps[id]):
 *   { name, icon, type:'internal'|'url', code|url, desc, deskFolderId,
 *     sandbox: bool,        // true — песочница + API, false — доверенный режим (совместимость с 1.13)
 *     perms: string[],      // выданные группы разрешений (ключи PERMS)
 *     denied: string[],     // отклонённые пользователем
 *     storeId?: string }    // идентификатор в каталоге, если установлено из него
 */

const APPS = {
  /** Шаблон нового приложения */
  BLANK: `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<style>
  body { font-family: system-ui, sans-serif; margin: 0; padding: 20px; background: #0f1720; color: #e6eef8; }
  button { padding: 8px 14px; border-radius: 8px; border: 1px solid #2b8cff; background: #2b8cff; color: #fff; cursor: pointer; }
  pre { background: rgba(255,255,255,0.06); padding: 10px; border-radius: 8px; }
</style>
</head>
<body>
  <h1>Привет, WebSAOS!</h1>
  <p>Это пустое приложение. Код редактируется в «Редакторе приложения». Доступен API <code>saos.*</code>.</p>
  <button onclick="saos.notify('Работает!', 'success')">Показать уведомление</button>
  <button onclick="saos.system.info().then(i => document.getElementById('out').textContent = JSON.stringify(i, null, 2))">system.info()</button>
  <pre id="out"></pre>
</body>
</html>`,

  init() {
    OS.$('#app-upload').addEventListener('change', e => this.onInstallFile(e));
  },

  pickInstallFile() { OS.$('#app-upload').click(); },

  /** Установить приложение из выбранного файла (.html / .js) */
  async onInstallFile(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const code = await OS.readFileAsText(file);
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      const name = file.name.replace(/\.[^./]+$/, '');
      const id = this.install({ name, code, ext });
      notify(`Приложение «${name}» установлено`, 'success');
      DESK.render();
      this.renderManager();
      WM.runApp(id);
    } catch (err) {
      notify('Не удалось прочитать файл: ' + err.message, 'error');
    }
  },

  /** Установить приложение из файла виртуальной ФС */
  async installFromVFS(path) {
    const content = VFS.read(path);
    if (content === null) return notify('Файл не найден', 'error');
    const name = VFS.fileName(path).replace(/\.[^./]+$/, '');
    const ext = (VFS.fileName(path).split('.').pop() || '').toLowerCase();
    const id = this.install({ name, code: content, ext, icon: ext === 'js' ? '📜' : '🚀' });
    notify(`«${name}» установлено как приложение`, 'success');
    DESK.render();
    this.renderManager();
    return id;
  },

  /**
   * Установить приложение из кода. Возвращает id.
   * .js-файлы оборачиваются в минимальный HTML-документ.
   */
  install({ name, icon = '🚀', code, desc = '', ext = 'html', perms = DEFAULT_PERMS, sandbox = true, storeId = null }) {
    let html = String(code || '');
    if (ext === 'js' || ext === 'mjs') {
      html = '<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;margin:16px;background:#111;color:#eee}</style></head><body><script>\n'
        + html.replace(/<\/script/gi, '<\\/script') + '\n</' + 'script></body></html>';
    }
    const id = OS.uid('app');
    VFS.apps[id] = {
      name: String(name || 'Приложение').slice(0, 40),
      icon: String(icon || '🚀').slice(0, 4),
      type: 'internal',
      code: html,
      desc: String(desc || '').slice(0, 120),
      deskFolderId: null,
      sandbox: sandbox !== false,
      perms: [...perms],
      denied: [],
      installed: Date.now(),
    };
    if (storeId) VFS.apps[id].storeId = storeId;
    VFS.saveApps();
    return id;
  },

  // ------------------------------------------------------------------
  //  Менеджер
  // ------------------------------------------------------------------
  openManager() { WM.openBuiltin('win-app-manager'); },

  /** Список приложений (для Admin — по всем пользователям) */
  async renderManager() {
    const list = OS.$('#app-manager-list');
    if (!list) return;
    const isAdmin = VFS.currentUser === 'Admin';
    OS.$('#mgr-title').textContent = isAdmin ? 'Менеджер приложений (все пользователи)' : 'Менеджер приложений';

    const items = [];
    if (isAdmin) {
      const keys = await window.idb.keys();
      for (const key of keys) {
        if (!key.startsWith('apps_')) continue;
        const owner = key.slice(5);
        const apps = (await window.idb.get(key)) || {};
        for (const id in apps) items.push({ id, owner, app: apps[id] });
      }
    } else {
      for (const id in VFS.apps) items.push({ id, owner: VFS.currentUser, app: VFS.apps[id] });
    }

    list.innerHTML = '';
    if (!items.length) {
      list.innerHTML = '<div class="empty">Приложений пока нет. Установите из файла или выберите готовое в Каталоге 🛒.</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    for (const it of items) frag.appendChild(this.managerRow(it, isAdmin));
    list.appendChild(frag);
  },

  managerRow({ id, owner, app }, isAdmin) {
    const row = document.createElement('div');
    row.className = 'app-row';
    const typeTag = app.type === 'url' ? '🌐 Ярлык' : (app.sandbox === false ? '⚠️ Доверенное (без песочницы)' : '🔒 Изолировано');
    row.innerHTML = `
      <div class="app-row-main">
        <div class="app-row-icon">${OS.esc(app.icon || '📦')}</div>
        <div class="app-row-text">
          <div><b>${OS.esc(app.name)}</b>${isAdmin ? ` <small class="tag">[${OS.esc(owner)}]</small>` : ''}</div>
          <div class="muted small">${typeTag}${app.desc ? ' · ' + OS.esc(app.desc) : ''}</div>
        </div>
      </div>
      <div class="app-row-actions"></div>`;
    const actions = row.querySelector('.app-row-actions');
    const btn = (text, cls, onClick, title) => {
      const b = document.createElement('button');
      b.className = 'btn small ' + (cls || '');
      b.textContent = text;
      b.title = title || text;
      b.onclick = onClick;
      actions.appendChild(b);
    };
    if (app.type !== 'url') btn('▶', 'primary', () => WM.runApp(id, app), 'Запустить');
    btn('✏️', '', () => this.openEditor(id, owner), 'Редактировать');
    if (app.type !== 'url') btn('⬇', '', () => this.exportCode(app), 'Экспорт в .html');
    btn('🗑', 'danger', () => this.remove(id, owner), 'Удалить');
    return row;
  },

  /** Удалить приложение (и его данные). silent — без вопроса пользователю (например, из каталога) */
  async remove(id, owner, { silent = false } = {}) {
    const apps = owner === VFS.currentUser ? VFS.apps : ((await window.idb.get(`apps_${owner}`)) || {});
    const app = apps[id];
    if (!app) return;
    if (!silent) {
      const ok = await MODAL.confirm(`Удалить приложение «${app.name}»?`, { title: 'Удаление приложения', okText: 'Удалить', danger: true });
      if (!ok) return;
    }
    if (owner === VFS.currentUser) {
      delete VFS.apps[id];
      await VFS.saveApps();
    } else {
      delete apps[id];
      await window.idb.set(`apps_${owner}`, apps);
    }
    const winId = 'run-' + id;
    if (WM.windows.has(winId)) WM.close(winId, true);
    await VFS.removeAppData(id);
    DESK.render();
    this.renderManager();
    STORE.render();
    notify('Приложение удалено');
  },

  // ------------------------------------------------------------------
  //  Редактор
  // ------------------------------------------------------------------
  async openEditor(id, owner) {
    const apps = owner === VFS.currentUser ? VFS.apps : ((await window.idb.get(`apps_${owner}`)) || {});
    const app = apps[id];
    if (!app) return;
    OS.$('#edit-id').value = id;
    OS.$('#edit-owner').value = owner;
    OS.$('#edit-icon').value = app.icon || '';
    OS.$('#edit-name').value = app.name || '';
    OS.$('#edit-desc').value = app.desc || '';
    OS.$('#edit-code').value = app.type === 'url' ? (app.url || '') : (app.code || '');
    OS.$('#edit-sandbox').checked = app.sandbox !== false;
    OS.$('#edit-title').textContent = `Редактор — ${app.name}`;
    this.renderPermsEditor(Array.isArray(app.perms) ? app.perms : DEFAULT_PERMS);
    WM.openBuiltin('win-app-editor');
  },

  /** Чекбоксы разрешений API */
  renderPermsEditor(granted) {
    const box = OS.$('#edit-perms');
    box.innerHTML = '';
    for (const key in PERMS) {
      const lab = document.createElement('label');
      lab.className = 'chk';
      lab.title = PERMS[key].desc;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = key;
      cb.checked = granted.includes(key);
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(' ' + PERMS[key].name));
      box.appendChild(lab);
    }
  },

  /** Сохранить изменения. Возвращает true при успехе. */
  async saveEditor(silent = false) {
    const id = OS.$('#edit-id').value;
    const owner = OS.$('#edit-owner').value;
    const apps = owner === VFS.currentUser ? VFS.apps : ((await window.idb.get(`apps_${owner}`)) || {});
    const app = apps[id];
    if (!app) return false;
    const name = OS.$('#edit-name').value.trim();
    if (!name) { notify('Укажите название приложения', 'error'); return false; }
    app.name = name;
    app.icon = OS.$('#edit-icon').value.trim() || '📦';
    app.desc = OS.$('#edit-desc').value.trim();
    const code = OS.$('#edit-code').value;
    if (app.type === 'url') app.url = code; else app.code = code;
    app.sandbox = OS.$('#edit-sandbox').checked;
    app.perms = OS.$$('#edit-perms input:checked').map(cb => cb.value);
    app.denied = [];
    if (owner === VFS.currentUser) await VFS.saveApps(); else await window.idb.set(`apps_${owner}`, apps);

    // Если окно приложения открыто — перезапускаем, чтобы применились код и режим
    const winId = 'run-' + id;
    if (WM.windows.has(winId)) { WM.close(winId, true); WM.runApp(id, app); }

    DESK.render();
    this.renderManager();
    if (!silent) notify('Приложение сохранено', 'success');
    return true;
  },

  async runEditing() {
    const id = OS.$('#edit-id').value;
    if (await this.saveEditor(true)) WM.runApp(id);
  },

  /** Скачать код приложения как .html */
  exportCode(app) {
    const html = app.type === 'url' ? app.url : app.code;
    const safe = (app.name || 'app').replace(/[^\w\-а-яё]+/gi, '_');
    OS.download(`${safe}.html`, html || '', 'text/html');
  },

  async exportApp() {
    const id = OS.$('#edit-id').value;
    const owner = OS.$('#edit-owner').value;
    const apps = owner === VFS.currentUser ? VFS.apps : ((await window.idb.get(`apps_${owner}`)) || {});
    if (apps[id]) this.exportCode(apps[id]);
  },

  /** Создать пустое приложение и открыть его в редакторе */
  createBlank() {
    const id = this.install({ name: 'Новое приложение', icon: '📦', code: this.BLANK });
    DESK.render();
    this.renderManager();
    this.openEditor(id, VFS.currentUser);
  },
};
