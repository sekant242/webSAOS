'use strict';
/**
 * startmenu.js — меню «Пуск» (кнопка 📱), часы в трее и справка по горячим клавишам.
 */

const START = {
  /** Системные плитки меню Пуск */
  SYS: [
    { id: 'win-file-manager', icon: '📁', name: 'Файлы' },
    { id: 'win-terminal', icon: '🔲', name: 'Терминал' },
    { id: 'win-notepad', icon: '📝', name: 'Блокнот' },
    { id: 'win-store', icon: '🛒', name: 'Каталог' },
    { id: 'win-app-manager', icon: '📦', name: 'Приложения' },
    { id: 'win-taskman', icon: '📈', name: 'Задачи' },
    { id: 'cc', icon: '🎨', name: 'Кастомизация' },
    { id: 'win-settings', icon: '⚙️', name: 'Настройки' },
  ],

  HOTKEYS: [
    ['Alt + S', 'Открыть / закрыть меню «Пуск»'],
    ['Alt + Tab  или  Alt + X', 'Переключение окон (удерживайте Alt, нажимайте Tab/X)'],
    ['Alt + T', 'Терминал'],
    ['Alt + E', 'Файловый менеджер'],
    ['Alt + M', 'Менеджер задач'],
    ['Alt + D', 'Свернуть все окна / вернуть обратно'],
    ['Esc', 'Закрыть меню, панель или диалог'],
    ['Двойной клик по заголовку', 'Развернуть окно на весь экран / вернуть'],
    ['Ctrl + S  (в блокноте)', 'Сохранить файл'],
    ['↑ / ↓  (в терминале)', 'История команд, Tab — дополнение'],
  ],

  init() {
    this.setUser();
  },

  // ------------------------------------------------------------------
  //  Открытие/закрытие
  // ------------------------------------------------------------------
  isOpen() { return OS.$('#start-menu').classList.contains('active'); },

  /** @param {Event} [e] событие клика; у pointer-события есть pointerType ('touch' | 'mouse' | 'pen') */
  toggle(e) {
    if (e) e.stopPropagation();
    const byTouch = !!(e && e.pointerType === 'touch');
    if (this.isOpen()) this.close(); else this.open(byTouch);
  },

  open(byTouch) {
    OS.$('#start-menu').classList.add('active');
    OS.$('#start-search').value = '';
    this.render('');
    CC.hide();
    NOTIFY.hideCenter();
    // Автофокус в поиск — только для мыши/клавиатуры: на телефоне или при тапе пальцем
    // он поднимал экранную клавиатуру (UI.autoFocus дополнительно сверяется с типом указателя)
    setTimeout(() => UI.autoFocus(OS.$('#start-search'), byTouch), 30);
  },

  close() { OS.$('#start-menu').classList.remove('active'); },

  setUser() {
    const u = VFS.users[VFS.currentUser] || {};
    OS.$('#start-user').textContent = VFS.currentUser ? `${u.icon || '👤'} ${VFS.currentUser}` : '';
  },

  // ------------------------------------------------------------------
  //  Содержимое
  // ------------------------------------------------------------------
  tile(icon, name, onClick, sub = '') {
    const el = document.createElement('button');
    el.className = 'start-tile';
    el.type = 'button';
    el.innerHTML = `<span class="start-tile-icon">${OS.esc(icon)}</span><span class="start-tile-text"><b>${OS.esc(name)}</b>${sub ? `<small>${OS.esc(sub)}</small>` : ''}</span>`;
    el.onclick = onClick;
    return el;
  },

  /** Отрисовать меню с учётом строки поиска */
  render(filter = '') {
    const sys = OS.$('#start-sys');
    const apps = OS.$('#start-apps');
    sys.innerHTML = '';
    apps.innerHTML = '';
    const q = String(filter || '').trim().toLowerCase();

    for (const s of this.SYS) {
      if (q && !s.name.toLowerCase().includes(q)) continue;
      sys.appendChild(this.tile(s.icon, s.name, () => { this.close(); if (s.id === 'cc') CC.show(); else WM.openBuiltin(s.id); }));
    }
    if (!q) {
      apps.innerHTML = '<div class="muted small" style="grid-column:1/-1;padding:4px 2px">Введите название в поиске или установите приложение из Каталога</div>';
    }

    let found = 0;
    for (const id in VFS.apps) {
      const a = VFS.apps[id];
      if (q && !a.name.toLowerCase().includes(q)) continue;
      found++;
      const sub = a.deskFolderId && VFS.folders[a.deskFolderId] ? `📁 ${VFS.folders[a.deskFolderId].name}` : (a.type === 'url' ? 'ссылка' : '');
      apps.appendChild(this.tile(a.icon || '🚀', a.name, () => { this.close(); WM.runApp(id); }, sub));
    }

    // Поиск также ищет файлы пользователя
    if (q) {
      for (const path in VFS.files) {
        const rec = VFS.files[path];
        if (rec.type !== 'file') continue;
        const name = VFS.fileName(path);
        if (!name.toLowerCase().includes(q)) continue;
        found++;
        apps.appendChild(this.tile('📄', name, () => { this.close(); NOTEPAD.open(path); }, path));
      }
      if (!found && !sys.childNodes.length) {
        apps.innerHTML = `<div class="muted small" style="grid-column:1/-1;padding:4px 2px">Ничего не найдено по запросу «${OS.esc(filter)}»</div>`;
      }
    }
    OS.$('#start-apps-title').textContent = q ? 'Приложения и файлы' : 'Мои приложения';
  },

  filter(v) { this.render(v); },

  /** Enter в поиске — запустить первый найденный результат */
  launchFirst() {
    const first = OS.$('#start-sys .start-tile') || OS.$('#start-apps .start-tile');
    if (first) first.click();
  },

  // ------------------------------------------------------------------
  //  Часы в трее
  // ------------------------------------------------------------------
  tick(now) {
    const t = OS.$('#tray-time'), d = OS.$('#tray-date');
    if (!t) return;
    t.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    d.textContent = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}`;
    OS.$('#tray-clock').title = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '\nОткрыть центр управления';
  },

  // ------------------------------------------------------------------
  //  Справка
  // ------------------------------------------------------------------
  showHotkeys(e) {
    if (e) e.stopPropagation();
    this.close();
    const rows = this.HOTKEYS.map(([k, v]) => `<tr><td><code>${OS.esc(k)}</code></td><td>${OS.esc(v)}</td></tr>`).join('');
    MODAL.open({
      title: '⌨ Горячие клавиши',
      width: 460,
      html: `<table class="kv hotkeys">${rows}</table>`,
      buttons: [{ text: 'Понятно', value: true, primary: true }],
    });
  },
};
