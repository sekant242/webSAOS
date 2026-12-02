import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page,logs}=await openApp(b,'phone');

// 1) Каталог: карточка целиком видна, кнопки во всю ширину
await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(1100);
const store = await page.evaluate(()=>{
  const w=document.getElementById('win-store');
  const list=w.querySelector('.store-list')||w.querySelector('.win-content');
  const card=w.querySelector('.store-card');
  if (!card) return {card:null, list: list && list.className};
  const r=card.getBoundingClientRect();
  const btn=[...card.querySelectorAll('button')][0];
  const br=btn?btn.getBoundingClientRect():null;
  const title=w.querySelector('.win-title-text');
  const tr=title?title.getBoundingClientRect():null;
  return {card:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)},
    firstCardFullyVisible: r.bottom < list.getBoundingClientRect().bottom + 1,
    btn: br?{w:Math.round(br.width),h:Math.round(br.height)}:null,
    buttons: card.querySelectorAll('button').length,
    listScrollable: list.scrollHeight>list.clientHeight,
    titleClipped: title?title.scrollWidth>title.clientWidth:null,
    vw:innerWidth,vh:innerHeight};
});
console.log('store', JSON.stringify(store));

// 2) Свайп от левого края закрывает окно
const before = await page.evaluate(()=>WM.list().length);
await page.evaluate(()=>{
  const t=(x,y)=>new Touch({identifier:1,target:document.body,clientX:x,clientY:y});
  document.body.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t(5,400)],targetTouches:[t(5,400)]}));
  document.body.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[t(120,402)],targetTouches:[t(120,402)]}));
  document.body.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[t(120,402)]}));
});
await page.waitForTimeout(500);
const after = await page.evaluate(()=>WM.list().length);
console.log('swipe close', JSON.stringify({before, after}));

// 3) Обычный свайп в середине экрана НЕ закрывает окно
await page.evaluate(()=>WM.openBuiltin('win-terminal')); await page.waitForTimeout(400);
await page.evaluate(()=>{
  const t=(x,y)=>new Touch({identifier:2,target:document.body,clientX:x,clientY:y});
  document.body.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t(120,400)],targetTouches:[t(120,400)]}));
  document.body.dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[t(330,405)],targetTouches:[t(330,405)]}));
  document.body.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[t(330,405)]}));
});
await page.waitForTimeout(400);
console.log('mid drag keeps window', JSON.stringify({windows:(await page.evaluate(()=>WM.list().length))}));

// 4) Меню «Пуск»: подсказка прокрутки
await page.evaluate(()=>{ WM.closeAll(true); START.open(); }); await page.waitForTimeout(500);
console.log('start scroll hint', JSON.stringify(await page.evaluate(()=>{const b=document.querySelector('.start-body');return {scrollable:b.classList.contains('scrollable'), over:b.scrollHeight>b.clientHeight};})));
await page.screenshot({path:'beta/shots/phone-7-start-hint.png'});
console.log('logs', JSON.stringify(logs));
await b.close();
