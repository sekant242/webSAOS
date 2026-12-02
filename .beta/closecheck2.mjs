import {launch,openApp} from './lib.mjs';
const b=await launch();
const ids=['win-store','win-settings','win-app-manager','win-notepad','win-terminal','win-file-manager','win-taskman','win-ww-settings'];
for (const d of ['pc','phone','tv']) {
  const {page}=await openApp(b,d);
  const res=[];
  for (const id of ids) {
    await page.evaluate(i=>WM.openBuiltin(i), id); await page.waitForTimeout(500);
    const r=await page.evaluate(i=>{const el=document.getElementById(i); const b=el.querySelector('.ctrl-close').getBoundingClientRect();
      const top=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
      return {vis:b.y>=0&&b.bottom<=innerHeight&&b.x>=0&&b.right<=innerWidth, hit:!!top&&!!top.closest('.ctrl-close')};}, id);
    await page.evaluate(i=>document.getElementById(i).querySelector('.ctrl-close').click(), id);
    await page.waitForTimeout(400);
    r.gone=await page.evaluate(i=>{const e=document.getElementById(i);return !e||getComputedStyle(e).display==='none'}, id);
    res.push({id,...r});
  }
  console.log(d, res.map(o=>`${o.id}:${o.vis?'v':'-'}${o.hit?'h':'-'}${o.gone?'closed':'OPEN'}`).join(' '));
  await page.screenshot({path:`beta/shots/afterclose-${d}.png`});
}
await b.close();
