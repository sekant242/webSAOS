import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'phone');
await page.evaluate(()=>{ try{STORE.install('calc');STORE.install('notes');STORE.install('terminal');STORE.install('files');}catch(e){} DESK.render(); });
await page.evaluate(()=>START && START.open ? START.open() : document.getElementById('start-btn').click());
await page.waitForTimeout(400);
await page.evaluate(()=>{ const sb=document.querySelector('.start-body'); sb.scrollTop=sb.scrollHeight; });
await page.waitForTimeout(300);
console.log(JSON.stringify(await page.evaluate(()=>{
  const sb=document.querySelector('.start-body'), sm=document.getElementById('start-menu');
  const cs=getComputedStyle(sb);
  const apps=document.getElementById('start-apps'); const t=apps&&apps.querySelector('.start-tile');
  return {cls:sb.className, mask:cs.maskImage||cs.webkitMaskImage, sh:sb.scrollHeight, ch:sb.clientHeight, st:sb.scrollTop,
    sbRect:sb.getBoundingClientRect().toJSON(), menu:sm.getBoundingClientRect().toJSON(),
    apps:apps?apps.getBoundingClientRect().toJSON():null, tile:t?t.getBoundingClientRect().toJSON():null, tiles:apps?apps.children.length:0, appsCS:apps?{pos:getComputedStyle(apps).position,h:getComputedStyle(apps).height,ov:getComputedStyle(apps).overflow,disp:getComputedStyle(apps).display}:null, n:document.querySelectorAll('#start-apps .start-tile').length, pb:cs.paddingBottom, mm:sm.scrollHeight};
}),null,1));
await page.screenshot({path:'beta/shots/phone-mask.png'});
await b.close();
