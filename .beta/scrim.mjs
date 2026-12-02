import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'pc');
await page.evaluate(()=>START.open()); await page.waitForTimeout(400);
console.log(await page.evaluate(()=>{
  const s=document.getElementById('start-scrim');
  const cs=getComputedStyle(s);
  return {exists:!!s, cls:s.className, opacity:cs.opacity, display:cs.display, z:cs.zIndex, pe:cs.pointerEvents, rect:s.getBoundingClientRect().toJSON(),
    topAt:s.getBoundingClientRect() && document.elementFromPoint(700,400)?.id};
}));
await page.screenshot({path:'beta/shots/scrim-check.png'});
console.log('shot');
await b.close();
