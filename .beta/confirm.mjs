import {launch,openApp} from './lib.mjs';
const b=await launch();
for (const d of ['phone','pc']) {
  const {page}=await openApp(b,d);
  await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(800);
  await page.click('#win-store .ctrl-close'); await page.waitForTimeout(600);
  console.log(d, JSON.stringify(await page.evaluate(()=>{
    const m=document.querySelector('.modal-overlay');
    const box=m.querySelector('.modal, .modal-box, .modal-content')||m.firstElementChild;
    const btns=[...m.querySelectorAll('button')].map(b=>({t:b.textContent.trim().slice(0,18), r:b.getBoundingClientRect().toJSON()}));
    return {display:getComputedStyle(m).display, z:getComputedStyle(m).zIndex,
      box: box? box.getBoundingClientRect().toJSON():null, vw:innerWidth, vh:innerHeight, btns};
  })));
  await page.screenshot({path:`beta/shots/confirm-${d}.png`});
}
await b.close();
