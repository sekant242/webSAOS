import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'phone');
console.log('handler in init:', await page.evaluate(()=>WM.init.toString().includes('touchstart')));
await page.evaluate(()=>WM.openBuiltin('win-terminal')); await page.waitForTimeout(500);
console.log('close direct:', await page.evaluate(()=>{ WM.close('win-terminal'); return WM.list().length; }));
await b.close();
