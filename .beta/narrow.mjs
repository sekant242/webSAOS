import { chromium } from 'playwright-core';
import { BASE } from './lib.mjs';
const b = await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'],headless:true});
// Десктопный UA, но узкий экран (как в превью на телефоне) + сохранённые огромные размеры окон
const ctx = await b.newContext({viewport:{width:390,height:700}, userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', locale:'ru-RU'});
const page = await ctx.newPage();
await page.goto(BASE,{waitUntil:'load'}); await page.waitForTimeout(900);
await page.locator('#users-grid .user-card').first().click(); await page.waitForTimeout(1100);
await page.evaluate(()=>{ // имитируем окна, сохранённые на большом мониторе
  VFS.config.winSizes = {'win-store':{w:'1200px',h:'900px'}, 'win-app-manager':{w:'1100px',h:'820px'}};
});
const ids=['win-store','win-app-manager','win-settings','win-notepad'];
for (const id of ids) {
  await page.evaluate(i=>WM.openBuiltin(i), id); await page.waitForTimeout(600);
  const r = await page.evaluate(i=>{
    const w=document.getElementById(i); const b=w.getBoundingClientRect();
    const c=w.querySelector('.ctrl-close').getBoundingClientRect();
    const cx=c.x+c.width/2, cy=c.y+c.height/2;
    const el=document.elementFromPoint(cx,cy);
    return {w:Math.round(b.width),h:Math.round(b.height),x:Math.round(b.x),y:Math.round(b.y),
      closeVisible: c.x>=0 && c.y>=0 && c.right<=innerWidth && c.bottom<=innerHeight,
      closeHittable: !!el && (el.classList.contains('ctrl-close')||!!el.closest('.ctrl-close')),
      vw:innerWidth, vh:innerHeight};
  }, id);
  console.log(id, JSON.stringify(r));
  await page.evaluate(()=>WM.closeAll(true));
}
await page.screenshot({path:'beta/shots/narrow-window.png'});
await b.close();
