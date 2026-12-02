import fs from 'node:fs';
import {launch, openApp, DEVICES, overflow} from './lib.mjs';
const out={};
const b=await launch();
const SHOT='.beta/shots';

// ---------- PC: context menu, notifications, store app, security, PWA ----------
{
  const {ctx,page,logs}=await openApp(b,'pc');
  const S=(n)=>page.screenshot({path:`${SHOT}/pc-${n}.png`});
  // context menu
  await page.mouse.click(700,500,{button:'right'});
  await page.waitForTimeout(300);
  out.pcContextMenu = {visible: await page.locator('#context-menu').isVisible(), items: await page.locator('#context-menu .cm-item').allTextContents()};
  await S('context-menu');
  await page.keyboard.press('Escape');
  // notifications
  await page.evaluate(()=>{ NOTIFY.push('Бета-тест: уведомление 1','info'); NOTIFY.push('Ошибка для проверки','error'); NOTIFY.showCenter(); });
  await page.waitForTimeout(400);
  out.notif = {items: await page.locator('#nc-list .nc-item').count(), badge: await page.locator('#start-badge').textContent()};
  await S('notifications');
  await page.evaluate(()=>NOTIFY.hideCenter());
  // store + sandbox app
  await page.evaluate(()=>WM.openBuiltin('win-store'));
  await page.waitForTimeout(500);
  const cards = await page.locator('#store-list .store-card').count();
  out.store = {cards, buttons: await page.locator('#store-list .store-card button').allTextContents()};
  await page.locator('#store-list .store-card button').first().click();
  await page.waitForTimeout(1500);
  out.store.iframe = await page.evaluate(()=>{ const f=document.querySelector('iframe'); return f?{sandbox:f.getAttribute('sandbox'), src:(f.getAttribute('src')||'').slice(0,60), rect:(()=>{const r=f.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height)}})()}:null; });
  out.store.permissionModal = await page.locator('#modal-root .modal').count();
  await S('store-app');
  // interact inside iframe app
  const frames = page.frames().filter(f=>f!==page.mainFrame());
  out.store.frames = frames.map(f=>f.url().slice(0,50));
  if (frames[0]) {
    try {
      const btnText = await frames[0].locator('button').allTextContents();
      out.store.appButtons = btnText.slice(0,12);
      const disp = await frames[0].evaluate(()=>document.body.innerText.slice(0,120));
      out.store.appText = disp;
    } catch(e){ out.store.appError = e.message.slice(0,100); }
  }
  await page.evaluate(()=>WM.closeAll(true));
  // XSS: app name with markup
  await page.evaluate(()=>{ VFS.apps['xss1']={id:'xss1',name:'<img src=x onerror="window.__xss=1">',icon:'💥',type:'app',code:'<h1>hi</h1>',sandbox:true,perms:[]}; DESK.render(); });
  await page.waitForTimeout(400);
  out.xss = await page.evaluate(()=>({executed: !!window.__xss, imgTags: document.querySelectorAll('#desktop-icons img, .start-tile img').length}));
  // PWA
  out.pwa = await page.evaluate(async()=>{
    const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
    let manifest=null; try{ const r=await fetch('manifest.webmanifest'); manifest={status:r.status, ok:r.ok}; }catch(e){ manifest={err:e.message}; }
    let sw=null; try{ const r=await fetch('sw.js'); sw=r.status; }catch(e){ sw=e.message; }
    return {swControlled: !!navigator.serviceWorker.controller, reg: reg?{scope:reg.scope, active:!!reg.active}:null, manifest, sw};
  });
  out.pcOverflow = await overflow(page);
  out.pcLogs = logs;
  await ctx.close();
}

// ---------- multi-user + password modal ----------
{
  const ctx = await b.newContext({...DEVICES.pc});
  const page = await ctx.newPage();
  const logs=[]; page.on('pageerror',e=>logs.push(e.message)); page.on('console',m=>{if(m.type()==='error')logs.push(m.text());});
  await page.goto('http://127.0.0.1:8000/2.0/',{waitUntil:'load'}); await page.waitForTimeout(900);
  await page.evaluate(()=>OS.toggleNewUserForm());
  await page.fill('#new-u-name','Гость'); await page.fill('#new-u-pass','1234');
  await page.evaluate(()=>OS.createUser());
  await page.waitForTimeout(500);
  const names = await page.locator('.user-card .user-name').allTextContents();
  await page.locator('.user-card', {hasText:'Гость'}).click();
  await page.waitForTimeout(500);
  out.password = {modal: await page.locator('#modal-root .modal').count(), inputType: await page.locator('#modal-root input').getAttribute('type').catch(()=>null)};
  await page.screenshot({path:`${SHOT}/pc-password.png`});
  await page.locator('#modal-root input').fill('0000');
  await page.locator('#modal-root .modal-footer button').last().click();
  await page.waitForTimeout(400);
  out.password.wrongStillLocked = await page.locator('#login-screen').isVisible();
  await page.locator('.user-card', {hasText:'Гость'}).click();
  await page.waitForTimeout(400);
  await page.locator('#modal-root input').fill('1234');
  await page.locator('#modal-root .modal-footer button').last().click();
  await page.waitForTimeout(900);
  out.password.loginOk = await page.evaluate(()=>VFS.currentUser);
  out.password.logs = logs;
  await ctx.close();
}

// ---------- phone landscape ----------
{
  const ctx = await b.newContext({viewport:{width:844,height:390}, deviceScaleFactor:2, hasTouch:true, isMobile:true, userAgent:DEVICES.phone.userAgent});
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8000/2.0/',{waitUntil:'load'}); await page.waitForTimeout(800);
  await page.locator('.user-card').first().click(); await page.waitForTimeout(900);
  out.phoneLandscape = {body: await page.evaluate(()=>document.body.className), detect: await page.evaluate(()=>({d:OS.device,i:OS.input}))};
  await page.evaluate(()=>WM.openBuiltin('win-terminal')); await page.waitForTimeout(400);
  out.phoneLandscape.term = await page.evaluate(()=>{const r=document.getElementById('win-terminal').getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),vw:innerWidth,vh:innerHeight};});
  await page.screenshot({path:`${SHOT}/phone-landscape.png`});
  await ctx.close();
}

// ---------- TV 720p ----------
{
  const ctx = await b.newContext({viewport:{width:1280,height:720}, userAgent:DEVICES.tv.userAgent});
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8000/2.0/',{waitUntil:'load'}); await page.waitForTimeout(800);
  await page.locator('.user-card').first().click(); await page.waitForTimeout(900);
  out.tv720 = {detect: await page.evaluate(()=>({d:OS.device,i:OS.input})), body: await page.evaluate(()=>document.body.className)};
  await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(500);
  out.tv720.store = await page.evaluate(()=>{const r=document.getElementById('win-store').getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),vw:innerWidth,vh:innerHeight};});
  await page.screenshot({path:`${SHOT}/tv720-store.png`});
  await ctx.close();
}
await b.close();
out.pc = out.pc || {};
fs.writeFileSync('.beta/extra.json', JSON.stringify(out,null,2));
console.log(JSON.stringify(out,null,2).slice(0,6000));
