import fs from 'node:fs';
import path from 'node:path';
import {launch, openApp, DEVICES, overflow} from './lib.mjs';

const SHOTS = '.beta/shots';
fs.mkdirSync(SHOTS, {recursive:true});
const results = {startedAt:new Date().toISOString(), devices:{}};
const b = await launch();

const WIN = ['win-terminal','win-file-manager','win-notepad','win-taskman','win-store','win-settings','win-app-manager'];
const WIN_TITLE = { 'win-terminal':'Терминал','win-file-manager':'Файлы','win-notepad':'Блокнот','win-taskman':'Задачи','win-store':'Каталог','win-settings':'Настройки','win-app-manager':'Приложения' };

for (const dev of ['pc','phone','tv']) {
  const r = {device:dev, checks:{}, issues:[], shots:[]};
  const {ctx,page,logs} = await openApp(b, dev);
  await page.evaluate(()=>{
    window.__log=[];
    const om=WM.minimize.bind(WM), oc=WM.close.bind(WM);
    WM.minimize=(id)=>{window.__log.push(['min',id,new Error().stack.split('\n').slice(1,6).join(' | ')]); return om(id);};
    WM.close=(id,f)=>{window.__log.push(['close',id,new Error().stack.split('\n').slice(1,6).join(' | ')]); return oc(id,f);};
  });
  const shot = async (name) => { const f = `${SHOTS}/${dev}-${name}.png`; await page.screenshot({path:f}); r.shots.push(f); };
  const check = (id, ok, info='') => { r.checks[id] = {ok, info}; if(!ok) r.issues.push({id, info}); };

  // ---------- boot / login ----------
  r.detect = await page.evaluate(()=>({device:OS.device, input:OS.input, body:document.body.className, coarse:matchMedia('(pointer: coarse)').matches, hover:matchMedia('(hover: hover)').matches, vw:innerWidth}));
  check('detect-device', r.detect.device===dev, JSON.stringify(r.detect));
  const loginShot = await page.evaluate(()=>{ const el=document.querySelector('.login-box'); const r=el.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height, vw:innerWidth, vh:innerHeight}; });
  check('login-box-in-viewport', loginShot.x>=0 && loginShot.y>=0 && loginShot.right!==0 && loginShot.x+loginShot.w<=loginShot.vw+1 && loginShot.y+loginShot.h<=loginShot.vh+1, JSON.stringify(loginShot));
  check('logged-in', (await page.evaluate(()=>VFS.currentUser))==='Admin');
  await shot('desktop');

  const icons = await page.locator('#desktop-icons .desk-icon').count();
  r.desktopIcons = icons; // у нового профиля приложений нет — рабочий стол пустой by design
  r.overflowDesktop = await overflow(page);
  check('desktop-no-overflow', r.overflowDesktop.count===0 && r.overflowDesktop.docW<=r.overflowDesktop.vw, JSON.stringify(r.overflowDesktop).slice(0,500));

  // ---------- start menu ----------
  await page.click('#burger-btn');
  await page.waitForTimeout(400);
  const menuOpen = await page.locator('#start-menu.active').count();
  check('start-menu-opens', menuOpen===1, 'start-menu nodes='+(await page.locator('#start-menu').count()));
  r.startMenu = await page.evaluate(()=>{ const m=document.getElementById('start-menu'); const r=m.getBoundingClientRect(); return {tiles:document.querySelectorAll('#start-sys .start-tile').length, rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}, vw:innerWidth, vh:innerHeight, body:document.body.className}; });
  check('start-menu-tiles', r.startMenu.tiles>=9, 'tiles='+r.startMenu.tiles);
  check('start-menu-fits', r.startMenu.rect.x>=0 && r.startMenu.rect.y>=0 && r.startMenu.rect.x+r.startMenu.rect.w<=r.startMenu.vw+1 && r.startMenu.rect.y+r.startMenu.rect.h<=r.startMenu.vh+1, JSON.stringify(r.startMenu));
  // поиск в Пуске
  await page.fill('#start-search','терм');
  await page.waitForTimeout(250);
  const searchTiles = await page.locator('#start-sys .start-tile, #start-apps .start-tile').count();
  check('start-search', searchTiles>=1, 'results='+searchTiles);
  await page.fill('#start-search','');
  await page.waitForTimeout(150);
  await shot('start-menu');
  await page.keyboard.press('Escape');

  // ---------- open each window ----------
  r.windows = {};
  for (const id of WIN) {
    await page.evaluate((id)=>WM.openBuiltin(id), id);
    await page.waitForTimeout(350);
    const info = await page.evaluate((id)=>{
      const el=document.getElementById(id); if(!el) return {exists:false};
      const r=el.getBoundingClientRect();
      return {exists:true, visible:getComputedStyle(el).display!=='none', rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}, vw:innerWidth, vh:innerHeight,
        header: !!el.querySelector('.win-header'), closeBtn: !!el.querySelector('[data-win-act="close"]')};
    }, id);
    const fits = info.exists && info.rect.x>=-1 && info.rect.y>=-1 && info.rect.x+info.rect.w<=info.vw+1 && info.rect.y+info.rect.h<=info.vh+1;
    r.windows[id] = info;
    check('window-'+id, info.exists && info.visible && fits, JSON.stringify(info));
    await shot(id.replace('win-',''));
  }
  r.overflowWithWindows = await overflow(page);
  check('windows-no-overflow', r.overflowWithWindows.count===0, JSON.stringify(r.overflowWithWindows).slice(0,800));

  // ---------- terminal ----------
  await page.evaluate(()=>{ WM.openBuiltin('win-terminal'); });
  await page.waitForTimeout(250);
  console.log(dev, 'term state', JSON.stringify(await page.evaluate(()=>{const t=document.getElementById('win-terminal'); const i=document.getElementById('term-input'); const r=i.getBoundingClientRect(); return {d:getComputedStyle(t).display, vis:i.offsetParent!==null, r:[r.x,r.y,r.width,r.height], scroll:window.scrollY, active:document.activeElement.id, focusCtx:(window.HOTKEYS&&HOTKEYS.focusCurrent())?HOTKEYS.focusCurrent().name:null};})));
  await page.evaluate(()=>{ const i=document.getElementById('term-input'); i.focus(); });
  for (const cmd of ['help','neofetch','ls','echo beta-test-ok']) {
    try { await page.fill('#term-input', cmd, {timeout:4000}); }
    catch (err) {
      console.log(dev, 'FILL FAIL state', JSON.stringify(await page.evaluate(()=>{const i=document.getElementById('term-input'); const r=i.getBoundingClientRect(); const cs=getComputedStyle(i); return {rect:[r.x,r.y,r.width,r.height], vis:cs.visibility, disp:cs.display, op:cs.opacity, active:document.activeElement&&document.activeElement.id, win:getComputedStyle(document.getElementById('win-terminal')).display, covered:(()=>{const e=document.elementFromPoint(r.x+3,r.y+3); return e?e.id||e.className:null})(), log:(window.__log||[]).slice(-4)};})));
      await shot('fill-fail');
      throw err;
    }
    await page.press('#term-input','Enter');
    await page.waitForTimeout(150);
  }
  const termText = await page.locator('#term-output').innerText();
  check('terminal-works', /beta-test-ok/.test(termText) && termText.length>100, 'len='+termText.length);
  check('term-no-xss-subst', !/undefined|NaN/.test(termText), termText.slice(-300));
  await shot('terminal');

  // ---------- notepad ----------
  await page.evaluate(()=>WM.openBuiltin('win-notepad'));
  await page.waitForTimeout(250);
  await page.fill('#np-text','Бета-тест 2.0: текст с <тегами> & кавычками "x"');
  await page.fill('#np-filename','beta-notes');
  await page.evaluate(()=>NOTEPAD.save());
  await page.waitForTimeout(400);
  const npSaved = await page.evaluate(()=>Object.keys(VFS.files).filter(p=>/beta-notes/.test(p)));
  check('notepad-save', npSaved.length>0, JSON.stringify(npSaved));
  await shot('notepad');

  // ---------- file manager ----------
  await page.evaluate(()=>{ WM.openBuiltin('win-file-manager'); FM.switchTab('docs'); });
  await page.waitForTimeout(300);
  await shot('files');
  const fmCount = await page.locator('#fm-grid .fm-item').count();
  check('files-lists-saved-note', fmCount>0, 'items='+fmCount);

  // ---------- store + sandbox app ----------
  await page.evaluate(()=>WM.openBuiltin('win-store'));
  await page.waitForTimeout(600);
  const cards = await page.locator('#store-list .store-card').count();
  check('store-cards', cards>0, 'cards='+cards);
  await shot('store');
  r.storeLaunchers = await page.locator('#store-list .store-card button').count();

  // ---------- control center ----------
  await page.evaluate(()=>CC.show());
  await page.waitForTimeout(400);
  const cc = await page.evaluate(()=>{ const el=document.getElementById('control-center'); const r=el.getBoundingClientRect(); return {visible:getComputedStyle(el).display!=='none', rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}, scrollH:el.scrollHeight, clientH:el.clientHeight, vw:innerWidth, vh:innerHeight, device:document.getElementById('cc-device').value}; });
  check('control-center-fits', cc.visible && cc.rect.x>=0 && cc.rect.y>=0 && cc.rect.x+cc.rect.w<=cc.vw+1 && cc.rect.y+cc.rect.h<=cc.vh+1, JSON.stringify(cc));
  check('cc-device-value', cc.device===dev, cc.device);
  await shot('control-center');
  await page.evaluate(()=>CC.hide());

  // ---------- themes ----------
  r.themes = [];
  for (const t of ['win95','winxp','win11','msdos','ubuntu']) {
    await page.evaluate((t)=>{ CC.applyThemePreset(t); }, t);
    await page.waitForTimeout(120);
    r.themes.push(await page.evaluate(()=>({cls:document.body.className.split(' ').filter(c=>c.startsWith('theme-')), bg:getComputedStyle(document.body).backgroundColor, color:getComputedStyle(document.body).color})));
    await shot('theme-'+t);
  }
  await page.evaluate(()=>CC.applyThemePreset(''));
  await page.waitForTimeout(150);

  // ---------- persistence ----------
  await page.reload({waitUntil:'load'});
  await page.waitForTimeout(800);
  await page.locator('#users-grid .user-card').first().click();
  await page.waitForTimeout(900);
  const persisted = await page.evaluate(()=>({user:VFS.currentUser, files:Object.keys(VFS.files).filter(p=>/beta-notes/.test(p)), theme:document.body.className}));
  check('persistence-files', persisted.files.length>0, JSON.stringify(persisted));
  await shot('after-reload');

  // ---------- phone tap targets ----------
  if (dev==='phone') {
    await page.evaluate(()=>{ WM.openBuiltin('win-terminal'); });
    await page.waitForTimeout(300);
    await shot('phone-terminal');
    await page.evaluate(()=>START.open(false));
    await page.waitForTimeout(300);
    r.tapTargets = await page.evaluate(()=>{
      const els=[...document.querySelectorAll('button, .btn, .ctrl-btn, .desk-icon, .burger, .start-tile, .fm-tab, select, input[type=checkbox]')].filter(el=>el.offsetParent!==null);
      const small=els.map(el=>{const r=el.getBoundingClientRect(); return {sel:el.id?'#'+el.id:(el.className||el.tagName), w:Math.round(r.width), h:Math.round(r.height), html:el.outerHTML.slice(0,60)};}).filter(x=>x.w<44||x.h<44);
      return {total:els.length, small: small.slice(0,20), smallCount: small.length};
    });
    await shot('phone-start');
    check('phone-tap-targets-44', r.tapTargets.smallCount===0, `${r.tapTargets.smallCount} из ${r.tapTargets.total} < 44px: ` + JSON.stringify(r.tapTargets.small.slice(0,6)));
    await page.evaluate(()=>START.close());
    r.phoneStartHint = await page.evaluate(()=>{ START.open(); return null; });
    await page.waitForTimeout(300);
    r.phoneStartHint = await page.evaluate(()=>{ const b=document.querySelector('.start-body'); return {cls:b.classList.contains('scrollable'), over:b.scrollHeight>b.clientHeight}; });
    check('phone-start-scroll-hint', r.phoneStartHint.cls === r.phoneStartHint.over, JSON.stringify(r.phoneStartHint));
    await page.evaluate(()=>START.close());

    // Карточка Каталога: кнопки во всю ширину и не меньше 44 px
    await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(1100);
    const card = await page.evaluate(()=>{ const w=document.getElementById('win-store'); const c=w.querySelector('.store-card'); const b=c.querySelector('button'); const l=w.querySelector('.store-list')||w.querySelector('.win-content'); const cr=c.getBoundingClientRect(); const br=b.getBoundingClientRect(); return {cardW:Math.round(cr.width), cardBottom:Math.round(cr.bottom), listBottom:Math.round(l.getBoundingClientRect().bottom), btnW:Math.round(br.width), btnH:Math.round(br.height), vw:innerWidth}; });
    check('phone-store-card-fits', card.btnH>=44 && card.cardBottom<=card.listBottom+1 && card.btnW>card.cardW*0.8, JSON.stringify(card));
    await page.evaluate(()=>WM.closeAll(true));

    // Свайп от левого края = «назад» закрывает активное окно
    await page.evaluate(()=>WM.openBuiltin('win-terminal')); await page.waitForTimeout(400);
    const swipeBefore = await page.evaluate(()=>WM.list().length);
    await page.evaluate(()=>{
      const t=(x,y)=>new Touch({identifier:1,target:document.body,clientX:x,clientY:y});
      document.body.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t(5,420)],targetTouches:[t(5,420)]}));
      document.body.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[t(140,424)],targetTouches:[t(140,424)]}));
      document.body.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[t(140,424)]}));
    });
    await page.waitForTimeout(400);
    const swipeAfter = await page.evaluate(()=>WM.list().length);
    check('phone-swipe-back', swipeBefore===1 && swipeAfter===0, JSON.stringify({swipeBefore, swipeAfter}));
  }

  // ---------- tv focus / remote control ----------
  if (dev==='tv') {
    r.overscan = await page.evaluate(()=>{ const di=document.querySelector('.desktop-icons'); const tb=document.querySelector('.taskbar-container'); const a=di.getBoundingClientRect(); const t=tb.getBoundingClientRect(); return {icons:{x:Math.round(a.x),y:Math.round(a.y)}, taskbar:{x:Math.round(t.x),y:Math.round(t.y),w:Math.round(t.width),h:Math.round(t.height)}, vw:innerWidth, vh:innerHeight, scroll:[scrollX,scrollY]}; });
    check('tv-overscan-margins', r.overscan.taskbar.x>=20 && r.overscan.taskbar.y>=20 && r.overscan.vh-(r.overscan.taskbar.y+r.overscan.taskbar.h)>=20 && r.overscan.scroll[0]===0 && r.overscan.scroll[1]===0, JSON.stringify(r.overscan));

    // Пульт: стрелка выделяет кнопку «Пуск», Enter открывает меню
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(250);
    const focus1 = await page.evaluate(()=>{ const el=document.querySelector('[data-focus]'); return el?{id:el.id, cls:String(el.className), rect:(()=>{const r=el.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}})()}:null; });
    check('tv-focus-ring', !!focus1, JSON.stringify(focus1));
    r.tvFocusStyle = await page.evaluate(()=>{ const el=document.querySelector('[data-focus]'); if(!el) return null; const cs=getComputedStyle(el); return {outline:cs.outlineWidth+' '+cs.outlineStyle+' '+cs.outlineColor, shadow:cs.boxShadow.slice(0,60)}; });
    check('tv-focus-visible-style', !!r.tvFocusStyle && r.tvFocusStyle.outline.split(' ')[0] !== '0px', JSON.stringify(r.tvFocusStyle));
    await shot('tv-focus');

    await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    check('tv-enter-opens-start', (await page.locator('#start-menu.active').count())===1, 'menu='+(await page.locator('#start-menu.active').count()));
    await shot('tv-start');
    // Стрелки должны листать плитки меню (а не залипать в поле поиска)
    const navBefore = await page.evaluate(()=>document.querySelector('[data-focus]')?.textContent?.trim());
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250);
    const navAfter = await page.evaluate(()=>document.querySelector('[data-focus]')?.textContent?.trim());
    check('tv-arrows-navigate-start', !!navBefore && !!navAfter && navBefore !== navAfter, JSON.stringify({navBefore, navAfter}));
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(200);
    // первая плитка Пуска — открыть Enter
    await page.keyboard.press('Enter'); await page.waitForTimeout(700);
    const opened = await page.evaluate(()=>WM.list().length);
    check('tv-enter-opens-window', opened>0, 'windows='+opened);
    r.tvWindows = await page.evaluate(()=>WM.list().map(w=>w.id));
    await shot('tv-window');

    // Внутри окна стрелки должны ходить по элементам окна
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250);
    const focusInWin = await page.evaluate(()=>{ const el=document.querySelector('[data-focus]'); const w=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.window'); return {tag:el?el.tagName:null, text:el?(el.innerText||'').slice(0,30):null, inWindow: !!(el&&el.closest('.window')), scroll:[scrollX,scrollY]}; });
    check('tv-focus-inside-window', focusInWin.inWindow && focusInWin.scroll[0]===0 && focusInWin.scroll[1]===0, JSON.stringify(focusInWin));
    await shot('tv-window-focus');
    // Esc — назад к рабочему столу, окно остаётся открытым
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    r.tvAfterEsc = await page.evaluate(()=>({focus:document.querySelector('[data-focus]')?document.querySelector('[data-focus]').id||document.querySelector('[data-focus]').className:null, windows:WM.list().length, scroll:[scrollX,scrollY]}));
    check('tv-esc-back', r.tvAfterEsc.windows>0, JSON.stringify(r.tvAfterEsc));
  }

  // ---------- errors / requests ----------
  r.consoleErrors = logs;
  check('no-console-errors', logs.length===0, logs.join(' | ').slice(0,600));

  results.devices[dev]=r;
  await ctx.close();
}
await b.close();
fs.writeFileSync('.beta/results.json', JSON.stringify(results,null,2));
for (const [dev,r] of Object.entries(results.devices)) {
  const failed = Object.entries(r.checks).filter(([,c])=>!c.ok);
  console.log(`\n=== ${dev.toUpperCase()} === checks:${Object.keys(r.checks).length} failed:${failed.length}`);
  for (const [id,c] of failed) console.log(' ✗', id, String(c.info).slice(0,220));
}
