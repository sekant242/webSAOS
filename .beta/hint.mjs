import {launch,openApp} from './lib.mjs';
const b=await launch();
for (const d of ['phone','tv','pc']) {
  const {page}=await openApp(b,d);
  await page.evaluate(()=>START.open()); await page.waitForTimeout(500);
  console.log(d, await page.evaluate(()=>{const b=document.querySelector('.start-body');
    return {cls:b.className, over:b.scrollHeight>b.clientHeight, sh:b.scrollHeight, ch:b.clientHeight,
      menu:document.getElementById('start-menu').getBoundingClientRect().toJSON()};}));
}
await b.close();
