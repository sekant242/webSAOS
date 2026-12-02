import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'pc');
await page.evaluate(()=>{ WM.openBuiltin('win-file-manager'); CC.applyThemePreset('classic'); });
await page.waitForTimeout(500);
console.log(await page.evaluate(()=>{
  const w=document.getElementById('win-file-manager'); const cs=getComputedStyle(w);
  return {cls:document.body.className, preset:VFS.config.theme.preset, cssClass:VFS.config.theme.cssClass, bg:cs.backgroundColor, radius:cs.borderRadius, hdr:getComputedStyle(w.querySelector('.win-header')).backgroundColor, burger:getComputedStyle(document.getElementById('burger-btn')).backgroundColor};
}));
await page.screenshot({path:'.beta/shots/theme-check.png'});
await b.close();
