'use strict';
/**
 * startmenu.js — меню «Пуск» (кнопка 📱) и справка по горячим клавишам.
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
    { id: 'notifications', icon: '🔔', name: 'Уведомления' },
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
  isOpen() { const m = OS.$('#start-menu'); return !!m && m.classList.contains('active'); },

  /** @param {Event} [e] событие клика; у pointer-события есть pointerType ('touch' | 'mouse' | 'pen') */
  toggle(e) {
    if (e) e.stopPropagation();
    const byTouch = !!(e && e.pointerType === 'touch');
    if (this.isOpen()) this.close(); else this.open(byTouch);
  },

  open(byTouch) {
    // Меню показываем сразу; всё остальное — второстепенно и не должно мешать открытию
    const menu = OS.$('#start-menu');
    if (!menu) return;
    menu.classList.add('active');
    const scrim = OS.$('#start-scrim');
    if (scrim) scrim.classList.add('active');
    const search = OS.$('#start-search');
    if (search) search.value = '';
    try {
      this.render('');
      CC.hide();
      NOTIFY.hideCenter();
    } catch (err) {
      console.error('START.open:', err);
      if (window.SAOS_REPORT_ERROR) window.SAOS_REPORT_ERROR('Пуск: ' + (err && err.message));
    }
    // Автофокус в поиск — только для мыши/клавиатуры: на телефоне или при тапе пальцем
    // он поднимал экранную клавиатуру (UI.autoFocus дополнительно сверяется с типом указателя)
    setTimeout(() => {
      // На ТВ автофокус в поиск перехватывал стрелки (курсор в пустом поле) — меню не листалось
      if (HOTKEYS && HOTKEYS.focusEnabled && HOTKEYS.focusEnabled()) { try { search.blur(); } catch (_) {} return; }
      try { UI.autoFocus(search, byTouch); } catch (_) { /* фокус не критичен */ }
    }, 30);

    // ТВ-контекст навигации: плитки, а поле поиска — «слева» от первой плитки
    if (HOTKEYS.focusEnabled()) {
      const ctx = {
        name: 'start',
        container: menu,
        sel: '.start-tile, #start-search',
        onActivate: (el) => {
          if (el.tagName === 'INPUT') { try { el.focus(); } catch (_) {} return; }
          el.click();
        },
      };
      const items = HOTKEYS.focusItems(ctx);
      const first = items.findIndex(el => el.classList.contains('start-tile'));
      ctx.index = first > 0 ? first : 0;
      HOTKEYS.focusPush(ctx);
    }
  },

  close() {
    const m = OS.$('#start-menu');
    if (!m) return;
    m.classList.remove('active');
    const scrim = OS.$('#start-scrim');
    if (scrim) scrim.classList.remove('active');
    if (HOTKEYS.focusEnabled() && HOTKEYS.focusCurrent()?.name === 'start') HOTKEYS.focusPop();
  },

  setUser() {
    const el = OS.$('#start-user');
    if (!el) return;
    const u = VFS.users[VFS.currentUser] || {};
    el.textContent = VFS.currentUser || 'Пользователь';
    const av = OS.$('#start-avatar');
    if (av) av.textContent = (VFS.currentUser || '?').trim().charAt(0).toUpperCase();
    const sub = OS.$('.start-user-sub');
    if (sub) sub.textContent = u.admin || VFS.currentUser === 'Admin' ? 'Администратор · локальный профиль' : 'Локальный профиль';
    this.applyFooterVisibility();
  },

  /** Нижний блок кнопок можно отключить в Центре управления */
  applyFooterVisibility() {
    const f = OS.$('#start-footer');
    const show = (VFS.config.ui || {}).startFooter !== false;
    if (f) f.classList.toggle('hidden', !show);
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
      const tile = this.tile(s.icon, s.name, () => {
        this.close();
        if (s.id === 'cc') CC.show();
        else if (s.id === 'notifications') NOTIFY.showCenter();
        else WM.openBuiltin(s.id);
      });
      if (s.id === 'notifications' && typeof NOTIFY !== 'undefined') {
        const unread = NOTIFY.history.filter(n => !n.read).length;
        if (unread) {
          const b = document.createElement('span');
          b.className = 'start-tile-badge';
          b.textContent = String(unread);
          tile.querySelector('.start-tile-text').appendChild(b);
        }
      }
      sys.appendChild(tile);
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
    requestAnimationFrame(() => { try { this.updateScrollHint(); } catch (_) {} });
  },

  /** Подсветить прокрутку: если контент не влезает — плавное затухание снизу */
  updateScrollHint() {
    const body = OS.$('.start-body');
    if (!body) return;
    body.classList.toggle('scrollable', body.scrollHeight > body.clientHeight + 4);
  },

  filter(v) { this.render(v); },

  /** Enter в поиске — запустить первый найденный результат */
  launchFirst() {
    // Enter в пустом поиске не должен «угадывать» приложение (на ТВ это случайно открывало Файлы)
    const q = ((OS.$('#start-search') || {}).value || '').trim();
    if (!q) return;
    const first = OS.$('#start-sys .start-tile') || OS.$('#start-apps .start-tile');
    if (first) first.click();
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
