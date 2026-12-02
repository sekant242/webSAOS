import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(1200);
console.log(await page.evaluate(()=>{
  const w=document.getElementById('win-store');
  const card=w.querySelector('.store-card');
  return {card: !!card, html: card? card.innerHTML.slice(0,300):null, cls: card? card.className: null,
    title: !!w.querySelector('.win-title-text'), lists:[...w.querySelectorAll('[class]')].map(e=>e.className).slice(0,12)};
}));
await b.close();
