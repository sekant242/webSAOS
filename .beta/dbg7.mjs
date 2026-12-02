import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-terminal'));
await page.waitForTimeout(300);
await page.evaluate(()=>START.open(false));
await page.waitForTimeout(400);
console.log(JSON.stringify(await page.evaluate(()=>{
  const els=[...document.querySelectorAll('button, .btn, .ctrl-btn, .desk-icon, .burger, .start-tile, .fm-tab, select, input[type=checkbox]')].filter(el=>el.offsetParent!==null);
  return els.map(el=>{const r=el.getBoundingClientRect(); return {html:el.outerHTML.slice(0,90), w:+r.width.toFixed(1), h:+r.height.toFixed(1), id:el.id};}).filter(x=>x.w<44||x.h<44);
}),null,1));
await b.close();
