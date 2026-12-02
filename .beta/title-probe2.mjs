import {launch,openApp} from './lib.mjs';
const b=await launch();
for (const key of ['phone','tv','pc']) {
  const {page}=await openApp(b,key);
  await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(900);
  console.log(key, await page.evaluate(()=>{
    const w=document.getElementById('win-store');
    const t=w.querySelector('.win-title-text'); const s=getComputedStyle(t);
    return {w:Math.round(t.getBoundingClientRect().width), sw:t.scrollWidth, cw:t.clientWidth, te:s.textOverflow, vis: t.scrollWidth>t.clientWidth};
  }));
}
await b.close();
