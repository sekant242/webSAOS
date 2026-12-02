import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'pc');
await page.evaluate(()=>{ CC.applyThemePreset('win95'); });
await page.waitForTimeout(500);
console.log(await page.evaluate(()=>{
  const c=document.getElementById('clock-widget'); const cs=getComputedStyle(c);
  const root=getComputedStyle(document.documentElement);
  return {cls:document.body.className, preset:VFS.config.theme.preset, bg:cs.backgroundColor, color:cs.color, vars:{bg:root.getPropertyValue('--win-bg-rgb'),op:root.getPropertyValue('--win-opacity'),text:root.getPropertyValue('--text')}};
}));
await b.close();
