import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'tv');
await page.evaluate(()=>WM.openBuiltin('win-terminal'));
await page.waitForTimeout(300);
const loc=page.locator('#term-input');
console.log('isVisible', await loc.isVisible(), 'count', await loc.count(), 'box', await loc.boundingBox());
console.log('styles', await page.evaluate(()=>{const i=document.getElementById('term-input'); const cs=getComputedStyle(i); return {vis:cs.visibility, disp:cs.display, op:cs.opacity, box:cs.boxSizing, w:cs.width, h:cs.height, clip:cs.clipPath, overflow:cs.overflow, filter:cs.filter, transform:cs.transform, rect:(()=>{const r=i.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()};}));
try { await loc.fill('help',{timeout:3000}); console.log('filled ok'); } catch(e) { console.log('fill fail', e.message.split('\n').slice(0,3).join(' | ')); }
await page.screenshot({path:'.beta/shots/dbg2.png'});
await b.close();
