import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page,logs}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-terminal')); await page.waitForTimeout(500);
console.log(await page.evaluate(()=>({active:WM.activeId(), list:WM.list().map(w=>w.id), dev:OS.device})));
const res = await page.evaluate(()=>{
  window.__t=[];
  document.addEventListener('touchstart',e=>window.__t.push(['start',e.touches[0]&&e.touches[0].clientX]));
  document.addEventListener('touchmove',e=>window.__t.push(['move',e.touches[0]&&e.touches[0].clientX]));
  const t=(x,y)=>new Touch({identifier:1,target:document.body,clientX:x,clientY:y});
  document.body.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[t(5,400)],targetTouches:[t(5,400)]}));
  document.body.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,cancelable:true,touches:[t(140,402)],targetTouches:[t(140,402)]}));
  document.body.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],changedTouches:[t(140,402)]}));
  return window.__t;
});
console.log('events', JSON.stringify(res));
await page.waitForTimeout(400);
console.log('after', await page.evaluate(()=>WM.list().map(w=>w.id)));
console.log('logs', JSON.stringify(logs));
await b.close();
