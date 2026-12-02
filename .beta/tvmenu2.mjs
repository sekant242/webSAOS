import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'tv');
const dump=async(t)=>console.log(t, await page.evaluate(()=>({idx:HOTKEYS.focusCurrent()?.index, cur:document.querySelector('[data-focus="1"]')?.textContent?.trim()?.slice(0,20)||document.querySelector('[data-focus="1"]')?.id, active:document.activeElement?.id})));
await page.evaluate(()=>START.open()); await page.waitForTimeout(400); await dump('open');
await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300); await dump('left(from tile1)');
await page.keyboard.press('Enter'); await page.waitForTimeout(300); await dump('enter on search');
await page.keyboard.type('каль'); await page.waitForTimeout(400); await dump('typed');
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
const afterEsc=await page.evaluate(()=>({open:document.getElementById('start-menu').classList.contains('active')}));
console.log('esc closed menu', afterEsc);
// Enter по плитке запускает приложение
await page.evaluate(()=>START.open()); await page.waitForTimeout(400);
await page.keyboard.press('Enter'); await page.waitForTimeout(700);
console.log('opened windows', await page.evaluate(()=>WM.list().map(w=>w.id)));
await b.close();
