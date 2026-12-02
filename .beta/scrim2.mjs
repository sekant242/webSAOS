import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'pc');
await page.click('#burger-btn'); await page.waitForTimeout(500);
console.log('after click', await page.evaluate(()=>{const s=document.getElementById('start-scrim');return {cls:s.className, op:getComputedStyle(s).opacity, menu:document.getElementById('start-menu').className};}));
await page.screenshot({path:'beta/shots/scrim-click.png'});
await b.close();
