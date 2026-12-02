import fs from 'node:fs';
import {launch, openApp} from './lib.mjs';
const OUT='beta/shots'; fs.mkdirSync(OUT,{recursive:true});
const b=await launch();
const EMOJI = `@font-face{font-family:'NCE';src:url('/node_modules/@fontsource/noto-color-emoji/files/noto-color-emoji-emoji-400-normal.woff2') format('woff2');font-display:block;
unicode-range: U+00A9, U+00AE, U+203C, U+2049, U+2122, U+2139, U+2190-21FF, U+2300-23FF, U+2460-24FF, U+25A0-25FF, U+2600-27BF, U+2900-297F, U+2B00-2BFF, U+3030, U+303D, U+3297, U+3299, U+FE0F, U+200D, U+1F000-1FAFF, U+1F1E6-1F1FF;}
body, body * { font-family: 'NCE', system-ui, sans-serif !important; }`;

async function prep(page){
  await page.addStyleTag({content: EMOJI});
  await page.evaluate(()=>{ try { STORE.install('calc'); STORE.install('notes'); } catch(e){} DESK.render(); });
  await page.waitForTimeout(400);
  await page.addStyleTag({content: EMOJI});
  await page.waitForTimeout(600);
}

// ---------- PC ----------
{
  const {page}=await openApp(b,'pc');
  await prep(page);
  await page.screenshot({path:`${OUT}/pc-1-desktop.png`});
  await page.click('#burger-btn'); await page.waitForTimeout(500);
  await page.screenshot({path:`${OUT}/pc-2-start.png`});
  await page.fill('#start-search','каль'); await page.waitForTimeout(400);
  await page.screenshot({path:`${OUT}/pc-3-search.png`});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{ WM.openBuiltin('win-terminal'); WM.openBuiltin('win-file-manager'); });
  await page.waitForTimeout(600);
  await page.evaluate(()=>{ const i=document.getElementById('term-input'); i.value='neofetch'; i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); });
  await page.waitForTimeout(500);
  await page.screenshot({path:`${OUT}/pc-4-apps.png`});
  // control center
  await page.evaluate(()=>CC.show()); await page.waitForTimeout(500);
  await page.screenshot({path:`${OUT}/pc-5-control-center.png`});
  await page.evaluate(()=>CC.hide());
  // themes
  for (const t of ['win95','winxp','win11']) {
    await page.evaluate(t=>CC.applyThemePreset(t), t); await page.waitForTimeout(400);
    await page.addStyleTag({content: EMOJI}); await page.waitForTimeout(300);
    await page.screenshot({path:`${OUT}/pc-6-theme-${t}.png`});
  }
  await page.evaluate(()=>CC.applyThemePreset(''));
}

// ---------- PHONE ----------
{
  const {page}=await openApp(b,'phone');
  await prep(page);
  await page.screenshot({path:`${OUT}/phone-1-desktop.png`});
  await page.touchscreen.tap(38, 810); await page.waitForTimeout(600);
  await page.addStyleTag({content: EMOJI}); await page.waitForTimeout(400);
  await page.screenshot({path:`${OUT}/phone-2-start.png`});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>WM.openBuiltin('win-terminal')); await page.waitForTimeout(600);
  await page.addStyleTag({content: EMOJI});
  await page.screenshot({path:`${OUT}/phone-3-terminal.png`});
  await page.evaluate(()=>{ WM.closeAll(true); WM.openBuiltin('win-store'); }); await page.waitForTimeout(700);
  await page.addStyleTag({content: EMOJI});
  await page.screenshot({path:`${OUT}/phone-4-store.png`});
  await page.evaluate(()=>{ WM.closeAll(true); CC.show(); }); await page.waitForTimeout(600);
  await page.addStyleTag({content: EMOJI});
  await page.screenshot({path:`${OUT}/phone-5-control-center.png`});
}

// ---------- TV ----------
{
  const {page}=await openApp(b,'tv');
  await prep(page);
  await page.screenshot({path:`${OUT}/tv-1-desktop.png`});
  // фокус на кнопку «Пуск» (последний элемент базового контекста)
  await page.evaluate(()=>{ const c=HOTKEYS.focusCurrent(); c.index=HOTKEYS.focusItems(c).length-1; HOTKEYS.focusRender(); });
  await page.waitForTimeout(400);
  await page.screenshot({path:`${OUT}/tv-2-focus-start.png`});
  await page.keyboard.press('Enter'); await page.waitForTimeout(700);
  await page.addStyleTag({content: EMOJI}); await page.waitForTimeout(300);
  await page.screenshot({path:`${OUT}/tv-3-start.png`});
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300);
  await page.screenshot({path:`${OUT}/tv-4-start-focus.png`});
  await page.keyboard.press('Enter'); await page.waitForTimeout(800);
  await page.addStyleTag({content: EMOJI});
  await page.screenshot({path:`${OUT}/tv-5-window.png`});
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400);
  await page.screenshot({path:`${OUT}/tv-6-window-focus.png`});
}
await b.close();
console.log('shots done');
