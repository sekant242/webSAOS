import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'tv');
await page.evaluate(()=>{
  window.__log=[];
  const origMin=WM.minimize.bind(WM), origClose=WM.close.bind(WM);
  WM.minimize=(id)=>{window.__log.push(['min',id,new Error().stack.split('\n').slice(1,5).join(' <- ')]); return origMin(id);};
  WM.close=(id,f)=>{window.__log.push(['close',id,new Error().stack.split('\n').slice(1,5).join(' <- ')]); return origClose(id,f);};
});
await page.click('#burger-btn'); await page.waitForTimeout(200); await page.keyboard.press('Escape');
for (const id of ['win-terminal','win-file-manager','win-notepad','win-taskman','win-store','win-settings','win-app-manager']) { await page.evaluate(id=>WM.openBuiltin(id), id); await page.waitForTimeout(250); }
await page.evaluate(()=>WM.openBuiltin('win-terminal'));
await page.waitForTimeout(250);
await page.evaluate(()=>{ document.getElementById('term-input').focus(); });
await page.waitForTimeout(500);
try { await page.fill('#term-input','help',{timeout:5000}); console.log('fill ok'); } catch(e){ console.log('fill fail'); }
await page.waitForTimeout(500);
console.log(JSON.stringify(await page.evaluate(()=>({log:window.__log, termDisp:getComputedStyle(document.getElementById('win-terminal')).display, stack:HOTKEYS._focusStack.map(c=>c.name)})),null,1));
await b.close();
