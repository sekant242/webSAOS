'use strict';
/**
 * hotkeys.js — горячие клавиши и переключение окон (Alt+Tab / Alt+X).
 *
 *   Alt+S — Пуск        Alt+T — Терминал     Alt+E — Файлы       Alt+M — Менеджер задач
 *   Alt+D — свернуть все окна                 Esc   — закрыть меню/панель/диалог
 *   Alt+Tab (на macOS/Linux) или Alt+X (везде) — переключатель окон:
 *   удерживайте Alt, нажимайте Tab/X для перебора, отпустите Alt для выбора.
 */

const HOTKEYS = {
  _altTab: null,
  _hiddenByShowDesktop: [],

  init() {
    document.addEventListener('keydown', e => this.onKeyDown(e));
    document.addEventListener('keyup', e => { if (e.key === 'Alt') this.commitAltTab(); });
    window.addEventListener('blur', () => this.commitAltTab());
  },

  onKeyDown(e) {
    // ---------- Alt+Tab / Alt+X: переключатель окон ----------
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'Tab' || e.code === 'KeyX')) {
      e.preventDefault();
      if (!VFS.currentUser) return;
      const dir = e.shiftKey ? -1 : 1;
      if (!this._altTab) this.openAltTab(dir); else this.cycleAltTab(dir);
      return;
    }

    // ---------- Esc ----------
    if (e.key === 'Escape') {
      if (MODAL.isOpen) { e.preventDefault(); MODAL.cancelTop(); return; }
      if (this._altTab) { this.cancelAltTab(); return; }
      if (!VFS.currentUser) return;
      if (START.isOpen()) { START.close(); return; }
      if (CC.isVisible()) { CC.hide(); return; }
      if (OS.$('#notif-center').style.display === 'flex') { NOTIFY.hideCenter(); return; }
      UI.hideMenus();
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
