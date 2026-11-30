'use strict';
/**
 * notify.js — уведомления WebSAOS 2.0: всплывающие тосты + Центр уведомлений
 * (открывается из меню «Пуск»; счётчик непрочитанных — на кнопке «Пуск»).
 *
 *   notify('текст', 'info' | 'success' | 'error')  — глобальная функция (используется по всей ОС)
 *   NOTIFY.history                                  — список за сессию (новые сверху)
 *   NOTIFY.toggleCenter() / hideCenter() / clear()
 */

const NOTIFY = {
  history: [],
  MAX: 50,
  _center: null,

  init() {
    this._center = document.getElementById('notif-center');
    this.renderBadge();
  },

  /** Показать тост и записать в историю */
  push(msg, type = 'info') {
    const container = document.getElementById('toast-container');
    if (container) {
      const toast = document.createElement('div');
      toast.className = `toast ${type}`;
      toast.textContent = String(msg);
      container.appendChild(toast);
      setTimeout(() => { toast.classList.add('hide'); setTimeout(() => toast.remove(), 300); }, 3200);
    }
    this.history.unshift({ msg: String(msg), type, time: new Date(), read: false });
    if (this.history.length > this.MAX) this.history.length = this.MAX;
    this.renderBadge();
    this.renderCenter();
  },

  renderBadge() {
    const badge = document.getElementById('start-badge');
    if (!badge) return;
    const unread = this.history.filter(n => !n.read).length;
    badge.textContent = String(unread);
    badge.style.display = unread ? 'inline-flex' : 'none';
  },

  toggleCenter(e) {
    if (e) e.stopPropagation();
    if (this._center.style.display === 'flex') this.hideCenter(); else this.showCenter();
  },

  showCenter() {
    this._center.style.display = 'flex';
    this._center.style.zIndex = OS.nextZ();
    this.renderCenter();
    CC.hide();
    START.close();
    // открытие центра = прочитано
    this.history.forEach(n => { n.read = true; });
    this.renderBadge();
    if (HOTKEYS && HOTKEYS.focusEnabled()) {
      HOTKEYS.focusPush({
        name: 'notify',
        container: this._center,
        sel: '.nc-item',
        onActivate: () => { this.hideCenter(); },
      });
    }
  },

  hideCenter() {
    if (this._center) this._center.style.display = 'none';
    if (HOTKEYS && HOTKEYS.focusEnabled() && HOTKEYS.focusCurrent()?.name === 'notify') HOTKEYS.focusPop();
  },

  renderCenter() {
    const list = document.getElementById('nc-list');
    if (!list) return;
    list.innerHTML = '';
    if (!this.history.length) {
      list.innerHTML = '<div class="nc-empty">Новых уведомлений нет</div>';
      return;
    }
    for (const n of this.history) {
      const row = document.createElement('div');
      row.className = `nc-item ${n.type}`;
      const hh = String(n.time.getHours()).padStart(2, '0'), mm = String(n.time.getMinutes()).padStart(2, '0');
      row.innerHTML = `<span class="nc-icon">${n.type === 'error' ? '⛔' : n.type === 'success' ? '✅' : 'ℹ️'}</span>` +
        `<span class="nc-text">${OS.esc(n.msg)}</span><span class="nc-time">${hh}:${mm}</span>`;
      list.appendChild(row);
    }
  },

  async clear() {
    if (!this.history.length) return;
    this.history = [];
    this.renderCenter();
    this.renderBadge();
  },
};

/** Глобальная функция уведомлений (совместима с 1.13) */
function notify(msg, type = 'info') {
  NOTIFY.push(msg, type);
}
