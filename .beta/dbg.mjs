import {launch,openApp} from './lib.mjs';
const b=await launch();
for (const dev of ['pc','phone','tv']) {
  const {page}=await openApp(b,dev);
  await page.click('#burger-btn'); await page.waitForTimeout(200); await page.keyboard.press('Escape');
  for (const id of ['win-terminal','win-file-manager','win-notepad','win-taskman','win-store','win-settings','win-app-manager']) { await page.evaluate(id=>WM.openBuiltin(id), id); await page.waitForTimeout(200); }
  const st = await page.evaluate(()=>{
    const t=document.getElementById('win-terminal'); const i=document.getElementById('term-input');
    const tw=t.getBoundingClientRect(), iw=i.getBoundingClientRect();
    return {disp:getComputedStyle(t).display, cls:t.className, tw:{x:tw.x,y:tw.y,w:tw.width,h:tw.height}, iw:{x:iw.x,y:iw.y,w:iw.width,h:iw.height}, inputVisible: !!(i.offsetParent), windows:[...document.querySelectorAll('.window')].map(w=>({id:w.id,d:getComputedStyle(w).display}))};
  });
  console.log(dev, JSON.stringify(st).slice(0,700));
  await page.screenshot({path:`.beta/shots/dbg-${dev}.png`});
}
await b.close();
