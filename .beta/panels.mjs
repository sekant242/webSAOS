import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page,logs}=await openApp(b,'pc');
await page.evaluate(()=>{ WM.openBuiltin('win-terminal'); });
await page.waitForTimeout(500);
const before = await page.evaluate(()=>({
  taskbar: !!document.querySelector('.taskbar-container'),
  taskbarBg: getComputedStyle(document.querySelector('.taskbar-container')).backgroundColor,
  dock: getComputedStyle(document.getElementById('windows-widget')).display,
  startFooter: getComputedStyle(document.getElementById('start-footer')).display
}));
await page.evaluate(()=>{ CC.show(); });
await page.waitForTimeout(500);
await page.evaluate(()=>{ ['cc-show-taskbar','cc-show-dock','cc-show-start-footer'].forEach(id=>{const c=document.getElementById(id); c.checked=false; c.dispatchEvent(new Event('change'));}); });
await page.waitForTimeout(400);
const after = await page.evaluate(()=>({
  body: document.body.className,
  ui: VFS.config.ui,
  taskbarBg: getComputedStyle(document.querySelector('.taskbar-container')).backgroundColor,
  taskbarBox: document.querySelector('.taskbar-container').getBoundingClientRect().toJSON(),
  burger: document.getElementById('burger-btn').getBoundingClientRect().toJSON(),
  dock: getComputedStyle(document.getElementById('windows-widget')).display,
  startFooter: getComputedStyle(document.getElementById('start-footer')).display,
  storage: getComputedStyle(document.getElementById('storage-widget')).display
}));
await page.evaluate(()=>CC.hide());
await page.screenshot({path:'beta/shots/pc-7-no-panels.png'});
// перезагрузка — настройки должны сохраниться
await page.reload({waitUntil:'load'}); await page.waitForTimeout(900);
await page.locator('#users-grid .user-card').first().click(); await page.waitForTimeout(1200);
const persisted = await page.evaluate(()=>({ui: VFS.config.ui, body: document.body.className,
  footer: getComputedStyle(document.getElementById('start-footer')).display,
  dock: getComputedStyle(document.getElementById('windows-widget')).display}));
console.log(JSON.stringify({before, after, persisted, logs}, null, 1));
await b.close();
