'use strict';
/**
 * taskmanager.js — Менеджер задач WebSAOS 2.0.
 * Список открытых окон с действиями (переключить, свернуть, развернуть, закрыть)
 * и сводка о системе. Обновляется раз в секунду, пока окно открыто.
 */

const TASKMAN = {
  _timer: null,

  init() {
    OS.$('#tm-rows').addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const { act, id } = b.dataset;
      if (act === 'focus') WM.restore(id);
      else if (act === 'min') WM.minimize(id);
      else if (act === 'max') WM.toggleMaximize(id);
      else if (act === 'close') WM.close(id, true);
      this.render();
    });
  },

  open() { WM.openBuiltin('win-taskman'); },

  start() {
    this.render();
    this.stop();
    this._timer = setInterval(() => this.render(), 1000);
    if (HOTKEYS && HOTKEYS.focusEnabled()) {
      HOTKEYS.focusPush({
        name: 'taskman',
        container: OS.$('#tm-rows'),
        sel: '.tm-row',
        onActivate: (el) => { const id = el.querySelector('[data-act]').dataset.id; WM.restore(id); },
      });
    }
  },

  stop() {
    clearInterval(this._timer);
    this._timer = null;
    if (HOTKEYS && HOTKEYS.focusEnabled() && HOTKEYS.focusCurrent()?.name === 'taskman') HOTKEYS.focusPop();
  },

  stop() {
    clearInterval(this._timer);
    this._timer = null;
  },

  closeAll() { WM.closeAll(true); this.render(); },
  collapseAll() { WM.minimizeAll(); this.render(); },

  render() {
    const rows = OS.$('#tm-rows');
    const info = OS.$('#tm-info');
    if (!rows || !info) return;

    const list = WM.list();
    OS.$('#tm-count').textContent = String(list.length);
    rows.innerHTML = '';
    if (!list.length) rows.innerHTML = '<div class="empty">Нет открытых окон</div>';
    const active = WM.activeId();
    for (const w of list) {
      const r = w.el.getBoundingClientRect();
      const badge = w.el.querySelector('.win-badge');
      const kind = w.kind === 'app' ? (badge ? badge.title : 'приложение') : (w.kind === 'folder' ? 'папка' : 'система');
      const row = document.createElement('div');
      row.className = 'tm-row' + (w.id === active ? ' active' : '');
      row.innerHTML = `
        <span class="tm-icon">${OS.esc(w.icon)}</span>
        <span class="tm-title" title="Переключиться на окно">
          ${OS.esc(w.title)}${w.state === 'minimized' ? ' <small class="muted">(свёрнуто)</small>' : ''}
          <br><small class="muted">${OS.esc(w.id)} · ${Math.round(r.width)}×${Math.round(r.height)} · ${OS.esc(kind)}</small>
        </span>
        <span class="tm-actions">
          <button class="btn small" data-act="focus" data-id="${OS.esc(w.id)}" title="Переключить">🔍</button>
          <button class="btn small" data-act="min" data-id="${OS.esc(w.id)}" title="Свернуть">_</button>
          <button class="btn small" data-act="max" data-id="${OS.esc(w.id)}" title="Развернуть">□</button>
          <button class="btn small danger" data-act="close" data-id="${OS.esc(w.id)}" title="Закрыть">✕</button>
        </span>`;
      row.querySelector('.tm-title').onclick = () => { WM.restore(w.id); this.render(); };
      rows.appendChild(row);
    }

    const st = VFS.stats();
    const mem = performance.memory ? performance.memory.usedJSHeapSize : null;
    const kv = [
      ['Версия ОС', 'WebSAOS ' + OS.version],
      ['Пользователь', VFS.currentUser || '—'],
      ['Аптайм сессии', OS.fmtUptime((Date.now() - OS.bootedAt) / 1000)],
      ['Окон / приложений', `${WM.windows.size} / ${Object.keys(VFS.apps).length}`],
      ['Файлов', `${st.files} (${OS.fmtBytes(st.bytes)})`],
      ['Хранилище', OS.storage.quota ? `${OS.fmtBytes(OS.storage.used)} / ${OS.fmtBytes(OS.storage.quota)}` : 'н/д'],
      ['Память JS', mem ? OS.fmtBytes(mem) : 'н/д'],
      ['Ядра CPU', navigator.hardwareConcurrency || 'н/д'],
      ['Память устройства', navigator.deviceMemory ? navigator.deviceMemory + ' ГБ' : 'н/д'],
      ['Экран', `${screen.width}×${screen.height}`],
      ['Сеть', navigator.onLine ? 'онлайн' : 'офлайн'],
    ];
    info.innerHTML = '<table class="kv">' + kv.map(([k, v]) => `<tr><td>${OS.esc(k)}</td><td>${OS.esc(String(v))}</td></tr>`).join('') + '</table>';
  },
};
