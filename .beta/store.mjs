import fs from 'node:fs';
import {launch, openApp} from './lib.mjs';
const b=await launch();
const {page,logs}=await openApp(b,'pc');
const out={};
await page.evaluate(()=>WM.openBuiltin('win-store'));
await page.waitForTimeout(400);
await page.locator('#store-list .store-card button').first().click(); // install calc
await page.waitForTimeout(700);
out.afterInstall = {apps: await page.evaluate(()=>Object.keys(VFS.apps)), buttons: await page.locator('#store-list .store-card button').allTextContents()};
await page.locator('#store-list .store-card button').first().click(); // open
await page.waitForTimeout(1200);
out.window = await page.evaluate(()=>{ const w=document.querySelector('.window[id^="run-"]'); if(!w) return null; const f=w.querySelector('iframe'); const r=w.getBoundingClientRect(); return {id:w.id, rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}, sandbox:f&&f.getAttribute('sandbox'), frameId:f&&f.id};});
const frame = page.frames().find(f=>f!==page.mainFrame());
if (frame) {
  out.frameButtons = (await frame.locator('button').allTextContents()).slice(0,6);
  // 7 * 8 =
  for (const k of ['7','×','8','=']) { await frame.locator('button', {hasText:new RegExp('^'+k.replace('×','×')+'$')}).first().click(); await page.waitForTimeout(120); }
  out.screen = await frame.locator('#s').innerText().catch(()=>null);
  out.frameTitle = await page.evaluate(()=>{ const w=document.querySelector('.window[id^="run-"]'); return w?w.querySelector('.win-header span').textContent:null; });
  await page.screenshot({path:'.beta/shots/pc-calc.png'});
  // fs permission via API demo? use installed notes app => storage only. Test via add demo app call
  out.api = await frame.evaluate(async()=>{ try { const t=await saos.window.getId(); return {idOk:true, id:t}; } catch(e){ return {err:e.message}; } });
}
out.logs = logs;
console.log(JSON.stringify(out,null,2));
fs.writeFileSync('.beta/store.json', JSON.stringify(out,null,2));
await b.close();
