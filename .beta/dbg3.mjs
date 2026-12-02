import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'tv');
await page.click('#burger-btn'); await page.waitForTimeout(200); await page.keyboard.press('Escape');
for (const id of ['win-terminal','win-file-manager','win-notepad','win-taskman','win-store','win-settings','win-app-manager']) { await page.evaluate(id=>WM.openBuiltin(id), id); await page.waitForTimeout(250); }
await page.evaluate(()=>WM.openBuiltin('win-terminal'));
await page.waitForTimeout(300);
await page.evaluate(()=>{ const i=document.getElementById('term-input'); i.focus(); });
const loc=page.locator('#term-input');
console.log('isVisible', await loc.isVisible(), 'box', await loc.boundingBox());
console.log('state', await page.evaluate(()=>{const i=document.getElementById('term-input'); const r=i.getBoundingClientRect(); const el=document.elementFromPoint(r.x+5, r.y+r.height/2); return {rect:[r.x,r.y,r.width,r.height], topEl: el?el.id||el.className||el.tagName:null};}));
try { await page.fill('#term-input','help',{timeout:5000}); console.log('filled ok'); } catch(e) { console.log('fill fail', e.message.split('\n').slice(0,2).join(' | ')); }
await page.screenshot({path:'.beta/shots/dbg3.png'});
await b.close();
