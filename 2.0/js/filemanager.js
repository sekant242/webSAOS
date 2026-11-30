'use strict';
/**
 * filemanager.js — Файловый менеджер (FM) и Блокнот (NOTEPAD).
 *
 * FM: вкладки «Документы» (файлы пользователя), «Приложения», «Рабочий стол», «Бэкап ОС».
 * NOTEPAD: редактор текстовых файлов; предупреждает о несохранённых изменениях.
 */

const FM = {
  tab: 'docs',
  path: '/',
  filter: '',

  init() {
    OS.$('#backup-upload').addEventListener('change', e => this.onBackupFile(e));
  },

  /** Перерисовать, если менеджер открыт (вызывается из API после изменений файлов) */
  refreshIfOpen() {
    const rec = WM.windows.get('win-file-manager');
    if (rec && rec.state === 'open') this.render();
  },

  switchTab(tab, el) {
    this.tab = tab;
    this.path = '/';
    this.filter = '';
    OS.$$('.fm-tab').forEach(t => t.classList.toggle('active', t === el));
    this.render();
  },

  async render() {
    const grid = OS.$('#fm-grid');
    const ctrl = OS.$('#fm-controls');
    grid.innerHTML = '';
    ctrl.innerHTML = '';
    if (this.tab === 'docs') this.renderDocs(grid, ctrl);
    else if (this.tab === 'system') this.renderSystem(grid, ctrl);
    else if (this.tab === 'desktop') this.renderDesktop(grid, ctrl);
    else this.renderBackup(grid, ctrl);
  },

  // ------------------------------------------------------------------
  //  Документы
  // ------------------------------------------------------------------
  renderDocs(grid, ctrl) {
    const path = this.path;
    ctrl.innerHTML = `
      ${path !== '/' ? '<button class="btn small" id="fm-up" title="На уровень выше">⬅ Назад</button>' : ''}
      <button class="btn small" id="fm-newfile">📄 Файл</button>
      <button class="btn small" id="fm-newdir">📁 Папка</button>
      <input type="search" id="fm-search" class="inp" placeholder="Поиск в папке…" value="${OS.esc(this.filter)}">
      <span class="muted small fm-path" title="${OS.esc(path)}">${OS.esc(path)}</span>`;
    const up = OS.$('#fm-up');
    if (up) {
      up.onclick = () => this.goUp();
      up.ondragover = e => e.preventDefault();
      up.ondrop = e => this.onDrop(e, { path: VFS.parentDir(path), name: '..' });
    }
    OS.$('#fm-newfile').onclick = () => this.newFile();
    OS.$('#fm-newdir').onclick = () => this.newDir();
    OS.$('#fm-search').oninput = e => { this.filter = e.target.value; this.renderDocsGrid(); };
    this.renderDocsGrid();
  },

  renderDocsGrid() {
    const grid = OS.$('#fm-grid');
    grid.innerHTML = '';
    const q = this.filter.trim().toLowerCase();
    const items = VFS.list(this.path).filter(it => !q || it.name.toLowerCase().includes(q));
    if (!items.length) {
      grid.innerHTML = `<div class="empty">${q ? 'Ничего не найдено' : 'Папка пуста. Создайте файл или папку кнопками выше.'}</div>`;
      return;
    }
    const frag = document.createDocumentFragment();
    items.forEach(it => frag.appendChild(this.tile(it)));
    grid.appendChild(frag);
  },

  /** Плитка файла/папки */
  tile(item) {
    const el = document.createElement('div');
    el.className = 'fm-item' + (item.type === 'dir' ? ' dir' : '');
    el.innerHTML = `<div class="fm-icon">${item.type === 'dir' ? '📁' : this.iconFor(item.name)}</div>` +
      `<div class="fm-name" title="${OS.esc(item.name)}">${OS.esc(item.name)}</div>`;
    el.onclick = () => (item.type === 'dir' ? this.enter(item) : NOTEPAD.open(item.path));
    el.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); this.itemMenu(e, item); };
    el.draggable = true;
    el.ondragstart = e => { e.dataTransfer.setData('text/plain', item.path); e.dataTransfer.effectAllowed = 'move'; };
    if (item.type === 'dir') {
      el.ondragover = e => { e.preventDefault(); el.classList.add('drop-target'); };
      el.ondragleave = () => el.classList.remove('drop-target');
      el.ondrop = e => { el.classList.remove('drop-target'); this.onDrop(e, item); };
    }
    return el;
  },

  iconFor(name) {
    const ext = (name.split('.').pop() || '').toLowerCase();
    return { html: '🌐', htm: '🌐', js: '📜', css: '🎨', json: '🧩', md: '📄' }[ext] || '📄';
  },

  enter(item) { this.path = item.path; this.filter = ''; this.render(); },

  goUp() { this.path = VFS.parentDir(this.path); this.filter = ''; this.render(); },

  /** Перенос drag&drop в папку (VFS.move проверяет недопустимые варианты) */
  onDrop(e, target) {
    e.preventDefault();
    const src = e.dataTransfer.getData('text/plain');
    if (!src) return;
    const r = VFS.move(src, target.path);
    if (!r.ok) return notify(r.error, 'error');
    VFS.saveFiles();
    this.render();
    notify(`Перемещено: ${VFS.fileName(src)} → ${r.path}`, 'success');
  },

  itemMenu(e, item) {
    const items = [{ text: item.type === 'dir' ? '📂 Открыть' : '🚀 Открыть', onClick: () => (item.type === 'dir' ? this.enter(item) : NOTEPAD.open(item.path)) }];
    if (item.type === 'file') {
      items.push({ text: '⬇ Скачать', onClick: () => this.download(item) });
      if (/\.(html?|js)$/i.test(item.name)) items.push({ text: '📦 Установить как приложение', onClick: () => APPS.installFromVFS(item.path) });
    }
    items.push({ text: '✏️ Переименовать', onClick: () => this.renameItem(item) });
    items.push('sep', { text: '🗑 Удалить', danger: true, onClick: () => this.deleteItem(item) });
    UI.popupMenu(e, items);
  },

  async newFile() {
    const raw = await MODAL.prompt('Имя файла', { title: 'Новый файл', value: 'Новый документ.txt', required: true });
    if (!raw) return;
    const name = raw.trim().replace(/[/\\]/g, '');
    const finalName = /\.[a-z0-9]{1,6}$/i.test(name) ? name : name + '.txt';
    const target = this.path + finalName;
    if (VFS.exists(target)) return notify('Файл с таким именем уже есть', 'error');
    VFS.write(target, '');
    await VFS.saveFiles();
    this.render();
    notify(`Файл «${finalName}» создан`, 'success');
  },

  async newDir() {
    const name = await MODAL.prompt('Имя папки', { title: 'Новая папка', required: true });
    if (!name) return;
    const clean = name.trim().replace(/[/\\]/g, '');
    if (!clean) return;
    const target = this.path + clean + '/';
    if (VFS.exists(target)) return notify('Такая папка уже есть', 'error');
    VFS.mkdir(target);
    await VFS.saveFiles();
    this.render();
  },

  async renameItem(item) {
    const name = await MODAL.prompt('Новое имя', { title: 'Переименование', value: item.name, required: true });
    if (!name || name.trim() === item.name) return;
    const r = VFS.rename(item.path, name);
    if (!r.ok) return notify(r.error, 'error');
    await VFS.saveFiles();
    this.render();
    notify('Переименовано', 'success');
  },

  async deleteItem(item) {
    const ok = await MODAL.confirm(`Удалить «${item.name}»${item.type === 'dir' ? ' со всем содержимым' : ''}?`, { title: 'Удаление', okText: 'Удалить', danger: true });
    if (!ok) return;
    const n = VFS.remove(item.path);
    await VFS.saveFiles();
    this.render();
    notify(`Удалено записей: ${n}`);
  },

  download(item) {
    const content = VFS.read(item.path);
    if (content === null) return notify('Файл не найден', 'error');
    const ext = (item.name.split('.').pop() || '').toLowerCase();
    const mime = { html: 'text/html', htm: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' }[ext] || 'text/plain';
    OS.download(item.name, content, mime);
  },

  // ------------------------------------------------------------------
  //  Приложения / Рабочий стол / Бэкап
  // ------------------------------------------------------------------
  renderSystem(grid, ctrl) {
    ctrl.innerHTML = '<span class="muted small">Установленные приложения текущего пользователя. Нажмите ▶ чтобы запустить, ✏️ — редактировать.</span>';
    const ids = Object.keys(VFS.apps);
    if (!ids.length) { grid.innerHTML = '<div class="empty">Приложений нет. Установите из файла или из Каталога.</div>'; return; }
    const frag = document.createDocumentFragment();
    for (const id of ids) frag.appendChild(APPS.managerRow({ id, owner: VFS.currentUser, app: VFS.apps[id] }, false));
    grid.appendChild(frag);
  },

  renderDesktop(grid, ctrl) {
    ctrl.innerHTML = '<span class="muted small">Папки и ярлыки рабочего стола</span>';
    const frag = document.createDocumentFragment();
    for (const fId in VFS.folders) {
      const el = document.createElement('div');
      el.className = 'fm-item dir';
      el.innerHTML = `<div class="fm-icon">📁</div><div class="fm-name">${OS.esc(VFS.folders[fId].name)}</div>`;
      el.onclick = () => WM.openFolder(fId, VFS.folders[fId].name);
      frag.appendChild(el);
    }
    for (const id in VFS.apps) {
      if (VFS.apps[id].deskFolderId) continue;
      frag.appendChild(DESK.makeAppIcon(id, VFS.apps[id]));
    }
    if (!frag.childNodes.length) { grid.innerHTML = '<div class="empty">Рабочий стол пуст</div>'; return; }
    grid.appendChild(frag);
  },

  renderBackup(grid, ctrl) {
    ctrl.innerHTML = `
      <button class="btn small primary" id="fm-backup-dl">⬇ Скачать бэкап (JSON)</button>
      <button class="btn small" id="fm-backup-up">⬆ Восстановить из файла</button>`;
    OS.$('#fm-backup-dl').onclick = () => this.downloadBackup();
    OS.$('#fm-backup-up').onclick = () => OS.$('#backup-upload').click();
    const st = VFS.stats();
    grid.innerHTML = `<div class="backup-info">
      <p>Бэкап содержит <b>всё</b>: профили, настройки, приложения, файлы и рекорды — всё, что лежит в IndexedDB этого браузера.</p>
      <p class="muted">Сейчас: файлов — ${st.files}, папок — ${st.dirs}, приложений — ${Object.keys(VFS.apps).length}. Хранилище: ${OS.fmtBytes(OS.storage.used)} из ${OS.fmtBytes(OS.storage.quota)}.</p>
      <p class="muted small">Восстановление заменит текущие данные. Сохраните бэкап перед сбросом системы.</p>
    </div>`;
  },

  async downloadBackup() {
    const keys = await window.idb.keys();
    const data = { __app: 'WebSAOS', __version: OS.version, __exported: new Date().toISOString() };
    for (const k of keys) data[k] = await window.idb.get(k);
    const d = new Date();
    const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    OS.download(`websaos_backup_${stamp}.json`, JSON.stringify(data, null, 2), 'application/json');
    notify('Бэкап сохранён', 'success');
  },

  async onBackupFile(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await OS.readFileAsText(file));
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('это не объект бэкапа');
      const ok = await MODAL.confirm(
        `Файл «${file.name}» будет восстановлен. Текущие данные ${data.__version ? `(создан в WebSAOS ${data.__version}) ` : ''}заменятся. Продолжить?`,
        { title: 'Восстановление бэкапа', okText: 'Восстановить', danger: true },
      );
      if (!ok) return;
      await window.idb.clear();
      for (const k of Object.keys(data)) {
        if (k.startsWith('__')) continue;
        await window.idb.set(k, data[k]);
      }
      notify('Бэкап восстановлен. Перезагрузка…', 'success');
      setTimeout(() => location.reload(), 1200);
    } catch (err) {
      notify('Ошибка файла бэкапа: ' + err.message, 'error');
    }
  },
};

// ===========================================================================
//  NOTEPAD
// ===========================================================================
const NOTEPAD = {
  /** Путь открытого файла (null — новый документ) */
  path: null,
  dirty: false,

  init() {
    const ta = OS.$('#np-text');
    const name = OS.$('#np-filename');
    ta.addEventListener('input', () => this.setDirty(true));
    ta.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); this.save(); }
    });
    name.addEventListener('input', () => this.updateTitle());
    name.addEventListener('keydown', e => { if (e.key === 'Enter') this.save(); });
  },

  /** Каталог для сохранения: папка открытого файла, иначе текущая папка ФМ */
  dir() { return this.path ? VFS.parentDir(this.path) : (FM.tab === 'docs' ? FM.path : '/'); },

  setDirty(v) {
    this.dirty = !!v;
    OS.$('#np-status').textContent = this.dirty ? '● не сохранено' : '';
  },

  updateTitle() {
    const name = OS.$('#np-filename').value.trim();
    const title = name ? `Блокнот — ${name}` : 'Блокнот (новый файл)';
    OS.$('#np-title').textContent = title;
    if (WM.windows.has('win-notepad')) WM.setTitle('win-notepad', title);
  },

  /** Открыть файл (с защитой несохранённого текста) */
  open(path) {
    const go = () => {
      this.path = path;
      OS.$('#np-text').value = VFS.read(path) ?? '';
      OS.$('#np-filename').value = VFS.fileName(path);
      this.setDirty(false);
      this.updateTitle();
      WM.openBuiltin('win-notepad');
    };
    if (this.dirty && WM.windows.has('win-notepad')) {
      this.confirmDiscard().then(res => {
        if (res === 'save') this.save().then(ok => { if (ok) go(); });
        else if (res === 'discard') go();
      });
    } else go();
  },

  newDoc() {
    const go = () => {
      this.path = null;
      OS.$('#np-text').value = '';
      OS.$('#np-filename').value = '';
      this.setDirty(false);
      this.updateTitle();
      WM.openBuiltin('win-notepad');
    };
    if (this.dirty && WM.windows.has('win-notepad')) {
      this.confirmDiscard().then(res => {
        if (res === 'save') this.save().then(ok => { if (ok) go(); });
        else if (res === 'discard') go();
      });
    } else go();
  },

  confirmDiscard() {
    return MODAL.open({
      title: 'Несохранённые изменения',
      message: 'В блокноте есть несохранённый текст. Сохранить его перед тем, как продолжить?',
      buttons: [{ text: 'Сохранить', value: 'save', primary: true }, { text: 'Не сохранять', value: 'discard' }, { text: 'Отмена', value: null }],
    });
  },

  /** Сохранить. Возвращает true при успехе. */
  async save() {
    let name = OS.$('#np-filename').value.trim().replace(/[/\\]/g, '');
    if (!name) {
      name = await MODAL.prompt('Имя файла', { title: 'Сохранить как', value: 'Документ.txt', required: true });
      if (!name) return false;
      name = name.trim().replace(/[/\\]/g, '');
    }
    if (!name) return false;
    const target = this.dir() + name;
    if (this.path !== target && VFS.exists(target)) {
      const ok = await MODAL.confirm(`Файл «${name}» уже существует. Перезаписать?`, { title: 'Файл существует', okText: 'Перезаписать', danger: true });
      if (!ok) return false;
    }
    VFS.write(target, OS.$('#np-text').value);
    this.path = target;
    OS.$('#np-filename').value = name;
    await VFS.saveFiles();
    this.setDirty(false);
    this.updateTitle();
    FM.refreshIfOpen();
    notify(`Сохранено: ${target}`, 'success');
    return true;
  },

  async saveAs() {
    const name = await MODAL.prompt('Имя файла', { title: 'Сохранить как', value: OS.$('#np-filename').value.trim() || 'Документ.txt', required: true });
    if (!name) return;
    const clean = name.trim().replace(/[/\\]/g, '');
    const target = this.dir() + clean;
    if (VFS.exists(target)) {
      const ok = await MODAL.confirm(`Файл «${clean}» уже существует. Перезаписать?`, { title: 'Файл существует', okText: 'Перезаписать', danger: true });
      if (!ok) return;
    }
    VFS.write(target, OS.$('#np-text').value);
    this.path = target;
    OS.$('#np-filename').value = clean;
    await VFS.saveFiles();
    this.setDirty(false);
    this.updateTitle();
    FM.refreshIfOpen();
    notify(`Сохранено: ${target}`, 'success');
  },
};
