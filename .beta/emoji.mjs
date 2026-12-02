import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'phone');
await page.addStyleTag({content:`@font-face{font-family:'NCE';src:url('/node_modules/@fontsource/noto-color-emoji/files/noto-color-emoji-emoji-400-normal.woff2') format('woff2');font-display:block;
unicode-range: U+00A9, U+00AE, U+203C, U+2049, U+2122, U+2139, U+2190-21FF, U+2300-23FF, U+2460-24FF, U+25A0-25FF, U+2600-27BF, U+2900-297F, U+2B00-2BFF, U+3030, U+303D, U+3297, U+3299, U+FE0F, U+200D, U+1F000-1FAFF, U+1F1E6-1F1FF;}
body, body * { font-family: 'NCE', system-ui, sans-serif !important; }`});
await page.waitForTimeout(1500);
await page.screenshot({path:'.beta/shots/phone-emoji.png'});
await b.close();
