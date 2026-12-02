'use strict';
/**
 * desktop.js — рабочий стол: иконки папок и приложений, раскладка по сетке,
 * свободное перетаскивание (pointer events), перенос в папки, контекстные меню.
 */

const DESK = {
  cont: null,

  init() {
    this.cont = OS.$('#desktop-icons');
    // Меню на пустом месте стола (правый клик / долгое нажатие на тач-устройствах)
    let lpTimer = null, lpFired = false;
    const onEmpty = t => t && (t.id === 'desktop' || t.id === 'desktop-icons');
    document.addEventListener('contextmenu', e => {
      // на iOS/Android contextmenu может не приходить — тогда меню уже открыто долгим тапом
      if (lpFired) { lpFired = false; e.preventDefault(); return; }
      if (VFS.currentUser && onEmpty(e.target)) {
        e.preventDefault();
        UI.showMenu('#context-menu', e);
      }
    });
    // Долгое нажатие (≈550 мс) на пустом месте стола — для тач-устройств без contextmenu
    document.addEventListener('touchstart', e => {
      if (!VFS.currentUser || !onEmpty(e.target) || !e.touches[0]) return;
      const p = e.touches[0];
      clearTimeout(lpTimer);
      lpTimer = setTimeout(() => {
        lpFired = true;
        UI.showMenu('#context-menu', { clientX: p.clientX, clientY: p.clientY });
        if (navigator.vibrate) navigator.vibrate(15);
      }, 550);
    }, { passive: true });
    document.addEventListener('touchmove', e => { clearTimeout(lpTimer); }, { passive: true });
    document.addEventListener('touchend', () => clearTimeout(lpTimer), { passive: true });
    document.addEventListener('touchcancel', () => clearTimeout(lpTimer), { passive: true });
    // ТВ-контекст навигации по иконкам рабочего стола (базовый, всегда внизу стека)
    if (HOTKEYS && HOTKEYS.focusEnabled()) {
      HOTKEYS.focusPush({
        name: 'desktop',
        container: document.body,
        sel: '#desktop-icons .desk-icon, #burger-btn',
        onActivate: (el) => {
          if (el.id === 'burger-btn') { START.toggle(); return; }
          const id = el.dataset.id;
          if (el.classList.contains('folder')) {
            const f = VFS.folders[id];
            if (f) WM.openFolder(id, f.name);
          } else {
            WM.runApp(id, VFS.apps[id]);
          }
        },
      });
    }
  },

  clear() { if (this.cont) this.cont.innerHTML = ''; },
  refresh() { this.render(); },

  /** Размер ячейки сетки иконок по умолчанию (колонки слева направо) */
  cellSize() {
    const s = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--icon-size')) || 54;
    return { w: s + 34, h: s + 52 };
  },

  /** Отрисовать все иконки. Сохранённые позиции сохраняются, остальные раскладываются по свободным ячейкам. */
  render() {
    if (!this.cont) return;
    this.cont.innerHTML = '';
    const placed = [];
    const { w: cw, h: ch } = this.cellSize();
    const pad = 16;
    const rowsPerCol = Math.max(1, Math.floor(((this.cont.clientHeight || window.innerHeight - 120) - pad * 2) / ch));
    let slot = 0;
    const nextSlot = () => {
      const col = Math.floor(slot / rowsPerCol), row = slot % rowsPerCol;
      slot++;
      return { x: pad + col * cw, y: pad + row * ch };
    };
    const place = (el, id) => {
      const saved = (VFS.config.iconPos || {})[id];
      let pos = null;
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
        pos = { x: saved.x, y: saved.y };
      } else {
        for (let tries = 0; tries < 400; tries++) {
          const p = nextSlot();
          const clash = placed.some(r => Math.abs(r.x - p.x) < cw - 4 && Math.abs(r.y - p.y) < ch - 4);
          if (!clash) { pos = p; break; }
        }
        if (!pos) pos = { x: pad + (placed.length % 6) * cw, y: pad + Math.floor(placed.length / 6) * ch };
      }
      placed.push(pos);
      el.style.left = pos.x + 'px';
      el.style.top = pos.y + 'px';
    };

    for (const fId in VFS.folders) {
      const el = this.makeFolderIcon(fId, VFS.folders[fId]);
      place(el, fId);
      this.makeDraggable(el, fId);
      this.cont.appendChild(el);
    }
    for (const id in VFS.apps) {
      const app = VFS.apps[id];
      if (app.deskFolderId) continue;
      const el = this.makeAppIcon(id, app);
      place(el, id);
      this.makeDraggable(el, id);
      this.cont.appendChild(el);
    }
  },

  // ------------------------------------------------------------------
  //  Иконки
  // ------------------------------------------------------------------
  /** Иконка приложения (используется на столе, в окнах папок и в ФМ) */
  makeAppIcon(id, app, { inFolder = null } = {}) {
    const el = document.createElement('div');
    el.className = 'desk-icon app';
    el.dataset.id = id;
    el._inFolder = inFolder;
    const mode = app.sandbox === false ? '<span class="icon-mode" title="Доверенный режим (прямой доступ к ОС)">⚠️</span>' : '';
    el.innerHTML = `<div class="desk-icon-img">${OS.esc(app.icon || '🚀')}${mode}</div><div class="desk-icon-text">${OS.esc(app.name)}</div>`;
    el.onclick = () => {
      if (el._dragged) { el._dragged = false; return; }
      WM.runApp(id, app);
    };
    el.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); this.appMenu(e, id, app, inFolder); };
    return el;
  },

  makeFolderIcon(fId, folder) {
    const el = document.createElement('div');
    el.className = 'desk-icon folder';
    el.dataset.id = fId;
    el.innerHTML = `
      <div class="desk-icon-img">📁</div>
      <div class="desk-icon-text">${OS.esc(folder.name)}</div>
      <button class="icon-badge rename" title="Переименовать">✏️</button>
      <button class="icon-badge delete" title="Удалить">🗑</button>`;
    el.onclick = e => {
      if (e.target.closest('.icon-badge')) return;
      if (el._dragged) { el._dragged = false; return; }
      WM.openFolder(fId, folder.name);
    };
    el.querySelector('.icon-badge.rename').onclick = e => { e.stopPropagation(); this.renameFolder(fId); };
    el.querySelector('.icon-badge.delete').onclick = e => { e.stopPropagation(); this.deleteFolder(fId); };
    el.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); this.folderMenu(e, fId); };
    return el;
  },

  // ------------------------------------------------------------------
  //  Контекстные меню
  // ------------------------------------------------------------------
  appMenu(e, id, app, inFolder = null) {
    const items = [{ text: `🚀 ${app.type === 'url' ? 'Открыть ссылку' : 'Открыть'}`, onClick: () => WM.runApp(id, app) }];
    if (app.type !== 'url') items.push({ text: '✏️ Редактировать', onClick: () => APPS.openEditor(id, VFS.currentUser) });
    items.push({ text: '📦 Менеджер приложений', onClick: () => WM.openBuiltin('win-app-manager') });
    if (app.type !== 'url' || inFolder || app.deskFolderId) {
      const current = inFolder || app.deskFolderId || null;
      items.push('sep', { text: 'Переместить в:', label: true });
      for (const fId in VFS.folders) {
        if (fId === current) continue;
        items.push({ text: `📁 ${VFS.folders[fId].name}`, onClick: () => this.moveToFolder(id, fId) });
      }
      if (current) items.push({ text: '🖥 На рабочий стол', onClick: () => this.moveToFolder(id, null) });
    }
    items.push('sep', { text: '🗑 Удалить', danger: true, onClick: () => APPS.remove(id, VFS.currentUser) });
    UI.popupMenu(e, items);
  },

  folderMenu(e, fId) {
    UI.popupMenu(e, [
      { text: '📂 Открыть', onClick: () => WM.openFolder(fId, VFS.folders[fId].name) },
      { text: '✏️ Переименовать', onClick: () => this.renameFolder(fId) },
      'sep',
      { text: '🗑 Удалить папку', danger: true, onClick: () => this.deleteFolder(fId) },
    ]);
  },

  /** Переместить приложение в папку (null — на рабочий стол) */
  moveToFolder(appId, fId) {
    const app = VFS.apps[appId];
    if (!app) return;
    app.deskFolderId = fId || null;
    VFS.saveApps();
    this.render();
    WM.windows.forEach((rec, wid) => { if (rec.kind === 'folder') WM.renderFolder(wid.replace('win-folder-', '')); });
    notify(fId ? `«${app.name}» → папка «${VFS.folders[fId].name}»` : `«${app.name}» → рабочий стол`, 'success');
  },

  // ------------------------------------------------------------------
  //  Перетаскивание иконок по столу (pointer events; перенос в папку — отпусканием над папкой)
  // ------------------------------------------------------------------
  makeDraggable(el, id) {
    if (el._dragWired) return;
    el._dragWired = true;
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.icon-badge')) return;
      e.preventDefault();
      const startX = e.clientX, startY = e.clientY;
      const offX = startX - el.offsetLeft, offY = startY - el.offsetTop;
      let dragged = false, lastX = startX, lastY = startY;
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      const move = ev => {
        lastX = ev.clientX; lastY = ev.clientY;
        if (!dragged && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) return;
        dragged = true;
        el._dragged = true;
        el.classList.add('dragging');
        el.style.left = OS.clamp(ev.clientX - offX, 0, window.innerWidth - el.offsetWidth) + 'px';
        el.style.top = OS.clamp(ev.clientY - offY, 0, window.innerHeight - el.offsetHeight) + 'px';
      };
      const up = () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        if (!dragged) return;
        // Отпустили над папкой (иконкой или окном папки) — переносим приложение
        if (el.classList.contains('app')) {
          el.style.pointerEvents = 'none';
          const under = document.elementFromPoint(lastX, lastY);
          el.style.pointerEvents = '';
          const target = under && under.closest('.desk-icon.folder, .folder-window');
          if (target) {
            const fId = target.classList.contains('folder-window') ? target.id.replace('content-win-folder-', '') : target.dataset.id;
            if (fId && VFS.folders[fId] && VFS.apps[id] && VFS.apps[id].deskFolderId !== fId) {
              el._dragged = false;
              this.moveToFolder(id, fId);
              return;
            }
          }
        }
        VFS.config.iconPos = VFS.config.iconPos || {};
        VFS.config.iconPos[id] = { x: parseInt(el.style.left) || 0, y: parseInt(el.style.top) || 0 };
        saveProfile();
        setTimeout(() => { el._dragged = false; }, 0);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  },

  // ------------------------------------------------------------------
  //  Папки
  // ------------------------------------------------------------------
  async createFolder() {
    const name = await MODAL.prompt('Имя новой папки', { title: 'Новая папка', placeholder: 'Например, Игры', required: true });
    if (!name) return;
    VFS.folders[OS.uid('df')] = { name: name.trim() };
    await VFS.saveFolders();
    this.render();
    notify('Папка создана', 'success');
  },

  async createUrlShortcut() {
    const name = await MODAL.prompt('Имя ярлыка', { title: 'Ярлык URL', placeholder: 'Например, GitHub', required: true });
    if (!name) return;
    const url = await MODAL.prompt('Адрес (https://…)', { title: 'Ярлык URL', value: 'https://', required: true });
    if (!url) return;
    if (!/^(https?:\/\/|data:)/i.test(url.trim())) return notify('Нужен адрес, начинающийся с http:// или https://', 'error');
    VFS.apps[OS.uid('url')] = { name: name.trim(), icon: '🌐', type: 'url', url: url.trim(), deskFolderId: null };
    await VFS.saveApps();
    this.render();
    notify('Ярлык создан', 'success');
  },

  async renameFolder(fId) {
    const f = VFS.folders[fId];
    if (!f) return;
    const name = await MODAL.prompt('Новое имя папки', { title: 'Переименование', value: f.name, required: true });
    if (!name || name.trim() === f.name) return;
    f.name = name.trim();
    await VFS.saveFolders();
    this.render();
    const rec = WM.windows.get('win-folder-' + fId);
    if (rec) WM.setTitle('win-folder-' + fId, f.name);
  },

  async deleteFolder(fId) {
    const f = VFS.folders[fId];
    if (!f) return;
    const ok = await MODAL.confirm(`Удалить папку «${f.name}»? Приложения из неё вернутся на рабочий стол.`, { title: 'Удаление папки', okText: 'Удалить', danger: true });
    if (!ok) return;
    delete VFS.folders[fId];
    let moved = false;
    for (const id in VFS.apps) {
      if (VFS.apps[id].deskFolderId === fId) { VFS.apps[id].deskFolderId = null; moved = true; }
    }
    await VFS.saveFolders();
    if (moved) await VFS.saveApps();
    const winId = 'win-folder-' + fId;
    if (WM.windows.has(winId)) WM.close(winId, true);
    this.render();
    notify('Папка удалена', 'success');
  },
};
