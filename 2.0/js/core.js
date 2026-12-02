'use strict';
/* ---------------------------------------------------------------------------
 * Сообщения о неперехваченных ошибках — прямо в интерфейсе (на телефоне нет
 * консоли разработчика, иначе причину поломки узнать невозможно).
 * Не более одного сообщения за 3 секунды, чтобы не зацикливаться.
 * ------------------------------------------------------------------------- */
window.SAOS_REPORT_ERROR = function (text) {
  try {
    if (!text) return;
    console.error('[WebSAOS]', text);
    const now = Date.now();
    if (window.SAOS_REPORT_ERROR._last && now - window.SAOS_REPORT_ERROR._last < 3000) return;
    window.SAOS_REPORT_ERROR._last = now;
    if (typeof NOTIFY !== 'undefined' && NOTIFY && typeof NOTIFY.push === 'function') NOTIFY.push('⚠️ ' + text, 'error');
  } catch (_) { /* репортер не должен сам ломать систему */ }
};
window.addEventListener('error', e => {
  const where = e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : '';
  window.SAOS_REPORT_ERROR(String(e.message || 'Ошибка') + where);
});
window.addEventListener('unhandledrejection', e => {
  const r = e.reason;
  window.SAOS_REPORT_ERROR('Promise: ' + (r && r.message ? r.message : String(r)));
});
/**
 * core.js — ядро WebSAOS 2.0.
 *
 *  • OS  — утилиты, загрузка системы, пользователи, настройки/темы, виджеты, PWA
 *  • UI  — контекстные меню и панели (общие помощники)
 *  • CC  — Центр управления (кастомизация интерфейса)
 */

// ===========================================================================
//  OS
// ===========================================================================
const OS = {
  version: '2.0',
  highestZ: 1000,
  bootedAt: Date.now(),
  storage: { used: 0, quota: 0 },

  /** Устройство: 'phone' | 'pc' | 'tv'. Вход: 'mouse' | 'touch' | 'remote' */
  device: 'pc',
  input: 'mouse',

  /** Определить тип устройства и применить класс на <body> */
  detectDevice() {
    const ua = navigator.userAgent.toLowerCase();
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const w = window.innerWidth;
    const h = window.innerHeight;

    const tvUa = /smarttv|smart tv|\btv\b|webtv|googletv|hbbtv|tizen|webos|playstation|xbox/.test(ua);
    const phoneUa = /android|iphone|ipad|ipod|mobile|blackberry|iemobile|opera mini/.test(ua);

    let type = 'pc';
    let input = 'mouse';

    // Явный выбор пользователя имеет приоритет
    if (VFS.config && VFS.config.device) {
      type = VFS.config.device;
    } else if (tvUa && w >= 1280 && h >= 720) {
      type = 'tv';
    } else if (phoneUa || w <= 768) {
      type = 'phone';
    }

    if (type === 'tv') input = 'remote';
    else if (type === 'phone' || touch) input = 'touch';
    else input = 'mouse';

    this.device = type;
    this.input = input;

    document.body.classList.remove('device-phone', 'device-pc', 'device-tv', 'input-mouse', 'input-touch', 'input-remote');
    document.body.classList.add('device-' + type);
    document.body.classList.add('input-' + input);

    // taskbar position по умолчанию для ТВ/телефона
    if (!VFS.config.theme) VFS.config.theme = {};
    if (!VFS.config.theme.taskbarPos) {
      VFS.config.theme.taskbarPos = type === 'tv' ? 'horizontal' : 'horizontal';
    }
    document.body.setAttribute('data-taskbar-pos', VFS.config.theme.taskbarPos);
  },

  /** Вручную задать тип устройства (используется в Центре управления) */
  setDevice(type) {
    if (type !== 'phone' && type !== 'pc' && type !== 'tv') return;
    VFS.config.device = type;
    this.detectDevice();
    saveProfile();
    this.applySettings();
    // При смене типа устройства сбрасываем стек ТВ-навигации
    if (HOTKEYS && typeof HOTKEYS.focusClear === 'function') HOTKEYS.focusClear();
    notify('Устройство: ' + { phone: 'Телефон', pc: 'ПК', tv: 'ТВ' }[type], 'success');
  },

  /** Значения CSS-переменных по умолчанию (тёмная тема) */
  defaultVars: {
    '--accent': '#2b8cff',
    '--danger': '#ff4d4d',
    '--win-bg-rgb': '22, 31, 41',
    '--text': '#e6eef8',
    '--win-border': '#444444',
    '--win-opacity': '0.85',
    '--glass-blur': '15px',
    '--blur': '0px',
    '--shadow-op': '0.5',
    '--win-radius': '16px 16px 16px 16px',
    '--btn-radius': '10px 10px 10px 10px',
    '--menu-radius': '16px 16px 16px 16px',
    '--icon-size': '54px',
    '--text-size': '11px',
    '--ww-bg': 'rgba(22, 31, 41, 0.8)',
    '--ww-border': '#444444',
  },

  /** Ключи, которые управляются пресетами тем (сбрасываются при смене пресета) */
  themeVarKeys: ['--accent', '--win-bg-rgb', '--text', '--win-border', '--win-opacity', '--glass-blur',
    '--win-radius', '--btn-radius', '--menu-radius'],

  // ------------------------------ утилиты ------------------------------
  $(sel, root = document) { return root.querySelector(sel); },
  $$(sel, root = document) { return Array.from(root.querySelectorAll(sel)); },
  byId(id) { return document.getElementById(id); },
  /** Экранирование HTML (обязательно для любых пользовательских строк в innerHTML) */
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  uid(prefix = 'id') { return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`; },
  clamp(v, min, max) { return Math.min(max, Math.max(min, v)); },
  debounce(fn, ms = 300) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; },
  nextZ() { return ++this.highestZ; },
  fmtBytes(n) {
    if (!n) return '0 B';
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
    return (n / Math.pow(1024, i)).toFixed(i ? 2 : 0) + ' ' + u[i];
  },
  fmtUptime(sec) {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const p = n => String(n).padStart(2, '0');
    return (d ? d + 'д ' : '') + `${p(h)}:${p(m)}:${p(s)}`;
  },
  hexToRgb(hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || ''));
    return m ? `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}` : '22, 31, 41';
  },
  download(filename, text, mime = 'text/plain') {
    const blob = new Blob([text], { type: mime + ';charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  },
  readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsText(file);
    });
  },
  readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  },

  /** Изменить CSS-переменную, сохранить в конфиг и обновить подпись */
  setVar(name, value, labelId) {
    document.documentElement.style.setProperty(name, String(value));
    VFS.config.theme = VFS.config.theme || {};
    VFS.config.theme[name] = String(value);
    if (labelId) { const l = this.byId(labelId); if (l) l.textContent = String(value).replace('px', ''); }
    saveProfile();
    OSAPI.emitTheme();
  },

  // ------------------------------ загрузка ------------------------------
  async boot() {
    try {
      await VFS.loadSystem();
    } catch (e) {
      console.error(e);
      const grid = this.byId('users-grid');
      if (grid) grid.innerHTML = `<div class="error-box">Не удалось открыть локальную базу данных (IndexedDB).<br>${this.esc(e.message)}</div>`;
      return;
    }
    // Тип устройства определяем до инициализации модулей: от него зависит,
    // включать ли ТВ-навигацию (иначе контекст фокуса не создаётся).
    this.detectDevice();

    UI.init();
    WM.init();
    HOTKEYS.init();
    OSAPI.init();
    NOTIFY.init();
    DESK.init();
    FM.init();
    APPS.init();
    NOTEPAD.init();
    TERM.init();
    STORE.init();
    START.init();
    TASKMAN.init();
    CC.init();

    this.renderUsersGrid();
    this.tickClock();
    setInterval(() => this.tickClock(), 1000);
    this.updateStorageChart();
    this.registerSW();
  },

  // ------------------------------ пользователи ------------------------------
  renderUsersGrid() {
    const grid = this.byId('users-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const name of Object.keys(VFS.users)) {
      const u = VFS.users[name] || {};
      const card = document.createElement('div');
      card.className = 'user-card';
      card.innerHTML = `<div class="user-icon">${this.esc(u.icon || '👤')}</div>` +
        `<div class="user-name">${this.esc(name)}</div>` +
        (u.pass ? '<div class="user-lock" title="Есть пароль">🔒</div>' : '');
      card.onclick = () => this.attemptLogin(name);
      grid.appendChild(card);
    }
  },

  /** Вход под пользователем (пароль — через системный диалог, а не window.prompt) */
  async attemptLogin(username) {
    const u = VFS.users[username];
    if (!u) return;
    if (u.pass) {
      const pass = await MODAL.prompt(`Введите пароль для «${username}»`, {
        title: 'Вход', type: 'password', placeholder: 'Пароль', okText: 'Войти',
      });
      if (pass === null) return;
      if (pass !== u.pass) { notify('Неверный пароль!', 'error'); return; }
    }
    VFS.currentUser = username;
    this.byId('login-screen').style.display = 'none';
    this.byId('new-user-form').style.display = 'none';
    await VFS.loadUser(username);
    await GameService.init();
    this.loadUserState();
  },

  toggleNewUserForm() {
    const f = this.byId('new-user-form');
    f.style.display = f.style.display === 'flex' ? 'none' : 'flex';
  },

  async createUser() {
    const name = this.byId('new-u-name').value.trim();
    const icon = this.byId('new-u-icon').value.trim() || '👤';
    const pass = this.byId('new-u-pass').value;
    if (!name) return notify('Укажите имя профиля', 'error');
    if (Object.prototype.hasOwnProperty.call(VFS.users, name)) return notify('Такой профиль уже существует', 'error');
    VFS.users[name] = { icon, pass };
    await VFS.saveUsers();
    this.byId('new-u-name').value = '';
    this.byId('new-u-pass').value = '';
    this.byId('new-user-form').style.display = 'none';
    this.renderUsersGrid();
    notify(`Профиль «${name}» создан`, 'success');
  },

  /** Выход: закрыть всё пользовательское и показать экран входа */
  logout() {
    WM.closeAll(true);
    DESK.clear();
    UI.hideMenus();
    START.close();
    CC.hide();
    NOTIFY.hideCenter();
    MODAL.cancelAll();
    VFS.currentUser = '';
    this.byId('login-screen').style.display = 'flex';
    this.renderUsersGrid();
  },

  /** Применить конфигурацию вошедшего пользователя */
  loadUserState() {
    const c = VFS.config;
    c.theme = c.theme || {};
    const t = c.theme;
    if (t.snapWindows === undefined) t.snapWindows = true;
    if (!t.winCtrlPos) t.winCtrlPos = 'right';
    if (!t.taskbarPos) t.taskbarPos = 'horizontal';
    if (!t.openAnim) t.openAnim = 'anim-fade';
    if (!t.moveAnim) t.moveAnim = 'move-none';
    if (!c.dockSettings || typeof c.dockSettings !== 'object') c.dockSettings = { bg: '#161f29', op: '0.8', border: '#444444', confirm: false };
    // До 2.0.5 подтверждение закрытия было включено по умолчанию. У профилей, созданных
    // раньше, оно осталось в конфиге — снимаем один раз (включить можно в настройках дока).
    c.ui = c.ui || {};
    if (!c.ui.confirmDefaultOff) {
      if (c.dockSettings.confirm === true) c.dockSettings.confirm = false;
      c.ui.confirmDefaultOff = true;
    }
    if (!c.dockPos) c.dockPos = { x: null, y: null };
    if (!c.iconPos) c.iconPos = {};
    if (!c.winSizes) c.winSizes = {};
    if (!c.widgets) {
      c.widgets = {
        'clock-widget': { visible: true, top: false },
        'windows-widget': { visible: true, top: false },
        'storage-widget': { visible: true, top: false },
      };
    }

    for (const k in this.defaultVars) document.documentElement.style.setProperty(k, this.defaultVars[k]);
    this.applySettings();

    DESK.render();
    this.applyWidgetState();
    this.applyWidgetSettingsToDOM();
    WM.applyDockSettings();
    CC.syncUI();
    START.setUser();
    notify(`Добро пожаловать, ${VFS.currentUser}!`, 'success');
  },

  /** Применить все сохранённые настройки к DOM (обои, класс темы, иконка Пуска, CSS-переменные) */
  applySettings() {
    const c = VFS.config;
    const t = c.theme || {};
    const desk = this.byId('desktop');
    if (desk) {
      desk.style.backgroundImage = c.bgValue ? `url("${String(c.bgValue).replace(/"/g, '%22')}")` : 'none';
      desk.style.backgroundColor = t.bgColor || '#0f1720';
    }
    document.body.classList.remove(...Array.from(document.body.classList).filter(cl => cl.startsWith('theme-')));
    if (t.cssClass) document.body.classList.add(t.cssClass);
    // Иконка — в отдельном span, чтобы не затереть счётчик уведомлений на кнопке
    const burger = this.byId('burger-icon');
    if (burger) burger.textContent = t.startIcon || '📱';
    // Применяем только настоящие CSS-переменные (в 1.13 сюда попадали cssClass/startIcon)
    for (const key in t) {
      if (key.startsWith('--')) document.documentElement.style.setProperty(key, t[key]);
    }
    document.body.setAttribute('data-ctrl-pos', t.winCtrlPos || 'right');
    document.body.setAttribute('data-taskbar-pos', t.taskbarPos || 'horizontal');
    if (typeof CC !== 'undefined' && CC.applyPanelsUI) CC.applyPanelsUI();
  },

  // ------------------------------ виджеты ------------------------------
  tickClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ct = this.byId('clock-time');
    if (ct) ct.textContent = `${hh}:${mm}`;
    const cd = this.byId('clock-date');
    if (cd) cd.textContent = now.toLocaleDateString('ru-RU');
  },

  /** Позиция виджета часов + первичная отрисовка */
  applyWidgetState() {
    const w = this.byId('clock-widget');
    // Позиция по умолчанию — чтобы часы не накрывали иконки: на ТВ/телефоне справа сверху
    const def = OS.device === 'tv' ? { x: Math.max(20, window.innerWidth - 200), y: 40 }
      : OS.device === 'phone' ? { x: Math.max(16, window.innerWidth - 170), y: Math.max(120, window.innerHeight - 250) }
      : { x: 100, y: 100 };
    const pos = VFS.config.widgetPos || def;
    w.style.left = pos.x + 'px';
    w.style.top = pos.y + 'px';
    this.initWidgetDrag(w);
  },

  /** Перетаскивание виджета часов (pointer events) */
  initWidgetDrag(w) {
    if (w._dragWired) return;
    w._dragWired = true;
    w.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      w.setPointerCapture(e.pointerId);
      const sX = e.clientX - w.offsetLeft, sY = e.clientY - w.offsetTop;
      const move = ev => { w.style.left = (ev.clientX - sX) + 'px'; w.style.top = Math.max(0, ev.clientY - sY) + 'px'; };
      const up = () => {
        w.removeEventListener('pointermove', move);
        w.removeEventListener('pointerup', up);
        VFS.config.widgetPos = { x: parseInt(w.style.left) || 0, y: parseInt(w.style.top) || 0 };
        saveProfile();
      };
      w.addEventListener('pointermove', move);
      w.addEventListener('pointerup', up);
    });
  },

  /** Показать/скрыть виджеты по конфигу */
  applyWidgetSettingsToDOM() {
    const widgets = VFS.config.widgets || {};
    for (const wId in widgets) {
      const el = this.byId(wId);
      if (!el) continue;
      const cfg = widgets[wId];
      el.style.display = cfg.visible ? 'flex' : 'none';
      el.style.zIndex = cfg.top ? '9999999' : '50';
    }
    WM.renderDock();
  },

  /** Кольцевая диаграмма хранилища */
  async updateStorageChart() {
    if (!(navigator.storage && navigator.storage.estimate)) return;
    try {
      const est = await navigator.storage.estimate();
      this.storage.used = est.usage || 0;
      this.storage.quota = est.quota || 0;
      const percent = this.storage.quota ? Math.min(Math.round((this.storage.used / this.storage.quota) * 100), 100) : 0;
      const circle = this.byId('storage-circle');
      const text = this.byId('storage-text');
      if (circle) circle.setAttribute('stroke-dasharray', `${percent}, 100`);
      if (text) text.textContent = `${percent}%`;
    } catch (e) { /* хранилище недоступно — не критично */ }
  },

  showStorageInfo() {
    if (this.storage.quota > 0) {
      notify(`Занято: ${this.fmtBytes(this.storage.used)} из ${this.fmtBytes(this.storage.quota)}`, 'info');
    } else {
      notify('Информация о хранилище недоступна', 'error');
    }
  },

  // ------------------------------ обои ------------------------------
  pickWallpaper() {
    const inp = this.byId('file-upload');
    inp.onchange = async e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        VFS.config.bgValue = await this.readFileAsDataURL(f);
        saveProfile();
        this.applySettings();
        notify('Обои установлены', 'success');
      } catch (err) { notify('Не удалось прочитать изображение', 'error'); }
    };
    inp.click();
  },

  // ------------------------------ система ------------------------------
  about() {
    const st = VFS.stats();
    MODAL.open({
      title: 'О системе',
      width: 420,
      html: `
        <div class="about">
          <div class="about-logo">💻 WebSAOS <b>${OS.version}</b></div>
          <div class="about-sub">браузерная операционная система</div>
          <table class="kv">
            <tr><td>Пользователь</td><td>${this.esc(VFS.currentUser)}</td></tr>
            <tr><td>Аптайм сессии</td><td>${this.fmtUptime((Date.now() - this.bootedAt) / 1000)}</td></tr>
            <tr><td>Приложений</td><td>${Object.keys(VFS.apps).length}</td></tr>
            <tr><td>Файлов</td><td>${st.files} (${this.fmtBytes(st.bytes)})</td></tr>
            <tr><td>Хранилище</td><td>${this.fmtBytes(this.storage.used)} / ${this.fmtBytes(this.storage.quota)}</td></tr>
            <tr><td>Браузер</td><td class="small">${this.esc(navigator.userAgent.slice(0, 80))}…</td></tr>
          </table>
        </div>`,
      buttons: [{ text: 'Закрыть', value: true, primary: true }],
    });
  },

  /** Полный сброс: очистить IndexedDB и localStorage */
  async fullReset() {
    const ok = await MODAL.confirm(
      'Будут удалены все профили, приложения, файлы и настройки. Действие необратимо. Продолжить?',
      { title: 'Сброс системы', okText: 'Удалить всё', danger: true },
    );
    if (!ok) return;
    await window.idb.clear();
    localStorage.clear();
    location.reload();
  },

  reboot() {
    notify('Перезагрузка системы…', 'info');
    setTimeout(() => location.reload(), 400);
  },

  // ------------------------------ PWA ------------------------------
  /** Регистрация service worker'а (только по http(s); в 1.13 пытались регистрировать blob: URL — так нельзя).
   *  update() принудительно сверяет sw.js с сервером, минуя HTTP-кэш, чтобы обновления доходили сразу. */
  registerSW() {
    if (!('serviceWorker' in navigator) || !/^https?:/.test(location.protocol)) return;
    navigator.serviceWorker.register('sw.js')
      .then(reg => { if (reg && typeof reg.update === 'function') reg.update().catch(() => undefined); })
      .catch(err => console.warn('SW: ', err));
  },
};

/** Сохранить настройки профиля */
function saveProfile() {
  if (VFS.currentUser) VFS.saveConfig().catch(e => console.warn('saveConfig', e));
}

// ===========================================================================
//  UI — контекстные меню и панели
// ===========================================================================
const UI = {
  /** Тип последнего указателя ('mouse' | 'touch' | 'pen') — чтобы отличить тап пальцем от клика мышью на гибридных устройствах */
  lastPointerType: '',

  init() {
    document.addEventListener('pointerdown', e => { this.lastPointerType = e.pointerType || ''; }, true);
    document.addEventListener('click', e => {
      this.hideMenus();
      const inMenu = !!e.target.closest('#start-menu');
      if (!inMenu && !e.target.closest('#taskbar-container')) START.close();
      // клик по плитке меню сам открывает панель — не закрывать её тут же
      if (!inMenu && !e.target.closest('#control-center')) CC.hide();
      if (!inMenu && !e.target.closest('#notif-center')) NOTIFY.hideCenter();
    });
  },

  /** Показать контекстное меню в точке события (мышь/тач) с учётом границ экрана */
  showMenu(menu, e) {
    const m = typeof menu === 'string' ? OS.$(menu) : menu;
    if (!m) return;
    this.hideMenus();
    m.style.display = 'flex';
    m.style.visibility = 'hidden';
    m.style.left = '0px';
    m.style.top = '0px';
    const x = e.clientX ?? (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
    const y = e.clientY ?? (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
    const r = m.getBoundingClientRect();
    // Нижняя «безопасная зона»: не залезаем под панель задач (актуально для телефона)
    const tb = OS.$('.taskbar-container');
    const tbR = tb ? tb.getBoundingClientRect() : null;
    const safeBottom = (tbR && tbR.height > 0 && tbR.top > window.innerHeight * 0.6)
      ? Math.max(8, window.innerHeight - tbR.top + 4) : 8;
    m.style.maxHeight = `calc(100vh - ${safeBottom + 16}px)`;
    m.style.left = OS.clamp(x, 8, Math.max(8, window.innerWidth - r.width - 8)) + 'px';
    m.style.top = OS.clamp(y, 8, Math.max(8, window.innerHeight - r.height - safeBottom)) + 'px';
    m.style.visibility = '';
  },

  hideMenus() { OS.$$('.context-menu-base').forEach(m => { m.style.display = 'none'; }); },

  /**
   * Можно ли программно фокусировать поле ввода при открытии панели/меню.
   * На сенсорных устройствах (основной указатель — палец) автофокус в <input>
   * поднимает экранную клавиатуру и закрывает половину интерфейса, поэтому
   * фокусируемся только там, где есть мышь/точный указатель.
   */
  canAutoFocus() {
    return typeof window.matchMedia === 'function'
      && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  },
  /**
   * @param {HTMLElement} el        поле ввода
   * @param {boolean}     [viaTouch] действие выполнено касанием (тап по кнопке) — даже при
   *                             мышином основном указателе (ноутбук с сенсорным экраном) клавиатуру не поднимаем
   */
  autoFocus(el, viaTouch) {
    if (!el) return;
    if (viaTouch === true || this.lastPointerType === 'touch') return;
    if (!this.canAutoFocus()) return;
    el.focus();
  },

  /**
   * Показать всплывающее меню из массива пунктов (без inline-onclick и без XSS).
   * @param {Event} e            событие (мышь/тач) — позиция меню
   * @param {Array}  items       [{ text, danger, disabled, onClick }] или 'sep'
   */
  popupMenu(e, items) {
    const m = OS.$('#icon-context-menu');
    if (!m) return;
    m.innerHTML = '';
    for (const it of items) {
      if (it === 'sep' || it.sep) { const hr = document.createElement('hr'); hr.className = 'cm-sep'; m.appendChild(hr); continue; }
      const div = document.createElement('div');
      div.className = 'cm-item' + (it.danger ? ' danger' : '') + (it.disabled ? ' disabled' : '') + (it.label ? ' label' : '');
      div.textContent = it.text;
      if (!it.disabled && !it.label && typeof it.onClick === 'function') {
        div.addEventListener('click', ev => { ev.stopPropagation(); UI.hideMenus(); it.onClick(ev); });
      }
      m.appendChild(div);
    }
    this.showMenu(m, e);
  },
};

// ===========================================================================
//  CC — Центр управления
// ===========================================================================
const CC = {
  el: null,

  init() {
    this.el = OS.byId('control-center');
    // список тем
    const sel = OS.byId('sel-theme');
    for (const key in Themes) {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = Themes[key].name;
      sel.appendChild(opt);
    }
    this.initDrag();
  },

  // ---------------- видимость ----------------
  isVisible() { return this.el.style.display === 'flex'; },

  toggle(e) {
    if (e) e.stopPropagation();
    if (this.isVisible()) this.hide(); else this.show();
  },

  show() {
    this.el.classList.remove('cc-closing');
    this.el.style.display = 'flex';
    // Панели всегда выше панели задач (99990), но ниже меню «Пуск» (100000)
    this.el.style.zIndex = '99999';
    this.syncUI();
    START.close();
    NOTIFY.hideCenter();
    if (HOTKEYS && HOTKEYS.focusEnabled()) {
      HOTKEYS.focusPush({
        name: 'cc',
        container: this.el,
        sel: 'button, select, input[type="range"], input[type="color"], input[type="checkbox"]',
        onActivate: (el) => el.click(),
      });
    }
  },

  hide() {
    if (!this.isVisible() || this.el.classList.contains('cc-closing')) return;
    this.el.classList.add('cc-closing');
    setTimeout(() => { this.el.style.display = 'none'; this.el.classList.remove('cc-closing'); }, 250);
    if (HOTKEYS && HOTKEYS.focusEnabled() && HOTKEYS.focusCurrent()?.name === 'cc') HOTKEYS.focusPop();
  },

  /** Перетаскивание за заголовок */
  initDrag() {
    const header = this.el.querySelector('.cc-header');
    header.addEventListener('pointerdown', e => {
      if (e.target.closest('button, input, select')) return;
      e.preventDefault();
      const cc = this.el;
      cc.style.zIndex = '99999';
      cc.setPointerCapture(e.pointerId);
      const sX = e.clientX, sY = e.clientY;
      const startLeft = cc.offsetLeft, startTop = cc.offsetTop;
      cc.style.right = 'auto';
      cc.style.bottom = 'auto';
      const move = ev => {
        cc.style.left = OS.clamp(startLeft + (ev.clientX - sX), 0, Math.max(0, window.innerWidth - cc.offsetWidth)) + 'px';
        cc.style.top = OS.clamp(startTop + (ev.clientY - sY), 0, Math.max(0, window.innerHeight - cc.offsetHeight)) + 'px';
      };
      const up = () => {
        cc.removeEventListener('pointermove', move);
        cc.removeEventListener('pointerup', up);
        VFS.config.ccPos = { left: cc.style.left, top: cc.style.top };
        saveProfile();
      };
      cc.addEventListener('pointermove', move);
      cc.addEventListener('pointerup', up);
    });
    // сохранённая позиция
    if (VFS.config.ccPos) {
      this.el.style.left = VFS.config.ccPos.left;
      this.el.style.top = VFS.config.ccPos.top;
      this.el.style.right = 'auto';
      this.el.style.bottom = 'auto';
    }
  },

  // ---------------- синхронизация элементов управления с конфигом ----------------
  syncUI() {
    const t = VFS.config.theme || {};
    OS.byId('sel-theme').value = t.preset || '';
    OS.byId('cc-snap-windows').checked = t.snapWindows !== false;
    OS.byId('sel-win-ctrl-pos').value = t.winCtrlPos || 'right';
    OS.byId('sel-taskbar-pos').value = t.taskbarPos || 'horizontal';
    this.applyPanelsUI();
    OS.byId('cc-theme-mode').checked = !!t.isLightMode;
    OS.byId('sel-anim-open').value = t.openAnim || 'anim-fade';
    OS.byId('sel-anim-move').value = t.moveAnim || 'move-none';
    const devSel = OS.byId('cc-device');
    if (devSel) devSel.value = OS.device || 'pc';
    const setRange = (id, val) => { const el = OS.byId(id); if (el && val !== undefined && val !== null && !Number.isNaN(val)) el.value = val; };
    setRange('cc-accent', t['--accent']);
    setRange('cc-border', t['--win-border']);
    if (/^#[0-9a-f]{6}$/i.test(t.bgColor || '')) setRange('cc-bg-color', t.bgColor);
    setRange('cc-opacity', t['--win-opacity']);
    setRange('cc-glass', parseInt(t['--glass-blur']));
    setRange('cc-bg-blur', parseInt(t['--blur']));
    setRange('cc-shadow', t['--shadow-op']);
    OS.byId('lbl-op').textContent = t['--win-opacity'] ?? '';
    OS.byId('lbl-gbl').textContent = t['--glass-blur'] ?? '';
    OS.byId('lbl-bl').textContent = t['--blur'] ?? '';
    OS.byId('lbl-shd').textContent = t['--shadow-op'] ?? '';
    this.loadRadiiUI();
    this.loadWidgetSettings(OS.byId('sel-widget').value);
    WM.syncDockSettingsUI();
  },

  // ---------------- темы ----------------
  /** Применить пресет темы */
  /** Применить пресет темы. Пустая строка / null — «Индивидуальная настройка» (сброс пресета). */
  applyThemePreset(id) {
    const theme = id ? Themes[id] : null;
    if (id && !theme) return;
    const t = VFS.config.theme;
    t.preset = id || '';
    // Сбрасываем управляемые пресетами переменные к значениям по умолчанию
    for (const k of OS.themeVarKeys) t[k] = OS.defaultVars[k];
    // Возврат к индивидуальной настройке: снимаем класс пресета и его атрибуты
    t.cssClass = '';
    t.startIcon = '';
    t.bgColor = '#0f1720';
    t.isLightMode = false;
    // Положение кнопок окна и панели задач тоже задают пресеты — возвращаем значения по умолчанию
    t.winCtrlPos = 'right';
    t.taskbarPos = 'horizontal';
    if (theme) {
      if (theme.cssClass) t.cssClass = theme.cssClass;
      if (theme.startIcon) t.startIcon = theme.startIcon;
      if (theme.bg) t.bgColor = theme.bg;
      for (const k in theme.vars) t[k] = theme.vars[k];
      if (theme.settings) {
        if (theme.settings.isLightMode !== undefined) t.isLightMode = theme.settings.isLightMode;
        if (theme.settings.winCtrlPos) t.winCtrlPos = theme.settings.winCtrlPos;
        if (theme.settings.taskbarPos) t.taskbarPos = theme.settings.taskbarPos;
      }
    }
    OS.applySettings();
    saveProfile();
    this.syncUI();
    OSAPI.emitTheme();
    notify(theme ? `Тема «${theme.name}» применена` : 'Индивидуальная настройка темы', 'success');
  },

  // ---------------- окна и виджеты ----------------
  /** Панели интерфейса: панель задач, док окон, кнопки в меню «Пуск» */
  applyPanelsUI() {
    const ui = (VFS.config.ui = VFS.config.ui || {});
    const body = document.body;
    body.classList.toggle('no-taskbar', ui.taskbar === false);
    body.classList.toggle('no-start-footer', ui.startFooter === false);
    const boxes = {
      'cc-show-taskbar': ui.taskbar !== false,
      'cc-show-dock': ui.dock !== false,
      'cc-show-start-footer': ui.startFooter !== false,
    };
    for (const id in boxes) { const el = OS.byId(id); if (el) el.checked = boxes[id]; }
    const dockWidget = (VFS.config.widgets || {})['windows-widget'];
    if (dockWidget) dockWidget.visible = ui.dock !== false;
    if (typeof START !== 'undefined' && START.applyFooterVisibility) START.applyFooterVisibility();
    if (typeof WM !== 'undefined' && WM.renderDock) WM.renderDock();
  },

  updatePanels() {
    const ui = (VFS.config.ui = VFS.config.ui || {});
    ui.taskbar = OS.byId('cc-show-taskbar').checked;
    ui.dock = OS.byId('cc-show-dock').checked;
    ui.startFooter = OS.byId('cc-show-start-footer').checked;
    const w = (VFS.config.widgets || {})['windows-widget'];
    if (w) w.visible = ui.dock;
    saveProfile();
    this.applyPanelsUI();
  },

  updateSnapping() { VFS.config.theme.snapWindows = OS.byId('cc-snap-windows').checked; saveProfile(); },
  setWinCtrlPos(val) { VFS.config.theme.winCtrlPos = val; document.body.setAttribute('data-ctrl-pos', val); saveProfile(); },
  setTaskbarPos(val) {
    VFS.config.theme.taskbarPos = val;
    document.body.setAttribute('data-taskbar-pos', val);
    saveProfile();
    START.close();
  },
  setAnim(type, val) {
    if (type === 'open') VFS.config.theme.openAnim = val; else VFS.config.theme.moveAnim = val;
    saveProfile();
  },

  /** Светлая/тёмная тема */
  setLightMode(isLight) {
    const t = VFS.config.theme;
    t.isLightMode = !!isLight;
    t['--win-bg-rgb'] = isLight ? '240, 245, 250' : '22, 31, 41';
    t['--text'] = isLight ? '#1a1a1a' : '#e6eef8';
    OS.applySettings();
    this.syncUI();
    saveProfile();
    OSAPI.emitTheme();
  },

  /** Цвет фона стола (сохраняется — в 1.13 терялся после перезагрузки) */
  setBgColor(hex) {
    VFS.config.theme.bgColor = hex;
    OS.byId('desktop').style.backgroundColor = hex;
    saveProfile();
  },

  /** Обои по URL */
  async setWallpaperUrl() {
    const url = await MODAL.prompt('Адрес изображения (https://…)', { title: 'Обои по URL', value: 'https://', placeholder: 'https://' });
    if (!url) return;
    if (!/^(https?:\/\/|data:image\/)/i.test(url.trim())) return notify('Допускаются только http(s) ссылки и data:image', 'error');
    VFS.config.bgValue = url.trim();
    saveProfile();
    OS.applySettings();
    notify('Обои установлены', 'success');
  },

  // ---------------- радиусы ----------------
  updateRadii() {
    const target = OS.byId('sel-radius-target').value;
    const val = ['r-tl', 'r-tr', 'r-br', 'r-bl'].map(id => OS.byId(id).value + 'px').join(' ');
    OS.setVar(target, val);
  },

  loadRadiiUI() {
    const target = OS.byId('sel-radius-target').value;
    const val = VFS.config.theme[target] || OS.defaultVars[target];
    const parts = String(val).replace(/px/g, '').split(/\s+/).filter(Boolean);
    if (parts.length === 4) {
      OS.byId('r-tl').value = parts[0];
      OS.byId('r-tr').value = parts[1];
      OS.byId('r-br').value = parts[2];
      OS.byId('r-bl').value = parts[3];
    }
  },

  // ---------------- виджеты ----------------
  loadWidgetSettings(wId) {
    const widgets = VFS.config.widgets || {};
    if (!widgets[wId]) widgets[wId] = { visible: true, top: false };
    OS.byId('widget-visible').checked = !!widgets[wId].visible;
    OS.byId('widget-top').checked = !!widgets[wId].top;
  },

  updateWidgetSettings() {
    const wId = OS.byId('sel-widget').value;
    VFS.config.widgets[wId] = {
      visible: OS.byId('widget-visible').checked,
      top: OS.byId('widget-top').checked,
    };
    // Док окон настраивается и здесь, и тумблером в «Панелях» — держим их синхронными
    if (wId === 'windows-widget') {
      VFS.config.ui = VFS.config.ui || {};
      VFS.config.ui.dock = VFS.config.widgets[wId].visible;
      const cb = OS.byId('cc-show-dock');
      if (cb) cb.checked = VFS.config.ui.dock;
    }
    saveProfile();
    OS.applyWidgetSettingsToDOM();
  },
};

// Старт системы — после разбора DOM (скрипты подключены в конце body)
document.addEventListener('DOMContentLoaded', () => OS.boot());
