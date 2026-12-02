import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page}=await openApp(b,'phone');
console.log(await page.evaluate(()=>{
  const tb=document.querySelector('.taskbar-container'); const cs=getComputedStyle(tb); const r=tb.getBoundingClientRect();
  const rules=[];
  for (const sh of document.styleSheets) { try { for (const rule of sh.cssRules) { if (rule.selectorText && rule.selectorText.includes('taskbar-container')) rules.push(rule.cssText.slice(0,200)); } } catch(e){} }
  return {rect:[r.x,r.y,r.width,r.height], width:cs.width, left:cs.left, bottom:cs.bottom, padding:cs.padding, attr:document.body.getAttribute('data-taskbar-pos'), cls:document.body.className, rules};
}));
await b.close();
