import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-store'));
await page.waitForTimeout(500);
console.log(JSON.stringify(await page.evaluate(()=>{
  const card=[...document.querySelectorAll('.store-card')].find(el=>el.getBoundingClientRect().bottom>innerHeight);
  if(!card) return 'none';
  const chain=[]; let p=card.parentElement;
  while(p){const cs=getComputedStyle(p); chain.push({tag:p.tagName+(p.id?'#'+p.id:'')+(p.className?'.'+String(p.className).split(' ')[0]:''), ov:cs.overflowY+'/'+cs.overflowX, rect:(()=>{const r=p.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})()}); p=p.parentElement;}
  const r=card.getBoundingClientRect(); return {card:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)], chain};
}),null,1));
await b.close();
