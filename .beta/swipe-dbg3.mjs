import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'phone');
await page.evaluate(()=>WM.openBuiltin('win-terminal')); await page.waitForTimeout(500);
await page.evaluate(()=>WM.close('win-terminal'));
await page.waitForTimeout(300);
console.log(await page.evaluate(()=>({list:WM.list().map(w=>w.id), modal:document.querySelector('#modal-overlay')?.style.display, confirm:VFS.config?.confirmClose, el:!!document.getElementById('win-terminal')})));
await page.waitForTimeout(1200);
console.log('later', await page.evaluate(()=>({list:WM.list().map(w=>w.id), el:!!document.getElementById('win-terminal')})));
await b.close();
