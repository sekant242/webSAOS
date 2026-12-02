import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'pc');
// цвет пикселя через скриншот страницы средствами браузера
const read = async () => page.evaluate(async ()=>{
  const el = document.elementFromPoint(180,130);
  return {topEl: el && (el.id||el.className)};
});
await page.evaluate(()=>START.open()); await page.waitForTimeout(400);
console.log('open top element at icon area:', JSON.stringify(await read()));
const shot1 = await page.screenshot();
await page.evaluate(()=>START.close()); await page.waitForTimeout(400);
const shot2 = await page.screenshot();
const fs=await import('node:fs'); fs.writeFileSync('/tmp/a.png',shot1); fs.writeFileSync('/tmp/b.png',shot2);
console.log('sizes', shot1.length, shot2.length);
await b.close();
