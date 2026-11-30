'use strict';
/**
 * store.js — Каталог приложений WebSAOS 2.0.
 * Встроенные демо-приложения написаны на API saos.* и работают в песочнице.
 * Код приложений хранится как String.raw-строки: внутри них нельзя использовать
 * template literals и «${» — только обычные кавычки.
 */

const STORE = {
  CATALOG: [
    {
      id: 'calc',
      name: 'Калькулятор',
      icon: '🧮',
      desc: 'Калькулятор с клавиатурой. Показывает выражение в заголовке окна (saos.window.setTitle).',
      perms: ['window'],
      code: String.raw`<!doctype html>
<html><head><meta charset="utf-8"><style>
body{font-family:system-ui,sans-serif;background:#111;color:#eee;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
.calc{background:#1e1e1e;padding:16px;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.5);width:280px}
.screen{background:#0b0b0b;color:#2ecc71;font-family:monospace;font-size:26px;padding:14px;border-radius:10px;text-align:right;min-height:60px;word-break:break-all}
.keys{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
button{padding:14px;font-size:18px;border:none;border-radius:10px;background:#2a2a2a;color:#fff;cursor:pointer}
button.op{background:#2b8cff}button.eq{background:#2ecc71;color:#111}button.cl{background:#e74c3c}
button:active{transform:scale(.95)}
</style></head><body>
<div class="calc"><div class="screen" id="s">0</div><div class="keys" id="k"></div></div>
<script>
var expr='';
var keys=['C','⌫','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','±','0','.','='];
var k=document.getElementById('k'), s=document.getElementById('s');
function calc(e){
  if(!/^[0-9+\-×÷%. ()]+$/.test(e)) return NaN;
  e=e.replace(/×/g,'*').replace(/÷/g,'/').replace(/%/g,'/100');
  try { return Function('"use strict";return ('+e+')')(); } catch(_) { return NaN; }
}
function upd(){ s.textContent=expr||'0'; saos.window.setTitle('Калькулятор'+(expr?' — '+expr:'')); }
keys.forEach(function(key){
  var b=document.createElement('button'); b.textContent=key;
  if('÷×−+%'.indexOf(key)>=0) b.className='op';
  if(key==='=') b.className='eq';
  if(key==='C'||key==='⌫') b.className='cl';
  b.onclick=function(){
    if(key==='C') expr='';
    else if(key==='⌫') expr=expr.slice(0,-1);
    else if(key==='='){ var r=calc(expr); expr=isFinite(r)?String(Math.round(r*1e10)/1e10):'Ошибка'; }
    else if(key==='±') expr=expr.charAt(0)==='-'?expr.slice(1):'-'+expr;
    else expr+=key;
    upd();
  };
  k.appendChild(b);
});
upd();
</script></body></html>`,
    },
    {
      id: 'snake',
      name: 'Змейка',
      icon: '🐍',
      desc: 'Классическая змейка на canvas. Рекорды сохраняются через saos.game, таблица — под полем.',
      perms: ['game', 'notify'],
      code: String.raw`<!doctype html>
<html><head><meta charset="utf-8"><style>
body{margin:0;background:#0b1020;color:#e6eef8;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh}
canvas{background:#121a2e;border:2px solid #2b8cff;border-radius:8px}
.hud{display:flex;gap:20px;margin-bottom:10px;font-size:14px}
.hud b{color:#2ecc71}
button{margin-top:10px;padding:8px 16px;border:none;border-radius:8px;background:#2b8cff;color:#fff;cursor:pointer}
.board{margin-top:12px;font-size:13px;color:#9fb3c8}
</style></head><body>
<div class="hud"><span>Очки: <b id="score">0</b></span><span>Рекорд: <b id="best">—</b></span></div>
<canvas id="c" width="360" height="360"></canvas>
<button id="start">▶ Старт</button>
<div class="board" id="board">Загрузка таблицы…</div>
<script>
var c=document.getElementById('c'), x=c.getContext('2d'), N=18, S=20;
var snake, dir, food, score, timer, alive;
var scoreEl=document.getElementById('score'), bestEl=document.getElementById('best'), boardEl=document.getElementById('board');
function reset(){ snake=[{x:9,y:9}]; dir={x:1,y:0}; score=0; alive=true; place(); draw(); scoreEl.textContent='0'; }
function place(){ do { food={x:Math.floor(Math.random()*N), y:Math.floor(Math.random()*N)}; } while (snake.some(function(p){ return p.x===food.x && p.y===food.y; })); }
function step(){
  if(!alive) return;
  var h={x:snake[0].x+dir.x, y:snake[0].y+dir.y};
  if(h.x<0||h.y<0||h.x>=N||h.y>=N||snake.some(function(p){ return p.x===h.x && p.y===h.y; })) return die();
  snake.unshift(h);
  if(h.x===food.x && h.y===food.y){ score+=10; scoreEl.textContent=score; place(); } else snake.pop();
  draw();
}
function draw(){
  x.fillStyle='#121a2e'; x.fillRect(0,0,c.width,c.height);
  x.fillStyle='#2ecc71'; snake.forEach(function(p){ x.fillRect(p.x*S+1,p.y*S+1,S-2,S-2); });
  x.fillStyle='#e74c3c'; x.fillRect(food.x*S+2,food.y*S+2,S-4,S-4);
}
function die(){
  alive=false; clearInterval(timer);
  saos.notify('Игра окончена: ' + score + ' очков', 'info');
  saos.game.submitScore('snake', score).then(function(rank){ if(rank===1) saos.notify('🐍 Новый рекорд!', 'success'); loadBoard(); });
}
function turn(nx,ny){ if(alive && (nx!==-dir.x || ny!==-dir.y)) dir={x:nx,y:ny}; }
document.addEventListener('keydown', function(e){
  var k=e.key;
  if(k==='ArrowUp'||k==='w'||k==='ц') turn(0,-1);
  else if(k==='ArrowDown'||k==='s'||k==='ы') turn(0,1);
  else if(k==='ArrowLeft'||k==='a'||k==='ф') turn(-1,0);
  else if(k==='ArrowRight'||k==='d'||k==='в') turn(1,0);
  else return;
  e.preventDefault();
});
document.getElementById('start').onclick=function(){ reset(); clearInterval(timer); timer=setInterval(step, 110); };
function loadBoard(){
  saos.game.leaderboard('snake').then(function(b){
    if(!b.length){ boardEl.textContent='Таблица рекордов пуста — станьте первым!'; return; }
    bestEl.textContent=b[0].score;
    boardEl.textContent='Топ: ' + b.slice(0,5).map(function(e,i){ return (i+1)+') '+e.score; }).join('  ');
  });
}
reset(); loadBoard();
</script></body></html>`,
    },
    {
      id: 'notes',
      name: 'Заметки',
      icon: '📝',
      desc: 'Список дел. Данные хранятся в личном хранилище приложения (saos.storage) и переживают перезагрузку.',
      perms: ['storage'],
      code: String.raw`<!doctype html>
<html><head><meta charset="utf-8"><style>
body{margin:0;font-family:system-ui,sans-serif;background:#fffbe6;color:#333;display:flex;flex-direction:column;height:100vh}
header{padding:10px 14px;background:#ffd43b;display:flex;gap:8px;align-items:center}
input{flex:1;padding:8px 10px;border:none;border-radius:6px;font-size:14px}
button{padding:8px 12px;border:none;border-radius:6px;background:#333;color:#fff;cursor:pointer}
ul{list-style:none;margin:0;padding:10px;flex:1;overflow:auto}
li{background:#fff7cc;border:1px solid #f1e3a0;border-radius:8px;padding:8px 10px;margin-bottom:6px;display:flex;gap:8px;align-items:center}
li.done span{text-decoration:line-through;opacity:.5}
li span{flex:1;cursor:pointer}
li b{cursor:pointer;color:#c92a2a}
.empty{color:#999;padding:20px;text-align:center}
</style></head><body>
<header><input id="t" placeholder="Новая заметка…"><button id="a">Добавить</button><button id="c" title="Удалить выполненные">🧹</button></header>
<ul id="l"></ul>
<script>
var notes=[], l=document.getElementById('l'), t=document.getElementById('t');
function save(){ return saos.storage.set('notes', notes); }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function render(){
  l.innerHTML='';
  if(!notes.length){ l.innerHTML='<div class="empty">Заметок пока нет — добавьте первую</div>'; return; }
  notes.forEach(function(n,i){
    var li=document.createElement('li'); if(n.done) li.className='done';
    li.innerHTML='<span>'+esc(n.text)+'</span><b title="Удалить">✕</b>';
    li.querySelector('span').onclick=function(){ notes[i].done=!notes[i].done; save().then(render); };
    li.querySelector('b').onclick=function(){ notes.splice(i,1); save().then(render); };
    l.appendChild(li);
  });
}
function add(){ var v=t.value.trim(); if(!v) return; notes.unshift({text:v, done:false}); t.value=''; save().then(render); }
document.getElementById('a').onclick=add;
t.addEventListener('keydown', function(e){ if(e.key==='Enter') add(); });
document.getElementById('c').onclick=function(){ notes=notes.filter(function(n){ return !n.done; }); save().then(render); };
saos.storage.get('notes').then(function(v){ notes=Array.isArray(v)?v:[]; render(); }).catch(function(){ render(); });
</script></body></html>`,
    },
    {
      id: 'apidemo',
      name: 'Демо API',
      icon: '🧪',
      desc: 'Все методы saos.* на кнопках: уведомления, диалоги, окно, хранилище, рекорды, темы, файлы, приложения.',
      perms: ['notify', 'window', 'dialog', 'system', 'storage', 'game'],
      code: String.raw`<!doctype html>
<html><head><meta charset="utf-8"><style>
body{margin:0;font-family:system-ui,sans-serif;background:#0f1720;color:#e6eef8;padding:16px}
h1{font-size:18px;margin:0 0 4px}
p{color:#9fb3c8;font-size:12px;margin:0 0 12px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}
button{padding:10px;border:none;border-radius:8px;background:#2b8cff;color:#fff;cursor:pointer;text-align:left;font-size:13px}
button:hover{filter:brightness(1.15)}
pre{background:rgba(255,255,255,.06);padding:10px;border-radius:8px;min-height:60px;max-height:40vh;overflow:auto;font-size:12px;white-space:pre-wrap}
</style></head><body>
<h1>🧪 Демо API WebSAOS 2.0</h1>
<p>Каждая кнопка вызывает метод saos.* из песочницы. Результат — ниже. saos.version = <b id="v"></b></p>
<div class="grid">
<button onclick="run(function(){return saos.system.info()})">system.info()</button>
<button onclick="run(function(){return saos.notify('Привет из приложения!','success')})">notify()</button>
<button onclick="run(function(){return saos.window.setTitle('Заголовок изменён в '+new Date().toLocaleTimeString())})">window.setTitle()</button>
<button onclick="run(function(){return saos.dialog.confirm('Вам нравится WebSAOS?')})">dialog.confirm()</button>
<button onclick="run(function(){return saos.dialog.prompt('Как вас зовут?')})">dialog.prompt()</button>
<button onclick="visits()">storage.set('visits')</button>
<button onclick="run(function(){return saos.storage.get('visits')})">storage.get('visits')</button>
<button onclick="run(function(){return saos.game.submitScore('demo',Math.floor(Math.random()*100))})">game.submitScore()</button>
<button onclick="run(function(){return saos.game.leaderboard('demo')})">game.leaderboard()</button>
<button onclick="run(function(){return saos.theme.list()})">theme.list()</button>
<button onclick="run(function(){return saos.theme.get()})">theme.get()</button>
<button onclick="run(function(){return saos.fs.list('/')})">fs.list('/') *</button>
<button onclick="run(function(){return saos.apps.list()})">apps.list() *</button>
</div>
<pre id="out">—</pre>
<p>* при первом вызове ОС запросит разрешение у пользователя.</p>
<script>
document.getElementById('v').textContent=saos.version;
var out=document.getElementById('out');
function run(fn){
  out.textContent='⏳ …';
  Promise.resolve().then(fn).then(function(r){ out.textContent=typeof r==='string'?r:JSON.stringify(r,null,2); })
    .catch(function(e){ out.textContent='⛔ '+(e && e.message ? e.message : e); });
}
function visits(){ window.__v=(window.__v||0)+1; return saos.storage.set('visits', window.__v).then(function(){ return 'Сохранено визитов: '+window.__v; }); }
saos.on('theme', function(d){ out.textContent='🎨 Событие theme: '+(d.preset||'своя'); });
</script></body></html>`,
    },
  ],

  init() {},

  open() { WM.openBuiltin('win-store'); },

  /** Найти установленное приложение из каталога */
  isInstalled(catId) {
    for (const id in VFS.apps) if (VFS.apps[id].storeId === catId) return id;
    return null;
  },

  render() {
    const list = OS.$('#store-list');
    if (!list) return;
    list.innerHTML = '';
    for (const item of this.CATALOG) {
      const installedId = this.isInstalled(item.id);
      const card = document.createElement('div');
      card.className = 'store-card' + (installedId ? ' installed' : '');
      card.innerHTML = `
        <div class="store-icon">${OS.esc(item.icon)}</div>
        <div class="store-info">
          <div class="store-name">${OS.esc(item.name)} ${installedId ? '<small class="tag ok">установлено</small>' : ''}</div>
          <div class="store-desc">${OS.esc(item.desc)}</div>
          <div class="store-perms">${item.perms.map(p => `<span class="perm" title="${OS.esc((PERMS[p] || {}).desc || '')}">${OS.esc((PERMS[p] || {}).name || p)}</span>`).join('')}</div>
        </div>
        <div class="store-actions"></div>`;
      const actions = card.querySelector('.store-actions');
      const mk = (text, cls, onClick) => { const b = document.createElement('button'); b.className = 'btn small ' + cls; b.textContent = text; b.onclick = onClick; actions.appendChild(b); };
      if (installedId) {
        mk('▶ Открыть', 'primary', () => WM.runApp(installedId));
        mk('🗑', 'danger', () => this.remove(item.id));
      } else {
        mk('📥 Установить', 'primary', () => this.install(item.id));
      }
      list.appendChild(card);
    }
  },

  install(catId) {
    const item = this.CATALOG.find(c => c.id === catId);
    if (!item) return null;
    const existing = this.isInstalled(catId);
    if (existing) { WM.runApp(existing); return existing; }
    const id = APPS.install({ name: item.name, icon: item.icon, code: item.code, desc: item.desc, perms: item.perms, sandbox: true, storeId: item.id });
    notify(`«${item.name}» установлено и добавлено на рабочий стол`, 'success');
    DESK.render();
    APPS.renderManager();
    this.render();
    return id;
  },

  async remove(catId) {
    const id = this.isInstalled(catId);
    if (!id) return;
    await APPS.remove(id, VFS.currentUser, { silent: true });
    this.render();
  },
};
