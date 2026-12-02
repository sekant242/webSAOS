import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'tv');
const dump=async(t)=>console.log(t, await page.evaluate(()=>({ctx:HOTKEYS.focusCurrent()?.name, idx:HOTKEYS.focusCurrent()?.index, cur:document.querySelector('[data-focus="1"]')?.textContent?.trim()?.slice(0,20), open:document.getElementById('start-menu').style.display})));
await page.evaluate(()=>START.open()); await page.waitForTimeout(400); await dump('open');
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); await dump('r1');
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); await dump('r2');
await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300); await dump('down');
await b.close();
