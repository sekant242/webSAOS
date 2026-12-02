import {launch,openApp} from './lib.mjs';
const b=await launch();
const EMOJI = `@font-face{font-family:'NCE';src:url('/node_modules/@fontsource/noto-color-emoji/files/noto-color-emoji-emoji-400-normal.woff2') format('woff2');font-display:block;}
body, body * { font-family: 'NCE', system-ui, sans-serif !important; }`;
const {page}=await openApp(b,'pc');
await page.addStyleTag({content: EMOJI});
await page.evaluate(()=>{ try { STORE.install('calc'); STORE.install('notes'); } catch(e){} DESK.render(); });
await page.waitForTimeout(400);
await page.addStyleTag({content: EMOJI});
await page.waitForTimeout(600);
await page.click('#burger-btn'); await page.waitForTimeout(500);
console.log(await page.evaluate(()=>{const s=document.getElementById('start-scrim');const cs=getComputedStyle(s);
 return {cls:s.className, op:cs.opacity, bg:cs.backgroundColor, z:cs.zIndex, disp:cs.display};}));
await page.screenshot({path:'beta/shots/scrim-emoji.png'});
await b.close();
