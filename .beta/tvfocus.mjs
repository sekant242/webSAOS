import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'tv');
const dump=async(tag)=>console.log(tag, await page.evaluate(()=>{
  const c=HOTKEYS.focusCurrent(); const items=c?HOTKEYS.focusItems(c):[];
  return {ctx:c&&c.name, idx:c&&c.index, n:items.length, cur:items[c?.index]?.textContent?.trim().slice(0,24),
    df:document.querySelector('[data-focus="1"]')?.textContent?.trim().slice(0,24), active:document.activeElement?.className||document.activeElement?.id};
}));
await page.evaluate(()=>WM.openBuiltin('win-file-manager')); await page.waitForTimeout(600);
await dump('open   ');
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); await dump('right 1');
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); await dump('right 2');
await page.keyboard.press('Enter'); await page.waitForTimeout(300); await dump('enter  ');
await b.close();
