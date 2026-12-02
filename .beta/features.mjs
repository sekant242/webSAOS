import fs from 'node:fs';
import {launch, openApp} from './lib.mjs';
const out={}; const b=await launch();

// ---------- PC: hotkeys, window ops ----------
{
  const {page,logs}=await openApp(b,'pc');
  const vis=(id)=>page.evaluate(id=>{const el=document.getElementById(id);return getComputedStyle(el).display!=='none';},id);
  await page.keyboard.press('Alt+t'); await page.waitForTimeout(300);
  out.altT = await vis('win-terminal');
  await page.keyboard.press('Alt+e'); await page.waitForTimeout(300);
  out.altE = await vis('win-file-manager');
  await page.keyboard.press('Alt+m'); await page.waitForTimeout(300);
  out.altM = await vis('win-taskman');
  await page.keyboard.press('Alt+d'); await page.waitForTimeout(300);
  out.altD_minimized = await page.evaluate(()=>WM.list().filter(w=>w.state==='minimized').length);
  await page.keyboard.press('Alt+d'); await page.waitForTimeout(300);
  out.altD_restored = await page.evaluate(()=>WM.list().filter(w=>w.state==='open').length);
  await page.keyboard.down('Alt'); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
  out.altTab = await page.locator('#alttab').count()===1 && await page.locator('.alttab-tile').count()>1;
  await page.keyboard.up('Alt'); await page.waitForTimeout(300);
  out.altTabClosed = await page.locator('#alttab').count()===0;
  // maximize by dblclick on header
  await page.evaluate(()=>WM.openBuiltin('win-notepad'));
  await page.waitForTimeout(200);
  const before = await page.evaluate(()=>document.getElementById('win-notepad').className);
  await page.locator('#win-notepad .win-header').dblclick();
  await page.waitForTimeout(300);
  const after = await page.evaluate(()=>document.getElementById('win-notepad').className);
  out.dblclickMaximize = !/fullscreen/.test(before) && /fullscreen/.test(after);
  // Alt+S toggles start
  await page.keyboard.press('Alt+s'); await page.waitForTimeout(300);
  out.altS = await page.locator('#start-menu.active').count()===1;
  // search by file name
  await page.evaluate(()=>{ VFS.files['/Документы/бета-файл.txt']={type:'file',content:'x',mtime:Date.now()}; });
  await page.fill('#start-search','бета-файл'); await page.waitForTimeout(300);
  out.searchFile = (await page.locator('#start-apps .start-tile').allTextContents()).join('|');
  await page.keyboard.press('Escape');
  // notifications center from start
  await page.evaluate(()=>{ START.open(false); });
  await page.waitForTimeout(300);
  await page.locator('#start-sys .start-tile', {hasText:'Уведомления'}).click();
  await page.waitForTimeout(300);
  out.notifFromStart = await page.evaluate(()=>getComputedStyle(document.getElementById('notif-center')).display);
  await page.keyboard.press('Escape');
  // logout
  await page.evaluate(()=>OS.logout());
  await page.waitForTimeout(400);
  out.logout = await page.evaluate(()=>({login:getComputedStyle(document.getElementById('login-screen')).display, user:VFS.currentUser}));
  out.pcLogs = logs;
  await page.screenshot({path:'.beta/shots/feat-pc.png'});
}
// ---------- phone: touch drag, tap targets, keyboard not raised ----------
{
  const {page,logs}=await openApp(b,'phone');
  await page.evaluate(()=>WM.openBuiltin('win-notepad'));
  await page.waitForTimeout(300);
  const before = await page.evaluate(()=>{const r=document.getElementById('win-notepad').getBoundingClientRect();return {x:r.x,y:r.y};});
  const hdr = await page.locator('#win-notepad .win-header').boundingBox();
  // touch drag via CDP touch events
  const cdp = await page.context().newCDPSession(page);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type==='touchEnd'?[]:[{x,y}]});
  await touch('touchStart', hdr.x+60, hdr.y+20);
  await touch('touchMove', hdr.x+90, hdr.y+80);
  await touch('touchMove', hdr.x+110, hdr.y+120);
  await touch('touchEnd');
  await page.waitForTimeout(300);
  const after = await page.evaluate(()=>{const r=document.getElementById('win-notepad').getBoundingClientRect();return {x:r.x,y:r.y};});
  out.phoneDrag = {before, after, moved: Math.abs(after.y-before.y)>10 || Math.abs(after.x-before.x)>10};
  // open start by tap; keyboard must not appear (activeElement not input)
  await page.touchscreen.tap(38, 810);
  await page.waitForTimeout(500);
  out.phoneStartOpen = await page.locator('#start-menu.active').count()===1;
  out.phoneFocusAfterTap = await page.evaluate(()=>document.activeElement ? (document.activeElement.id||document.activeElement.tagName) : null);
  out.phoneLogs = logs;
  await page.screenshot({path:'.beta/shots/feat-phone.png'});
}
// ---------- PWA offline ----------
{
  const {ctx,page}=await openApp(b,'pc');
  await page.waitForTimeout(800);
  out.sw = await page.evaluate(async()=>({controlled:!!navigator.serviceWorker.controller, reg:!!(await navigator.serviceWorker.getRegistration())}));
  await ctx.setOffline(true);
  try { await page.reload({waitUntil:'load', timeout:8000}); out.offlineReload = 'ok'; } catch(e){ out.offlineReload = 'fail: '+e.message.split('\n')[0]; }
  await page.waitForTimeout(600);
  out.offlineTitle = await page.title();
  out.offlineUsers = await page.locator('.user-card').count();
  await ctx.setOffline(false);
  await ctx.close();
}
await b.close();
fs.writeFileSync('.beta/features.json', JSON.stringify(out,null,2));
console.log(JSON.stringify(out,null,2));
