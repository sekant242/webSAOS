import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(800);
console.log(await page.evaluate(()=>{
  const w=document.getElementById('win-store');
  return {html:w.innerHTML.slice(0,600), cards:w.querySelectorAll('.store-card').length};
}));
await b.close();
