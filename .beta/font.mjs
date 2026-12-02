import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'pc');
await page.addStyleTag({content:`@font-face{font-family:'NCE';src:url('/node_modules/@fontsource/noto-color-emoji/files/noto-color-emoji-emoji-400-normal.woff2') format('woff2');font-display:block}
body, body * { font-family: system-ui, 'NCE', sans-serif !important; }`});
await page.waitForTimeout(2000);
console.log(await page.evaluate(async()=>{
  await document.fonts.ready;
  const loaded=[...document.fonts].map(f=>({family:f.family,status:f.status}));
  const el=document.getElementById('burger-icon');
  const cs=getComputedStyle(el);
  const c=document.createElement('canvas').getContext('2d');
  c.font='40px NCE'; const w1=c.measureText('📱').width;
  c.font='40px sans-serif'; const w2=c.measureText('📱').width;
  return {loaded, font:cs.fontFamily, w1, w2, check:document.fonts.check('16px NCE','📱'), html:el.outerHTML};
}));
await page.screenshot({path:'.beta/shots/font-test.png'});
await b.close();
