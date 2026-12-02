'use strict';
/**
 * windows.js — оконный менеджер (WM) WebSAOS 2.0.
 *
 *  • системные окна (есть в index.html), окна приложений (iframe) и папок рабочего стола;
 *  • фокус, активное окно, сворачивание/разворачивание с восстановлением геометрии;
 *  • перетаскивание за заголовок (pointer events) и прилипание к краям (snap);
 *  • ресайз за 8 ручек;
 *  • док открытых окон (#windows-widget).
 */

const WM = {
  /** id → { id, el, icon, title, state:'open'|'minimized', kind:'builtin'|'app'|'folder', appId, lastFocus, preMax } */
  windows: new Map(),
  /** порядок иконок в доке */
  dockOrder: [],
  hl: null,
  _ctxWin: null,

  /** Системные окна: id → [иконка, заголовок] */
  BUILTIN: {
    'win-app-manager': ['📦', 'Менеджер приложений'],
    'win-app-editor': ['✏️', 'Редактор приложения'],
    'win-store': ['🛒', 'Каталог приложений'],
    'win-settings': ['⚙️', 'Настройки системы'],
    'win-ww-settings': ['🎛', 'Настройки дока'],
    'win-terminal': ['🔲', 'Терминал'],
    'win-file-manager': ['📁', 'Файловый менеджер'],
    'win-notepad': ['📝', 'Блокнот'],
    'win-taskman': ['📈', 'Менеджер задач'],
  },

  /** Зоны прилипания в процентах экрана */
  SNAP: {
    tl: { left: 0, top: 0, width: 50, height: 50 },
    tr: { left: 50, top: 0, width: 50, height: 50 },
    bl: { left: 0, top: 50, width: 50, height: 50 },
    br: { left: 50, top: 50, width: 50, height: 50 },
    top: { left: 0, top: 0, width: 100, height: 50 },
    bottom: { left: 0, top: 50, width: 100, height: 50 },
    left: { left: 0, top: 0, width: 50, height: 100 },
    right: { left: 50, top: 0, width: 50, height: 100 },
  },

  ANIM_CLASSES: ['anim-fade', 'anim-zoom', 'anim-slide', 'anim-flip', 'anim-page'],

  init() {
    this.hl = OS.$('#snap-highlight');
    OS.$$('.window').forEach(w => this.setupWindow(w));

    // Телефон: свайп от левого края вправо = «назад» — закрывает активное окно
    // (проверяем устройство внутри обработчика: класс device-* может появиться позже init)
    {
      let startX = 0, startY = 0, tracking = false;
      document.addEventListener('touchstart', e => {
        const t = e.touches[0];
        if (!t) return;
        tracking = OS.device === 'phone' && t.clientX <= 26 && !!this.activeId();
        startX = t.clientX; startY = t.clientY;
      }, { passive: true });
      document.addEventListener('touchmove', e => {
        if (!tracking) return;
        const t = e.touches[0];
        if (!t) return;
        if (t.clientX - startX > 80 && Math.abs(t.clientY - startY) < 70) {
          tracking = false;
          const id = this.activeId();
          if (id) {
            // Жест «назад» — намеренное действие, диалог подтверждения тут только мешает
            this.close(id, true);
            if (navigator.vibrate) navigator.vibrate(10);
          }
        }
      }, { passive: true });
      document.addEventListener('touchend', () => { tracking = false; }, { passive: true });
      document.addEventListener('touchcancel', () => { tracking = false; }, { passive: true });
    }

    // Кнопки управления окнами (делегирование, data-win-act / data-win)
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-win-act]');
      if (!b) return;
      const win = b.closest('.window');
      const id = b.dataset.win || (win && win.id);
      if (!id) return;
      const act = b.dataset.winAct;
      if (act === 'min') this.minimize(id);
      else if (act === 'max') this.toggleMaximize(id);
      else if (act === 'close') this.close(id);
    });

    // Фокус по нажатию
    document.addEventListener('pointerdown', e => {
      const w = e.target.closest('.window');
      if (w && this.windows.has(w.id)) this.focus(w.id);
    }, true);

    // Контекстное меню дока
    OS.$('#wcm-focus').onclick = () => { this.restore(this._ctxWin); UI.hideMenus(); };
    OS.$('#wcm-max').onclick = () => { this.restore(this._ctxWin); this.toggleMaximize(this._ctxWin); UI.hideMenus(); };
    OS.$('#wcm-close').onclick = () => { this.close(this._ctxWin); UI.hideMenus(); };

    this.applyDockSettings();
    this.initDockDrag();
    this.renderDock();

    // Телефон: после поворота экрана окна снова вписываем в видимую область
    const refit = OS.debounce(() => {
      if (OS.device !== 'phone') return;
      this.windows.forEach(r => { if (r.state === 'open') this.fitWindow(r.el); });
    }, 150);
    window.addEventListener('resize', refit);
    window.addEventListener('orientationchange', refit);
  },

  // ------------------------------------------------------------------
  //  Регистрация и фокус
  // ------------------------------------------------------------------
  /**
   * ТВ: окна по умолчанию крупнее (шрифты 12–14 px нечитаемы с дивана).
   * Если пользователь уже менял размер окна — уважаем сохранённое значение.
   */
  applyDeviceScale(w) {
    if (OS.device !== 'tv' || !w) return;
    if ((VFS.config.winSizes || {})[w.id]) return;
    const width = w.offsetWidth, height = w.offsetHeight;
    if (!width || !height) return;
    const k = 1.35;
    w.style.width = Math.round(Math.min(width * k, window.innerWidth - 120)) + 'px';
    w.style.height = Math.round(Math.min(height * k, window.innerHeight - 220)) + 'px';
  },

  setupWindow(w) {
    // Заголовки встроенных окон — обычный текст во flex-контейнере, из-за чего
    // text-overflow: ellipsis не работал и на телефоне заголовок обрезался без «…».
    // Оборачиваем текст в .win-title-text (значок .win-badge при этом сохраняется).
    const head = w.querySelector('.win-header > span');
    if (head && !head.querySelector('.win-title-text')) {
      const textNodes = [...head.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
      if (textNodes.length) {
        const span = document.createElement('span');
        span.className = 'win-title-text';
        textNodes.forEach(n => span.appendChild(n));
        head.insertBefore(span, head.firstChild);
      }
    }
    this.initDrag(w);
    this.initResize(w);
  },

  /** Зарегистрировать окно в менеджере (и вывести на передний план) */
  register(id, { icon = '🗔', title = 'Окно', kind = 'builtin', appId = null } = {}) {
    const el = OS.byId(id);
    if (!el) return null;
    let rec = this.windows.get(id);
    if (!rec) {
      rec = { id, el, icon, title, state: 'open', kind, appId, lastFocus: Date.now(), preMax: null };
      this.windows.set(id, rec);
    } else {
      Object.assign(rec, { icon, title, state: 'open', kind, appId: appId ?? rec.appId });
    }
    this.focus(id);
    return rec;
  },

  /** Сделать окно активным */
  focus(id) {
    const rec = this.windows.get(id);
    if (!rec) return;
    rec.el.style.zIndex = OS.nextZ();
    rec.lastFocus = Date.now();
    this.windows.forEach(r => r.el.classList.toggle('active', r.id === id));
    this.renderDock();
    this.pushFocusContext(rec);
  },

  /**
   * ТВ/пульт: окно становится контекстом навигации — стрелки ходят по его кнопкам,
   * полям и строкам, Enter активирует, Esc возвращает к предыдущему уровню.
   * (Сам контекст создаётся один раз на окно, повторный фокус лишь перерисовывает его.)
   */
  pushFocusContext(rec) {
    if (!HOTKEYS || typeof HOTKEYS.focusEnabled !== 'function' || !HOTKEYS.focusEnabled()) return;
    if (!rec || rec.state !== 'open') return;
    const name = 'window:' + rec.id;
    const cur = HOTKEYS.focusCurrent();
    if (cur && cur.name === name) { HOTKEYS.focusRender(); return; }
    while (HOTKEYS.focusCurrent() && String(HOTKEYS.focusCurrent().name).startsWith('window:')) HOTKEYS.focusPop();
    HOTKEYS.focusPush({
      name,
      container: rec.el,
      sel: 'button, input, select, textarea, .fm-tab, .fm-item, .app-row, .settings-row, .tm-row, .store-card .btn',
      onActivate: (el) => {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') { try { el.focus(); } catch (_) {} return; }
        el.click();
      },
    });
    // Начинаем с содержимого окна, а не с кнопок в заголовке: Enter на «свернуть» — плохой первый шаг
    const ctx = HOTKEYS.focusCurrent();
    const content = rec.el.querySelector('.win-content');
    if (ctx && content) {
      const items = HOTKEYS.focusItems(ctx);
      const i = items.findIndex(el => content.contains(el));
      if (i > 0) { ctx.index = i; HOTKEYS.focusRender(); }
    }
  },

  /** Телефон: вписать окно в экран (ширина/высота и позиция) */
  fitWindow(w) {
    if (!w || w.classList.contains('fullscreen')) return;
    // visualViewport нужен на телефонах: innerHeight считается по «большому» вьюпорту,
    // и окно уезжало под адресную строку вместе с кнопкой закрытия.
    const vv = window.visualViewport;
    const vw = Math.round(vv ? vv.width : window.innerWidth);
    const vh = Math.round(vv ? vv.height : window.innerHeight);
    const pad = 8;
    const barBottom = OS.device === 'phone' ? 76 : (document.body.classList.contains('no-taskbar') ? 8 : 84);
    const maxW = Math.max(240, vw - pad * 2);
    const maxH = Math.max(200, vh - barBottom);
    const r = w.getBoundingClientRect();
    const width = Math.min(Math.round(r.width) || maxW, maxW);
    const height = Math.min(Math.round(r.height) || maxH, maxH);
    w.style.maxWidth = maxW + 'px';
    w.style.maxHeight = maxH + 'px';
    w.style.width = width + 'px';
    w.style.height = height + 'px';
    w.style.left = OS.clamp(Math.round(r.left), pad, Math.max(pad, vw - width - pad)) + 'px';
    w.style.top = OS.clamp(Math.round(r.top), pad, Math.max(pad, vh - height - pad)) + 'px';
  },

  /** Активное (последнее в фокусе) окно */
  activeId() {
    let best = null;
    this.windows.forEach(r => { if (r.state === 'open' && (!best || r.lastFocus > best.lastFocus)) best = r; });
    return best ? best.id : null;
  },

  /** Список окон, начиная с самого свежего в фокусе */
  list() {
    return Array.from(this.windows.values()).sort((a, b) => b.lastFocus - a.lastFocus);
  },

  setTitle(id, title) {
    const rec = this.windows.get(id);
    if (!rec) return;
    rec.title = String(title);
    const span = rec.el.querySelector('.win-title-text');
    if (span) span.textContent = `${rec.icon} ${rec.title}`;
    const head = rec.el.querySelector('.win-header > span');
    if (head && !span) head.textContent = rec.title;
    this.renderDock();
  },

  /** Задать размер окна (px или любая CSS-величина) */
  setSize(id, w, h) {
    const rec = this.windows.get(id);
    if (!rec) return;
    const px = v => (typeof v === 'number' ? Math.round(v) + 'px' : String(v || ''));
    if (w) rec.el.style.width = px(w);
    if (h) rec.el.style.height = px(h);
  },

  setAnimClass(w, anim) {
    this.ANIM_CLASSES.forEach(c => w.classList.remove(c));
    w.classList.add(this.ANIM_CLASSES.includes(anim) ? anim : 'anim-fade');
  },

  // ------------------------------------------------------------------
  //  Открытие / закрытие
  // ------------------------------------------------------------------
  /** Открыть системное окно по id */
  openBuiltin(id) {
    const w = OS.byId(id);
    if (!w) return;
    let [icon, title] = this.BUILTIN[id] || ['🗔', 'Окно'];
    const rec = this.windows.get(id);
    if (rec && rec.state === 'open') { this.focus(id); START.close(); return; }

    this.setupWindow(w);
    this.applySavedSize(w);
    this.setAnimClass(w, (VFS.config.theme || {}).openAnim);
    w.style.display = 'flex';
    this.applyDeviceScale(w);
    this.fitWindow(w);
    if (id === 'win-notepad') title = OS.byId('np-title').textContent || 'Блокнот';

    // Сначала регистрируем (чтобы менеджер задач и док видели окно), затем хуки содержимого
    this.register(id, { icon, title, kind: 'builtin' });
    if (id === 'win-terminal') setTimeout(() => OS.byId('term-input').focus(), 50);
    else if (id === 'win-file-manager') FM.render();
    else if (id === 'win-app-manager') APPS.renderManager();
    else if (id === 'win-store') STORE.render();
    else if (id === 'win-taskman') TASKMAN.start();
    START.close();
  },

  /** Создать окно (для приложений и папок). Если окно с таким id есть — показать. */
  createWindow({ id, icon = '🗔', title = 'Окно', kind = 'app', appId = null, contentHTML = '', width = '80%', height = '60%', top = '12%', left = '10%', badge = '' }) {
    const existing = this.windows.get(id);
    if (existing) {
      if (existing.state === 'minimized') this.restore(id); else this.focus(id);
      return existing.el;
    }
    const w = document.createElement('div');
    w.id = id;
    w.className = 'window';
    w.style.cssText = `width:${width};height:${height};top:${top};left:${left};display:flex;`;
    const contentPad = kind === 'app' ? ' style="padding:0"' : '';
    w.innerHTML = `
      <div class="win-header">
        <span class="win-title">${badge}<span class="win-title-text">${OS.esc(icon)} ${OS.esc(title)}</span></span>
        <div class="win-controls">
          <button class="ctrl-btn" data-win-act="min" data-win="${OS.esc(id)}" title="Свернуть">_</button>
          <button class="ctrl-btn" data-win-act="max" data-win="${OS.esc(id)}" title="Развернуть">□</button>
          <button class="ctrl-btn ctrl-close" data-win-act="close" data-win="${OS.esc(id)}" title="Закрыть">✕</button>
        </div>
      </div>
      <div class="win-content"${contentPad}>${contentHTML}</div>`;
    document.body.appendChild(w);
    this.setupWindow(w);
    this.applySavedSize(w);
    this.setAnimClass(w, (VFS.config.theme || {}).openAnim);
    w.style.display = 'flex';
    this.fitWindow(w);
    this.register(id, { icon, title, kind, appId });
    START.close();
    return w;
  },

  /** Запустить приложение пользователя */
  runApp(id, app = VFS.apps[id]) {
    if (!app) return;
    if (app.type === 'url') { window.open(app.url, '_blank', 'noopener'); return; }
    const winId = 'run-' + id;
    const trusted = app.sandbox === false;
    const badge = trusted
      ? '<span class="win-badge" title="Доверенный режим: прямой доступ к ОС (совместимость с 1.13)">⚠️</span>'
      : '<span class="win-badge" title="Изолировано: доступ к ОС только через API saos.*">🔒</span>';
    this.createWindow({
      id: winId, icon: app.icon, title: app.name, kind: 'app', appId: id, badge,
      contentHTML: `<iframe class="app-frame" id="frame-${OS.esc(id)}" sandbox="${trusted ? OSAPI.SANDBOX_TRUSTED : OSAPI.SANDBOX_ISOLATED}" allow="clipboard-write" referrerpolicy="no-referrer" title="${OS.esc(app.name)}"></iframe>`,
    });
    const frame = OS.byId('frame-' + id);
    OSAPI.attach(frame, { appId: id, winId, trusted });
    frame.srcdoc = OSAPI.buildSrcdoc(app.code || '<p style="font-family:sans-serif;padding:20px">Приложение пустое</p>');
  },

  /** Открыть папку рабочего стола */
  openFolder(folderId, name) {
    const winId = 'win-folder-' + folderId;
    const rec = this.windows.get(winId);
    if (rec) { this.renderFolder(folderId); if (rec.state === 'minimized') this.restore(winId); else this.focus(winId); return; }
    this.createWindow({
      id: winId, icon: '📁', title: name || 'Папка', kind: 'folder', width: 'min(560px, 90vw)', height: 'min(420px, 80vh)', top: '15%', left: '20%',
      contentHTML: `<div class="folder-grid folder-window" id="content-${OS.esc(winId)}"></div>`,
    });
    this.renderFolder(folderId);
  },

  renderFolder(folderId) {
    const cont = OS.byId('content-win-folder-' + folderId);
    if (!cont) return;
    cont.innerHTML = '';
    let any = false;
    for (const id in VFS.apps) {
      if (VFS.apps[id].deskFolderId === folderId) { cont.appendChild(DESK.makeAppIcon(id, VFS.apps[id], { inFolder: folderId })); any = true; }
    }
    if (!any) cont.innerHTML = '<div class="muted" style="padding:20px;grid-column:1/-1">Папка пуста. Перетащите иконку с рабочего стола или используйте её контекстное меню → «Переместить в».</div>';
  },

  /** Закрыть окно (force — без подтверждения) */
  close(id, force = false) {
    const rec = this.windows.get(id);
    if (!rec) return;
    const ds = VFS.config.dockSettings || {};
    if (!force && ds.confirm) {
      MODAL.confirm(`Закрыть окно «${rec.title}»?`, { title: 'Закрытие окна', okText: 'Закрыть' }).then(ok => { if (ok) this.close(id, true); });
      return;
    }
    if (rec.appId) OSAPI.emitTo(rec.appId, 'close', { winId: id });
    if (id === 'win-taskman') TASKMAN.stop();
    if (rec.kind === 'builtin') rec.el.style.display = 'none'; else rec.el.remove();
    this.windows.delete(id);
    if (HOTKEYS && typeof HOTKEYS.focusCurrent === 'function' && String((HOTKEYS.focusCurrent() || {}).name) === 'window:' + id) HOTKEYS.focusPop();
    this.dockOrder = this.dockOrder.filter(x => x !== id);
    this.renderDock();
  },

  minimize(id) {
    const rec = this.windows.get(id);
    if (!rec) return;
    rec.el.style.display = 'none';
    rec.state = 'minimized';
    rec.el.classList.remove('active');
    this.renderDock();
  },

  /** Показать окно и дать фокус */
  restore(id) {
    const rec = this.windows.get(id);
    if (!rec) return;
    rec.el.style.display = 'flex';
    rec.state = 'open';
    this.fitWindow(rec.el);
    this.focus(id);
  },

  /** Клик по иконке дока: свернуть активное или переключиться */
  toggleFromDock(id) {
    const rec = this.windows.get(id);
    if (!rec) return;
    if (rec.state === 'minimized') this.restore(id);
    else if (this.activeId() === id) this.minimize(id);
    else this.focus(id);
  },

  /** Развернуть на весь экран / вернуть прежнюю геометрию */
  toggleMaximize(id) {
    const rec = this.windows.get(id);
    if (!rec) return;
    const w = rec.el;
    if (w.classList.contains('fullscreen')) {
      w.classList.remove('fullscreen');
      const g = rec.preMax;
      if (g) { w.style.left = g.left; w.style.top = g.top; w.style.width = g.width; w.style.height = g.height; }
      rec.preMax = null;
    } else {
      rec.preMax = { left: w.style.left, top: w.style.top, width: w.style.width, height: w.style.height };
      w.classList.add('fullscreen');
    }
    this.focus(id);
  },

  /** Свернуть все окна (запоминая какие) */
  minimizeAll() {
    const hidden = [];
    this.windows.forEach(r => { if (r.state === 'open') { this.minimize(r.id); hidden.push(r.id); } });
    return hidden;
  },

  closeAll(force = false) {
    for (const id of Array.from(this.windows.keys())) this.close(id, force);
  },

  // ------------------------------------------------------------------
  //  Геометрия
  // ------------------------------------------------------------------
  applySavedSize(w) {
    const sizes = VFS.config.winSizes || {};
    if (sizes[w.id]) { w.style.width = sizes[w.id].w; w.style.height = sizes[w.id].h; }
  },

  blockIframes(flag) {
    OS.$$('iframe').forEach(f => { f.style.pointerEvents = flag ? 'none' : ''; });
  },

  /** Определить зону прилипания по координатам указателя */
  detectSnap(x, y) {
    const W = window.innerWidth, H = window.innerHeight;
    const corner = 24, side = 12;
    if (x < corner && y < corner) return 'tl';
    if (x > W - corner && y < corner) return 'tr';
    if (x < corner && y > H - corner) return 'bl';
    if (x > W - corner && y > H - corner) return 'br';
    if (y < side) return 'top';
    if (y > H - side) return 'bottom';
    if (x < side) return 'left';
    if (x > W - side) return 'right';
    return '';
  },

  showSnapHighlight(zone) {
    const hl = this.hl;
    if (!zone) { hl.style.display = 'none'; return; }
    const z = this.SNAP[zone];
    Object.assign(hl.style, { display: 'block', left: z.left + 'vw', top: z.top + 'vh', width: z.width + 'vw', height: z.height + 'vh' });
  },

  applySnap(w, zone) {
    const z = this.SNAP[zone];
    w.dataset.snapped = 'true';
    w.classList.add('snapped');
    Object.assign(w.style, { left: z.left + 'vw', top: z.top + 'vh', width: z.width + 'vw', height: z.height + 'vh' });
  },

  /** Перетаскивание за заголовок */
  initDrag(w) {
    const header = w.querySelector('.win-header');
    if (!header || header._dragWired) return;
    header._dragWired = true;

    header.addEventListener('dblclick', e => {
      if (e.target.closest('button, input, select, textarea, a')) return;
      this.toggleMaximize(w.id);
    });

    header.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.win-controls, button, input, select, textarea, a')) return;
      const rec = this.windows.get(w.id);
      if (!rec) return;
      e.preventDefault();
      this.focus(w.id);

      // Развёрнутое окно при перетаскивании возвращается к прежнему размеру
      if (w.classList.contains('fullscreen')) {
        w.classList.remove('fullscreen');
        const g = rec.preMax;
        if (g) { w.style.left = g.left; w.style.top = g.top; w.style.width = g.width; w.style.height = g.height; }
        rec.preMax = null;
      }

      const snapOn = (VFS.config.theme || {}).snapWindows !== false;
      const moveAnim = (VFS.config.theme || {}).moveAnim || 'move-none';
      const startX = e.clientX, startY = e.clientY;
      let offX = startX - w.offsetLeft, offY = startY - w.offsetTop;
      let lastX = startX, lastY = startY;
      let snapZone = '';

      if (w.dataset.snapped === 'true') {
        // Отлипаем от края: восстанавливаем размер, окно «берётся» пропорционально точке захвата
        const pw = parseInt(w.dataset.preSnapW) || 640, ph = parseInt(w.dataset.preSnapH) || 400;
        const ratioX = w.offsetWidth ? (startX - w.offsetLeft) / w.offsetWidth : 0.5;
        w.style.width = pw + 'px';
        w.style.height = ph + 'px';
        w.style.left = (startX - pw * ratioX) + 'px';
        w.style.top = (startY - 22) + 'px';
        w.dataset.snapped = 'false';
        w.classList.remove('snapped');
        offX = pw * ratioX;
        offY = 22;
      } else {
        w.dataset.preSnapW = w.style.width || (w.offsetWidth + 'px');
        w.dataset.preSnapH = w.style.height || (w.offsetHeight + 'px');
      }

      this.blockIframes(true);
      try { header.setPointerCapture(e.pointerId); } catch (_) { /* не критично */ }

      const move = ev => {
        const dx = ev.clientX - lastX, dy = ev.clientY - lastY;
        lastX = ev.clientX; lastY = ev.clientY;
        w.style.left = OS.clamp(ev.clientX - offX, 80 - w.offsetWidth, window.innerWidth - 80) + 'px';
        w.style.top = OS.clamp(ev.clientY - offY, 0, window.innerHeight - 44) + 'px';
        w.style.transform = '';
        w.style.opacity = '';
        if (moveAnim === 'move-tilt') w.style.transform = `rotate(${dx > 0 ? 1.5 : -1.5}deg)`;
        else if (moveAnim === 'move-cloth') w.style.transform = `skewX(${OS.clamp(-dx * 0.4, -6, 6)}deg) skewY(${OS.clamp(-dy * 0.4, -6, 6)}deg)`;
        else if (moveAnim === 'move-scale') w.style.transform = 'scale(0.97)';
        else if (moveAnim === 'move-ghost') w.style.opacity = '0.6';
        if (snapOn) {
          const z = this.detectSnap(ev.clientX, ev.clientY);
          if (z !== snapZone) { snapZone = z; this.showSnapHighlight(z); }
        }
      };
      let finished = false;
      const up = () => {
        if (finished) return;
        finished = true;
        header.removeEventListener('pointermove', move);
        header.removeEventListener('pointerup', up);
        header.removeEventListener('pointercancel', up);
        header.removeEventListener('lostpointercapture', up);
        this.blockIframes(false);
        this.hl.style.display = 'none';
        w.style.transform = '';
        w.style.opacity = '';
        if (snapOn && snapZone) this.applySnap(w, snapZone);
      };
      header.addEventListener('pointermove', move);
      header.addEventListener('pointerup', up);
      header.addEventListener('pointercancel', up);
      header.addEventListener('lostpointercapture', up);
    });
  },

  /** Ресайз за 8 ручек */
  initResize(w) {
    if (w.querySelector('.resize-handle')) return;
    for (const dir of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const h = document.createElement('div');
      h.className = 'resize-handle rh-' + dir;
      h.title = 'Изменить размер';
      h.addEventListener('pointerdown', e => this.onResizeStart(e, w, dir, h));
      w.appendChild(h);
    }
  },

  onResizeStart(e, w, dir, handle) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const rec = this.windows.get(w.id);
    if (!rec || w.classList.contains('fullscreen')) return;
    if (w.dataset.snapped === 'true') { w.dataset.snapped = 'false'; w.classList.remove('snapped'); }
    this.focus(w.id);

    const sx = e.clientX, sy = e.clientY;
    const r = { left: w.offsetLeft, top: w.offsetTop, width: w.offsetWidth, height: w.offsetHeight };
    const MIN_W = 250, MIN_H = 150;
    this.blockIframes(true);
    try { handle.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }

    const move = ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      let { left, top, width, height } = r;
      if (dir.includes('e')) width = Math.max(MIN_W, r.width + dx);
      if (dir.includes('s')) height = Math.max(MIN_H, r.height + dy);
      if (dir.includes('w')) { width = Math.max(MIN_W, r.width - dx); left = r.left + (r.width - width); }
      if (dir.includes('n')) { height = Math.max(MIN_H, r.height - dy); top = r.top + (r.height - height); }
      Object.assign(w.style, { left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' });
    };
    let finished = false;
    const up = () => {
      if (finished) return;
      finished = true;
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      handle.removeEventListener('lostpointercapture', up);
      this.blockIframes(false);
      VFS.config.winSizes = VFS.config.winSizes || {};
      VFS.config.winSizes[w.id] = { w: w.style.width, h: w.style.height };
      saveProfile();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
    handle.addEventListener('lostpointercapture', up);
  },

  // ------------------------------------------------------------------
  //  Док открытых окон
  // ------------------------------------------------------------------
  renderDock() {
    const cont = OS.$('#ww-icons-container');
    if (!cont) return;
    const active = this.activeId();
    const ids = this.dockOrder.filter(id => this.windows.has(id))
      .concat(Array.from(this.windows.keys()).filter(id => !this.dockOrder.includes(id)));
    this.dockOrder = ids;
    // Пустой док не показываем — он занимал место поверх рабочего стола
    const dock = OS.byId('windows-widget');
    const cfg = (VFS.config.widgets || {})['windows-widget'];
    if (dock) dock.style.display = (ids.length && !(cfg && cfg.visible === false)) ? 'flex' : 'none';
    cont.innerHTML = '';
    ids.forEach((id, i) => {
      const rec = this.windows.get(id);
      const el = document.createElement('div');
      el.className = 'ww-icon' + (rec.state === 'minimized' ? ' minimized' : ' open') + (id === active ? ' focused' : '');
      el.innerHTML = `${OS.esc(rec.icon)}<div class="ww-indicator"></div>`;
      el.title = rec.title;
      el.draggable = true;
      el.onclick = () => this.toggleFromDock(id);
      el.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); this._ctxWin = id; UI.showMenu('#widget-context-menu', e); };
      let timer;
      el.ontouchstart = () => { timer = setTimeout(() => { this._ctxWin = id; const r = el.getBoundingClientRect(); UI.showMenu('#widget-context-menu', { clientX: r.left, clientY: r.top - 90 }); }, 600); };
      el.ontouchend = el.ontouchcancel = () => clearTimeout(timer);
      el.ondragstart = e => { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; el.classList.add('dragging'); };
      el.ondragend = () => el.classList.remove('dragging');
      el.ondragover = e => { e.preventDefault(); };
      el.ondrop = e => {
        e.preventDefault();
        const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
        if (!Number.isNaN(from) && from !== i) {
          const moved = this.dockOrder.splice(from, 1)[0];
          this.dockOrder.splice(i, 0, moved);
          this.renderDock();
        }
      };
      cont.appendChild(el);
    });
  },

  applyDockSettings() {
    const s = VFS.config.dockSettings || { bg: '#161f29', op: '0.8', border: '#444444' };
    document.documentElement.style.setProperty('--ww-bg', `rgba(${OS.hexToRgb(s.bg)}, ${s.op})`);
    document.documentElement.style.setProperty('--ww-border', s.border);
    const dock = OS.$('#windows-widget');
    const pos = VFS.config.dockPos || {};
    if (pos.x) { dock.style.left = pos.x; dock.style.top = pos.y; dock.style.transform = 'none'; }
    else { dock.style.left = '50%'; dock.style.top = '20px'; dock.style.transform = 'translateX(-50%)'; }
    this.syncDockSettingsUI();
  },

  syncDockSettingsUI() {
    const s = VFS.config.dockSettings || {};
    if (!OS.byId('ww-set-bg')) return;
    OS.byId('ww-set-bg').value = s.bg || '#161f29';
    OS.byId('ww-set-op').value = s.op || '0.8';
    OS.byId('lbl-ww-op').textContent = s.op || '0.8';
    OS.byId('ww-set-border').value = s.border || '#444444';
    OS.byId('ww-set-confirm').checked = s.confirm !== false;
  },

  updateDockSettings() {
    VFS.config.dockSettings = {
      bg: OS.byId('ww-set-bg').value,
      op: OS.byId('ww-set-op').value,
      border: OS.byId('ww-set-border').value,
      confirm: OS.byId('ww-set-confirm').checked,
    };
    this.applyDockSettings();
    saveProfile();
  },

  initDockDrag() {
    const dock = OS.$('#windows-widget');
    const handle = dock.querySelector('.ww-drag-handle');
    handle.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const sX = e.clientX - dock.offsetLeft, sY = e.clientY - dock.offsetTop;
      const move = ev => {
        dock.style.left = OS.clamp(ev.clientX - sX, 0, window.innerWidth - dock.offsetWidth) + 'px';
        dock.style.top = OS.clamp(ev.clientY - sY, 0, window.innerHeight - dock.offsetHeight) + 'px';
        dock.style.transform = 'none';
      };
      const up = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        VFS.config.dockPos = { x: dock.style.left, y: dock.style.top };
        saveProfile();
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
    });
  },
};
