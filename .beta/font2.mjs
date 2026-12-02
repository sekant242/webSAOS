import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'pc');
const res = await page.evaluate(async()=>{
  const out={};
  for (const [name,url] of [['w2','/node_modules/@fontsource/noto-color-emoji/files/noto-color-emoji-emoji-400-normal.woff2'],['w1','/node_modules/@fontsource/noto-color-emoji/files/noto-color-emoji-emoji-400-normal.woff']]) {
    try {
      const ff = new FontFace(name, `url(${url})`);
      await ff.load();
      document.fonts.add(ff);
      out[name]='loaded';
    } catch(e){ out[name]='ERR '+e.message; }
  }
  await document.fonts.ready;
  out.checkW2 = document.fonts.check('40px w2');
  const c=document.createElement('canvas'); const ctx=c.getContext('2d');
  c.width=80;c.height=80; ctx.font='60px w2'; ctx.fillStyle='#fff'; ctx.fillText('📱',5,60);
  out.data = c.toDataURL().slice(0,40);
  return out;
});
console.log(res);
await b.close();
