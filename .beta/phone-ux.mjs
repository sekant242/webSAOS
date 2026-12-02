import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page,logs}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-terminal'));
await page.waitForTimeout(400);
// тап по полю ввода терминала
const inp=await page.$('#win-terminal #term-input');
await inp.tap();
await page.waitForTimeout(200);
const termFocus=await page.evaluate(()=>document.activeElement?.id);
// долгий тап по рабочему столу → контекстное меню
const box={x:200,y:600};
await page.touchscreen.tap(box.x,box.y); // обычный тап не должен открывать меню
await page.waitForTimeout(200);
const afterTap=await page.evaluate(()=>document.getElementById('context-menu')?.style.display||'none');
// долгое нажатие (touchstart → 700 мс)
await page.evaluate(()=>{ const el=document.getElementById('desktop');
  el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[new Touch({identifier:1,target:el,clientX:200,clientY:600})]})); });
await page.waitForTimeout(750);
const ctx=await page.evaluate(()=>{const m=document.getElementById('context-menu');return {d:m?.style.display,items:m?.querySelectorAll('.cm-item').length,rect:m?.getBoundingClientRect().toJSON()}});
await page.screenshot({path:'beta/shots/phone-6-context.png'});
// тап по элементу меню
console.log(JSON.stringify({termFocus,afterTap,ctx,logs},null,1));
await b.close();
