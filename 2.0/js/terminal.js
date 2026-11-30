'use strict';
/**
 * terminal.js — Терминал ОС WebSAOS 2.0.
 *
 * Оболочка с командами (help, ls, cat, mkdir, touch, rm, mv, open, apps, theme, windows, neofetch…),
 * историей (↑/↓), Tab-дополнением. Как и в 1.13, можно выполнять JavaScript
 * и менять CSS-переменные:  --accent = #ff0000
 */

const TERM = {
  history: [],
  hIndex: -1,
  /** Текущий каталог терминала (не зависит от файлового менеджера) */
  cwd: '/',

  init() {
    if (this._wired) return;
    this._wired = true;
    OS.$('#term-input').addEventListener('keydown', e => this.onKey(e));
    this.print('WebSAOS Terminal v2.0 — введите help для списка команд', 'ok');
    this.print('JS: любой код выполняется напрямую. CSS: --переменная = значение', 'muted');
  },

  // ------------------------------------------------------------------
  //  Вывод
  // ------------------------------------------------------------------
  print(text, cls = '') {
    const out = OS.$('#term-output');
    if (!out) return;
    const div = document.createElement('div');
    div.className = 'term-line ' + cls;
    if (text !== null && typeof text === 'object') text = JSON.stringify(text, null, 2);
    div.textContent = String(text ?? '');
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  },

  /** Строка приглашения с командой (текст команды — через textContent, без innerHTML) */
  echo(cmd) {
    const out = OS.$('#term-output');
    const div = document.createElement('div');
    div.className = 'term-line';
    const prompt = document.createElement('span');
    prompt.className = 'term-prompt';
    prompt.textContent = `${VFS.currentUser || 'root'}@websaos:${this.cwd}$ `;
    div.appendChild(prompt);
    const live = OS.$('#term-input').previousElementSibling;
    if (live) live.textContent = prompt.textContent;
    div.appendChild(document.createTextNode(cmd));
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  },

  clear() { OS.$('#term-output').innerHTML = ''; },

  // ------------------------------------------------------------------
  //  Ввод
  // ------------------------------------------------------------------
  onKey(e) {
    const input = e.currentTarget;
    if (e.key === 'Enter') {
      const v = input.value;
      input.value = '';
      this.exec(v);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.history.length) return;
      this.hIndex = Math.min(this.history.length - 1, this.hIndex + 1);
      input.value = this.history[this.history.length - 1 - this.hIndex] ?? '';
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.hIndex = Math.max(-1, this.hIndex - 1);
      input.value = this.hIndex < 0 ? '' : this.history[this.history.length - 1 - this.hIndex];
    } else if (e.key === 'Tab') {
      e.preventDefault();
      this.complete(input);
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      this.clear();
    }
  },

  /** Tab-дополнение команд и аргументов (файлы, приложения, темы) */
  complete(input) {
    const v = input.value;
    const sp = v.indexOf(' ');
    if (sp < 0) {
      const matches = Object.keys(this.COMMANDS).filter(c => c.startsWith(v.toLowerCase()));
      if (matches.length === 1) input.value = matches[0] + ' ';
      else if (matches.length > 1) this.print(matches.join('  '), 'muted');
      return;
    }
    const cmd = v.slice(0, sp).toLowerCase();
    const arg = v.slice(sp + 1);
    let pool = [];
    if (['cat', 'rm', 'mv', 'touch'].includes(cmd)) pool = VFS.list(this.cwd).map(i => i.name);
    else if (cmd === 'open') pool = Object.values(VFS.apps).map(a => a.name);
    else if (cmd === 'theme') pool = ['list', ...Object.keys(Themes)];
    else if (cmd === 'close') pool = ['all', ...Array.from(WM.windows.keys())];
    const matches = pool.filter(p => p.toLowerCase().startsWith(arg.toLowerCase()));
    if (matches.length === 1) input.value = v.slice(0, sp + 1) + (matches[0].includes(' ') ? `"${matches[0]}"` : matches[0]);
    else if (matches.length > 1) this.print(matches.join('  '), 'muted');
  },

  // ------------------------------------------------------------------
  //  Выполнение
  // ------------------------------------------------------------------
  async exec(raw) {
    const cmd = String(raw || '').trim();
    this.echo(cmd);
    if (!cmd) return;
    this.history.push(cmd);
    if (this.history.length > 200) this.history.shift();
    this.hIndex = -1;

    // CSS-переменная: --name = value
    const css = cmd.match(/^(--[a-zA-Z0-9_-]+)\s*=\s*(.+)$/);
    if (css) {
      OS.setVar(css[1], css[2].trim());
      return this.print(`[OK] ${css[1]} = ${css[2].trim()}`, 'ok');
    }

    const sp = cmd.search(/\s/);
    const name = (sp < 0 ? cmd : cmd.slice(0, sp)).toLowerCase();
    const args = sp < 0 ? '' : cmd.slice(sp + 1).trim();
    const c = this.COMMANDS[name];
    if (c) {
      try {
        const r = await c.run.call(this, args);
        if (r !== undefined && r !== false) this.print(typeof r === 'string' ? r : JSON.stringify(r, null, 2), c.cls || '');
      } catch (e) {
        this.print('Ошибка: ' + e.message, 'err');
      }
      return;
    }

    // Иначе — JavaScript (как в 1.13). Префикс js необязателен.
    const code = /^(js|javascript)\s+/.test(cmd) ? cmd.replace(/^(js|javascript)\s+/, '') : cmd;
    try {
      const res = eval(code); // eslint-disable-line no-eval
      if (res && typeof res.then === 'function') {
        res.then(v => this.print(v === undefined ? '[OK]' : String(v), 'ok'), e => this.print('Ошибка: ' + e.message, 'err'));
      } else {
        this.print(res === undefined ? '[OK]' : (typeof res === 'string' ? res : JSON.stringify(res)), 'ok');
      }
    } catch (e) {
      this.print('Ошибка: ' + e.message, 'err');
    }
  },

  /** Путь относительно текущего каталога терминала (или абсолютный) */
  resolve(p, asDir = false) {
    const str = String(p || '').trim();
    return VFS.normalize(str.startsWith('/') ? str : this.cwd + str, asDir);
  },

  /** Разбить аргументы с поддержкой кавычек */
  splitArgs(s) {
    const out = [];
    const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let m;
    while ((m = re.exec(s))) out.push(m[1] ?? m[2] ?? m[3]);
    return out;
  },

  // ------------------------------------------------------------------
  //  Команды
  // ------------------------------------------------------------------
  COMMANDS: {
    help: {
      desc: 'список команд',
      run() {
        const lines = ['Доступные команды:'];
        for (const name of Object.keys(this.COMMANDS).sort()) lines.push(`  ${name.padEnd(10)} — ${this.COMMANDS[name].desc}`);
        lines.push('', 'Любой другой ввод выполняется как JavaScript. CSS-переменные: --accent = #f00');
        return lines.join('\n');
      },
    },
    clear: { desc: 'очистить экран', run() { this.clear(); } },
    ls: {
      desc: 'содержимое каталога [путь]',
      run(args) {
        const path = args ? this.resolve(args, true) : this.cwd;
        if (!VFS.isDir(path)) throw new Error('не каталог: ' + path);
        const items = VFS.list(path);
        if (!items.length) return '(пусто)';
        return items.map(i => (i.type === 'dir' ? '📁 ' : '   ') + i.name + (i.type === 'file' ? `  (${i.size} Б)` : '')).join('\n');
      },
    },
    cat: {
      desc: 'показать содержимое файла',
      run(args) {
        if (!args) throw new Error('укажите имя файла');
        const c = VFS.read(this.resolve(args));
        if (c === null) throw new Error('файл не найден: ' + args);
        return c;
      },
    },
    mkdir: {
      desc: 'создать папку',
      async run(args) {
        if (!args) throw new Error('укажите имя папки');
        const p = VFS.mkdir(this.cwd + args.replace(/[/\\]/g, ''));
        await VFS.saveFiles(); FM.refreshIfOpen();
        return '[OK] создано: ' + p;
      },
    },
    touch: {
      desc: 'создать пустой файл',
      async run(args) {
        if (!args) throw new Error('укажите имя файла');
        const p = this.cwd + args.replace(/[/\\]/g, '');
        if (VFS.exists(p)) throw new Error('уже существует');
        VFS.write(p, ''); await VFS.saveFiles(); FM.refreshIfOpen();
        return '[OK] создано: ' + p;
      },
    },
    rm: {
      desc: 'удалить файл или папку',
      async run(args) {
        if (!args) throw new Error('укажите имя');
        const n = VFS.remove(this.resolve(args));
        await VFS.saveFiles(); FM.refreshIfOpen();
        return `[OK] удалено записей: ${n}`;
      },
    },
    mv: {
      desc: 'переместить: mv <что> <куда-папка>',
      async run(args) {
        const [src, dst] = this.splitArgs(args);
        if (!src || !dst) throw new Error('нужно два аргумента');
        const r = VFS.move(this.resolve(src), this.resolve(dst, true));
        if (!r.ok) throw new Error(r.error);
        await VFS.saveFiles(); FM.refreshIfOpen();
        return '[OK] → ' + r.path;
      },
    },
    echo: { desc: 'вывести текст', run(args) { return args; } },
    cd: {
      desc: 'сменить текущий каталог: cd папка | cd /путь | cd ..',
      run(args) {
        const p = this.resolve(args || '/', true);
        if (!VFS.isDir(p)) throw new Error('нет такого каталога: ' + p);
        this.cwd = p;
        return p;
      },
    },
    pwd: { desc: 'текущий каталог', run() { return this.cwd; } },
    open: {
      desc: 'запустить приложение по имени или id',
      run(args) {
        if (!args) throw new Error('укажите имя приложения (см. apps)');
        const id = Object.keys(VFS.apps).find(k => k === args || VFS.apps[k].name.toLowerCase() === args.toLowerCase());
        if (!id) throw new Error('приложение не найдено');
        WM.runApp(id);
        return '[OK] запущено: ' + VFS.apps[id].name;
      },
    },
    apps: {
      desc: 'список приложений',
      run() {
        const ids = Object.keys(VFS.apps);
        if (!ids.length) return 'приложений нет';
        return ids.map(id => { const a = VFS.apps[id]; return `${a.icon} ${a.name}  [${id}] ${a.sandbox === false ? '⚠️ trusted' : '🔒 sandbox'}`; }).join('\n');
      },
    },
    windows: {
      desc: 'открытые окна',
      run() { const l = WM.list(); return l.length ? l.map(w => `${w.icon} ${w.title}  [${w.id}] ${w.state}`).join('\n') : 'окон нет'; },
    },
    close: {
      desc: 'закрыть окно: close <id|all>',
      run(args) {
        if (!args) throw new Error('укажите id окна или all');
        if (args === 'all') { WM.closeAll(true); return '[OK] все окна закрыты'; }
        if (!WM.windows.has(args)) throw new Error('окно не найдено');
        WM.close(args, true);
        return '[OK]';
      },
    },
    theme: {
      desc: 'список тем или применение: theme winxp',
      run(args) {
        if (!args || args === 'list') return Object.entries(Themes).map(([id, t]) => `${id.padEnd(10)} ${t.name}`).join('\n');
        if (!Themes[args]) throw new Error('тема не найдена');
        CC.applyThemePreset(args);
        return '[OK] тема применена';
      },
    },
    notify: { desc: 'показать уведомление', run(args) { notify(args || 'Привет из терминала'); return '[OK]'; } },
    whoami: { desc: 'текущий пользователь', run() { return VFS.currentUser; } },
    users: { desc: 'список профилей', run() { return Object.keys(VFS.users).join(', '); } },
    date: { desc: 'текущая дата и время', run() { return new Date().toLocaleString('ru-RU'); } },
    uptime: { desc: 'время работы сессии', run() { return OS.fmtUptime((Date.now() - OS.bootedAt) / 1000); } },
    storage: { desc: 'занято хранилища', run() { return `${OS.fmtBytes(OS.storage.used)} из ${OS.fmtBytes(OS.storage.quota)}`; } },
    history: { desc: 'история команд', run() { return this.history.map((h, i) => `${String(i + 1).padStart(3)}  ${h}`).join('\n'); } },
    api: { desc: 'краткая справка по API приложений', run() { return VFS.apiHelpText(); } },
    reboot: { desc: 'перезагрузить ОС', run() { OS.reboot(); } },
    exit: { desc: 'выйти из профиля', run() { OS.logout(); } },
    neofetch: {
      desc: 'сводка о системе',
      run() {
        const st = VFS.stats();
        const t = VFS.config.theme || {};
        const info = [
          `${VFS.currentUser}@websaos`,
          '─────────────────',
          `OS:       WebSAOS ${OS.version}`,
          `Тема:     ${t.preset ? Themes[t.preset].name : 'индивидуальная'}`,
          `Аптайм:   ${OS.fmtUptime((Date.now() - OS.bootedAt) / 1000)}`,
          `Окон:     ${WM.windows.size}`,
          `Прилож.:  ${Object.keys(VFS.apps).length}`,
          `Файлов:   ${st.files} (${OS.fmtBytes(st.bytes)})`,
          `Хранил.:  ${OS.fmtBytes(OS.storage.used)} / ${OS.fmtBytes(OS.storage.quota)}`,
          `Ядра CPU: ${navigator.hardwareConcurrency || '?'}`,
          `Browser:  ${navigator.userAgent.split(') ')[0].split(' (').pop() || 'web'}`,
        ];
        const logo = [
          '   __      __      ___      __    ___   ',
          '  /\\ \\  __/\\ \\  __/\\_ \\    /\\ \\  /\\_ \\  ',
          '  \\ \\ \\/\\ \\ \\ \\/\\ \\ \\ \\  /\\ \\ \\  \\ \\ \\  ',
          '   \\ \\ \\ \\ \\ \\ \\ \\ \\ \\ \\ \\ \\ \\ \\_\\ \\ \\ \\ \\ \\ \\',
          '    \\ \\_\\ \\ \\_\\ \\ \\_\\ \\_\\ \\_\\ \\_____\\ \\_\\ \\_\\',
          '     \\/_/  \\/_/  \\/_/\\/_/\\/_____/  \\/_/\\/_/',
          '',
          '        WebSAOS 2.0',
        ];
        const lines = [];
        for (let i = 0; i < Math.max(logo.length, info.length); i++) {
          lines.push((logo[i] || ' '.repeat(41)) + '   ' + (info[i] || ''));
        }
        return lines.join('\n');
      },
    },
  },
};
