import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(900);
console.log(await page.evaluate(()=>{
  const w=document.getElementById('win-store');
  const h=w.querySelector('.win-header');
  return {html:h.innerHTML.slice(0,400), titleText:!!w.querySelector('.win-title-text')};
}));
await b.close();
