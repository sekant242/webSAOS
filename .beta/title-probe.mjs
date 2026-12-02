import {launch,openApp} from './lib.mjs';
const b=await launch();
for (const key of ['phone','pc']) {
  const {page}=await openApp(b,key);
  await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(900);
  console.log(key, await page.evaluate(()=>{
    const w=document.getElementById('win-store');
    const t=w.querySelector('.win-title-text'); const p=w.querySelector('.win-title'); const h=w.querySelector('.win-header');
    const cs=e=>{const s=getComputedStyle(e);return {w:Math.round(e.getBoundingClientRect().width),sw:e.scrollWidth,cw:e.clientWidth,of:s.overflow,te:s.textOverflow,ws:s.whiteSpace,flex:s.flex,disp:s.display,minW:s.minWidth}};
    return {header:cs(h), title:cs(p), text:cs(t)};
  }));
}
await b.close();
