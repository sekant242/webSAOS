'use strict';
/**
 * modal.js — системные диалоги WebSAOS 2.0 (вместо window.alert/confirm/prompt).
 *
 *   MODAL.open({ title, message, html, buttons, input, width }) → Promise<value>
 *   MODAL.alert(message, title)                                  → Promise<true>
 *   MODAL.confirm(message, { okText, cancelText, danger })       → Promise<boolean>
 *   MODAL.prompt(message, { value, type, placeholder, okText })  → Promise<string|null>
 *
 * Esc — отмена, Enter — основная кнопка, клик по подложке — отмена.
 */

const MODAL = {
  stack: [],

  root() {
    let r = document.getElementById('modal-root');
    if (!r) { r = document.createElement('div'); r.id = 'modal-root'; document.body.appendChild(r); }
    return r;
  },

  get isOpen() { return this.stack.length > 0; },

  /**
   * Открыть диалог.
   * @param {object} opts
   * @param {string} [opts.title]        заголовок
   * @param {string} [opts.message]      текст (экранируется)
   * @param {string} [opts.html]         произвольный HTML под текстом (не экранируется — только доверенный код!)
   * @param {Array}  [opts.buttons]      [{ text, value, primary, danger }]
   * @param {object|null} [opts.input]   { value, type, placeholder, required }
   * @param {number} [opts.width]
   */
  open(opts = {}) {
    const { title = 'WebSAOS', message = '', html = '', width = 380, input = null } = opts;
    const buttons = opts.buttons || [{ text: 'OK', value: true, primary: true }];
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      overlay.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true" style="width:min(${Number(width) || 380}px, 94vw)">
          <div class="win-header">
            <span>${OS.esc(title)}</span>
            <div class="win-controls">
              <button class="ctrl-btn ctrl-close" data-m="cancel" title="Закрыть">✕</button>
            </div>
          </div>
          <div class="modal-body">
            ${message ? `<div class="modal-msg">${OS.esc(message)}</div>` : ''}
            ${html}
            ${input ? `<input class="modal-input" type="${OS.esc(input.type || 'text')}" placeholder="${OS.esc(input.placeholder || '')}" value="${OS.esc(input.value ?? '')}" autocomplete="off">` : ''}
          </div>
          <div class="modal-footer">
            ${buttons.map((b, i) => `<button class="btn ${b.primary ? 'primary' : ''} ${b.danger ? 'danger' : ''}" data-m="${i}">${OS.esc(b.text)}</button>`).join('')}
          </div>
        </div>`;

      const cancelValue = input ? null : false;
      let settled = false;
      const done = val => {
        if (settled) return;
        settled = true;
        overlay.classList.add('closing');
        setTimeout(() => overlay.remove(), 160);
        this.stack = this.stack.filter(o => o !== overlay);
        if (HOTKEYS && HOTKEYS.focusEnabled() && HOTKEYS.focusCurrent()?.name === 'modal') HOTKEYS.focusPop();
        resolve(val);
      };
      overlay._cancel = () => done(cancelValue);
      overlay._submit = () => {
        const btn = buttons.find(b => b.primary) || buttons[buttons.length - 1];
        if (input) {
          const inp = overlay.querySelector('.modal-input');
          if (input.required && !inp.value.trim()) { inp.focus(); return; }
          done(btn.value === null || btn.value === false ? null : inp.value);
        } else done(btn.value);
      };

      overlay.addEventListener('click', e => {
        const b = e.target.closest('[data-m]');
        if (!b) { if (e.target === overlay) done(cancelValue); return; }
        if (b.dataset.m === 'cancel') { done(cancelValue); return; }
        const btn = buttons[Number(b.dataset.m)];
        if (!btn) return;
        if (input) {
          const inp = overlay.querySelector('.modal-input');
          if (btn.primary) {
            if (input.required && !inp.value.trim()) { inp.focus(); return; }
            done(inp.value);
          } else done(btn.value === undefined ? null : btn.value);
        } else done(btn.value);
      });
      overlay.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.stopPropagation(); done(cancelValue); }
        else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); overlay._submit(); }
      });

      this.root().appendChild(overlay);
      this.stack.push(overlay);
      // ТВ-контекст навигации по кнопкам диалога
      if (HOTKEYS && HOTKEYS.focusEnabled()) {
        HOTKEYS.focusPush({
          name: 'modal',
          container: overlay,
          sel: '.modal-footer .btn',
          onActivate: (el) => el.click(),
        });
      }
      setTimeout(() => {
        const inp = overlay.querySelector('.modal-input');
        const primary = overlay.querySelector('.btn.primary');
        (inp || primary || overlay.querySelector('.modal')).focus();
        if (inp && inp.select) inp.select();
      }, 20);
    });
  },

  alert(message, title = 'WebSAOS') {
    return this.open({ title, message, buttons: [{ text: 'OK', value: true, primary: true }] });
  },

  confirm(message, { title = 'Подтверждение', okText = 'Да', cancelText = 'Отмена', danger = false } = {}) {
    return this.open({
      title, message,
      buttons: [{ text: cancelText, value: false }, { text: okText, value: true, primary: true, danger }],
    });
  },

  prompt(message, { title = 'Ввод', value = '', type = 'text', placeholder = '', okText = 'OK', required = false } = {}) {
    return this.open({
      title, message, input: { value, type, placeholder, required },
      buttons: [{ text: 'Отмена', value: null }, { text: okText, value: '', primary: true }],
    });
  },

  /** Отменить верхний диалог (Esc из глобального обработчика) */
  cancelTop() {
    const top = this.stack[this.stack.length - 1];
    if (top && top._cancel) top._cancel();
  },

  /** Отменить все диалоги (например, при выходе пользователя) */
  cancelAll() { while (this.stack.length) this.cancelTop(); },
};
