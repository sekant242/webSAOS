import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-terminal'));
await page.waitForTimeout(300);
await page.evaluate(()=>START.open(false));
await page.waitForTimeout(600);
const d = await page.evaluate(()=>{
  const chain=(el)=>{const out=[];let p=el;while(p&&p!==document.documentElement){const r=p.getBoundingClientRect();const cs=getComputedStyle(p);out.push({tag:p.tagName+(p.id?'#'+p.id:'')+(p.className?'.'+String(p.className).split(' ')[0]:''),w:+r.width.toFixed(1),h:+r.height.toFixed(1),disp:cs.display,cw:cs.width,flex:cs.flex,minW:cs.minWidth});p=p.parentElement;}return out;};
  const tile=document.querySelector('#start-sys .start-tile');
  const ctrl=document.querySelector('#win-terminal .ctrl-btn');
  return {body:document.body.className, menu:(()=>{const m=document.getElementById('start-menu');const r=m.getBoundingClientRect();const cs=getComputedStyle(m);return {disp:cs.display,rect:[r.x,r.y,r.width,r.height],w:cs.width,left:cs.left,right:cs.right};})(),
    tile:chain(tile), ctrl:chain(ctrl)};
});
console.log(JSON.stringify(d,null,1).slice(0,3500));
await page.screenshot({path:'.beta/shots/dbg6.png'});
await b.close();
