'use strict';
/**
 * hotkeys.js — горячие клавиши и переключение окон (Alt+Tab / Alt+X).
 *
 *   Alt+S — Пуск        Alt+T — Терминал     Alt+E — Файлы       Alt+M — Менеджер задач
 *   Alt+D — свернуть все окна                 Esc   — закрыть меню/панель/диалог
 *   Alt+Tab (на macOS/Linux) или Alt+X (везде) — переключатель окон:
 *   удерживайте Alt, нажимайте Tab/X для перебора, отпустите Alt для выбора.
 *
 *   ТВ / пульт (OS.device === 'tv'):
 *   Стрелки без Alt — навигация фокусом по текущей панели (Пуск, окна, диалоги, ЦУ)
 *   Enter — активация focused элемента, Esc — назад / закрыть
 */

const HOTKEYS = {
  _altTab: null,
  _hiddenByShowDesktop: [],

  // ---------- ТВ-фокус ----------
  /** Стек контекстов навигации для пульта. Каждый: { name, sel, container, onActivate } */
  _focusStack: [],

  focusEnabled() { return OS && OS.device === 'tv'; },

  /** Текстовое поле: стрелки/Enter должны работать нативно (курсор, отправка команды) */
  isTextTarget(el) {
    return !!(el && el.closest && el.closest(
      'input[type="text"], input[type="search"], input[type="password"], input[type="number"],' +
      'input[type="email"], input[type="url"], input[type="tel"], input:not([type]),' +
      'textarea, [contenteditable="true"]'
    ));
  },

  /** Внедрить контекст навигации (верхний получает стрелки) */
  focusPush(ctx) {
    if (!this.focusEnabled()) return;
    this._focusStack.push(ctx);
    this.focusRender();
  },

  focusPop() {
    if (this._focusStack.length) this._focusStack.pop();
    this.focusRender();
  },

  focusClear() {
    this._focusStack = [];
    this.focusRender();
  },

  focusCurrent() { return this._focusStack[this._focusStack.length - 1]; },

  /** Построить список фокусируемых элементов для селектора внутри контейнера */
  focusItems(ctx) {
    const root = ctx.container || document.body;
    const items = Array.from(root.querySelectorAll(ctx.sel));
    return items.filter(el => el.offsetParent !== null || el.classList.contains('start-tile'));
  },

  focusRender() {
    // Убрать подсветку у всех
    document.querySelectorAll('[data-focus]').forEach(el => {
      delete el.dataset.focus;
    });
    const ctx = this.focusCurrent();
    if (!ctx) return;
    const items = this.focusItems(ctx);
    if (!items.length) return;
    const index = Math.max(0, Math.min(ctx.index || 0, items.length - 1));
    ctx.index = index;
    const el = items[index];
    if (el) {
      el.dataset.focus = '1';
      el.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'nearest' });
      // Страница ОС не должна прокручиваться: двигаем только внутренние контейнеры
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
      try { el.focus({ preventScroll: true }); } catch (_) {}
      // Если элемент не принимает DOM-фокус (например, div-плитка) — снимаем фокус с «чужого»
      // элемента, иначе на экране два кольца: наше и браузерное :focus у кнопки заголовка
      const ae = document.activeElement;
      if (ae && ae !== el && !el.contains(ae) && !(ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) {
        try { ae.blur(); } catch (_) {}
      }
    }
  },

  focusMove(dir) {
    const ctx = this.focusCurrent();
    if (!ctx) return false;
    const items = this.focusItems(ctx);
    if (!items.length) return false;
    ctx.index = (ctx.index || 0) + dir;
    if (ctx.index < 0) ctx.index = items.length - 1;
    if (ctx.index >= items.length) ctx.index = 0;
    this.focusRender();
    return true;
  },

  focusActivate() {
    const ctx = this.focusCurrent();
    if (!ctx) return false;
    const items = this.focusItems(ctx);
    const el = items[ctx.index || 0];
    if (!el) return false;
    if (typeof ctx.onActivate === 'function') return ctx.onActivate(el, ctx.index || 0);
    el.click();
    return true;
  },

  init() {
    document.addEventListener('keydown', e => this.onKeyDown(e));
    document.addEventListener('keyup', e => { if (e.key === 'Alt') this.commitAltTab(); });
    window.addEventListener('blur', () => this.commitAltTab());
  },

  onKeyDown(e) {
    // ---------- ТВ: навигация фокусом (стрелки без Alt) ----------
    if (this.focusEnabled() && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      if (this.isTextTarget(e.target)) return;
      e.preventDefault();
      const dir = (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 1;
      this.focusMove(dir);
      return;
    }

    // ---------- ТВ: Enter активирует focused ----------
    if (this.focusEnabled() && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === 'Enter') {
      if (this.isTextTarget(e.target)) return;
      e.preventDefault();
      this.focusActivate();
      return;
    }

    // ---------- Alt+Tab / Alt+X: переключатель окон ----------
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'Tab' || e.code === 'KeyX')) {
      e.preventDefault();
      if (!VFS.currentUser) return;
      const dir = e.shiftKey ? -1 : 1;
      if (!this._altTab) this.openAltTab(dir); else this.cycleAltTab(dir);
      return;
    }

    // ---------- Esc (и «Назад» на пульте ТВ) ----------
    const isBackKey = e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack' || e.keyCode === 461;
    if (isBackKey) {
      if (MODAL.isOpen) { e.preventDefault(); MODAL.cancelTop(); return; }
      if (this._altTab) { this.cancelAltTab(); return; }
      if (!VFS.currentUser) return;
      if (START.isOpen()) { START.close(); return; }
      if (CC.isVisible()) { CC.hide(); return; }
      if (OS.$('#notif-center').style.display === 'flex') { NOTIFY.hideCenter(); return; }
      UI.hideMenus();
      // ТВ: сначала выходим из окна к рабочему столу, потом уже всё остальное
      if (this.focusEnabled() && this._focusStack.length > 1 && String(this.focusCurrent().name).startsWith('window:')) {
        this.focusPop();
        return;
      }
      return;
    }

    if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat || !VFS.currentUser) return;

    // ---------- Alt+<буква> ----------
    switch (e.code) {
      case 'KeyS': e.preventDefault(); START.toggle(); break;
      case 'KeyT': e.preventDefault(); WM.openBuiltin('win-terminal'); break;
      case 'KeyE': e.preventDefault(); WM.openBuiltin('win-file-manager'); break;
      case 'KeyM': e.preventDefault(); WM.openBuiltin('win-taskman'); break;
      case 'KeyD': e.preventDefault(); this.toggleShowDesktop(); break;
      default: break;
    }
  },

  // ------------------------------------------------------------------
  //  Переключатель окон
  // ------------------------------------------------------------------
  openAltTab(dir) {
    const wins = WM.list();
    if (!wins.length) { notify('Нет открытых окон', 'info'); return; }
    const ov = document.createElement('div');
    ov.id = 'alttab';
    ov.className = 'alttab';
    ov.innerHTML = '<div class="alttab-title">Переключение окон · отпустите <b>Alt</b>, чтобы выбрать</div><div class="alttab-list"></div>';
    document.body.appendChild(ov);
    this._altTab = { el: ov, ids: wins.map(w => w.id), index: wins.length > 1 ? (dir > 0 ? 1 : wins.length - 1) : 0 };
    this.renderAltTab();
  },

  cycleAltTab(dir) {
    const a = this._altTab;
    if (!a) return;
    a.index = (a.index + dir + a.ids.length) % a.ids.length;
    this.renderAltTab();
  },

  renderAltTab() {
    const a = this._altTab;
    const list = a.el.querySelector('.alttab-list');
    list.innerHTML = '';
    a.ids.forEach((id, i) => {
      const w = WM.windows.get(id);
      if (!w) return;
      const t = document.createElement('div');
      t.className = 'alttab-tile' + (i === a.index ? ' selected' : '');
      t.innerHTML = `<div class="alttab-icon">${OS.esc(w.icon)}</div><div class="alttab-name">${OS.esc(w.title)}</div>`;
      t.onclick = () => { a.index = i; this.commitAltTab(); };
      list.appendChild(t);
    });
  },

  /** Применить выбор и закрыть переключатель */
  commitAltTab() {
    const a = this._altTab;
    if (!a) return;
    this._altTab = null;
    a.el.remove();
    const id = a.ids[a.index];
    if (id && WM.windows.has(id)) WM.restore(id);
  },

  cancelAltTab() {
    const a = this._altTab;
    this._altTab = null;
    if (a) a.el.remove();
  },

  // ------------------------------------------------------------------
  //  Показать рабочий стол
  // ------------------------------------------------------------------
  toggleShowDesktop() {
    if (this._hiddenByShowDesktop.length) {
      this._hiddenByShowDesktop.forEach(id => { if (WM.windows.has(id)) WM.restore(id); });
      this._hiddenByShowDesktop = [];
    } else {
      this._hiddenByShowDesktop = WM.minimizeAll();
      notify('Все окна свёрнуты (Alt+D — вернуть)', 'info');
    }
  },
};
