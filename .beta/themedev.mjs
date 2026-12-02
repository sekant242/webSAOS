import {launch,openApp} from './lib.mjs';
const b=await launch();
for (const dev of ['phone','tv']) {
  for (const t of ['ubuntu','macos','msdos','classic']) {
    const {page}=await openApp(b,dev);
    await page.evaluate(t=>CC.applyThemePreset(t), t);
    await page.waitForTimeout(300);
    await page.evaluate(()=>START.open(false));
    await page.waitForTimeout(400);
    const r = await page.evaluate(()=>{ const m=document.getElementById('start-menu').getBoundingClientRect(); const tb=document.querySelector('.taskbar-container').getBoundingClientRect(); return {menu:[Math.round(m.x),Math.round(m.y),Math.round(m.width),Math.round(m.height)], tb:[Math.round(tb.x),Math.round(tb.y),Math.round(tb.width),Math.round(tb.height)], vw:innerWidth, vh:innerHeight}; });
    const fits = r.menu[0]>=0 && r.menu[1]>=0 && r.menu[0]+r.menu[2]<=r.vw+1 && r.menu[1]+r.menu[3]<=r.vh+1 && r.menu[2]>200;
    console.log(dev, t, fits?'OK':'FAIL', JSON.stringify(r));
  }
}
await b.close();
