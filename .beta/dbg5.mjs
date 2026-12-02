import {launch,openApp} from './lib.mjs';
const b=await launch();
for (const dev of ['phone','tv']) {
  const {page}=await openApp(b,dev);
  // mimic theme loop + reload
  await page.evaluate(()=>{ CC.applyThemePreset('classic'); });
  await page.waitForTimeout(200);
  await page.evaluate(()=>{ CC.applyThemePreset(''); });
  await page.waitForTimeout(200);
  await page.reload({waitUntil:'load'});
  await page.waitForTimeout(900);
  await page.locator('#users-grid .user-card').first().click();
  await page.waitForTimeout(1000);
  const dump = await page.evaluate(()=>{
    const tb=document.querySelector('.taskbar-container'); const cs=getComputedStyle(tb); const r=tb.getBoundingClientRect();
    const burger=document.getElementById('burger-btn'); const bs=getComputedStyle(burger); const br=burger.getBoundingClientRect();
    const menu=document.getElementById('start-menu'); const mr=menu.getBoundingClientRect();
    return {body:document.body.className, attr:document.body.getAttribute('data-taskbar-pos'), device:OS.device,
      tb:{rect:[r.x,r.y,r.width,r.height], pos:cs.position, top:cs.top,bottom:cs.bottom,left:cs.left,right:cs.right, flex:cs.flexDirection, h:cs.height},
      burger:{rect:[br.x,br.y,br.width,br.height], w:bs.width,h:bs.height},
      menu:{rect:[mr.x,mr.y,mr.width,mr.height], disp:getComputedStyle(menu).display, w:getComputedStyle(menu).width, left:getComputedStyle(menu).left, right:getComputedStyle(menu).right},
      stack: HOTKEYS._focusStack.map(c=>c.name), user:VFS.currentUser};
  });
  console.log(dev, JSON.stringify(dump));
  if (dev==='tv') { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); console.log('tv after arrow', await page.evaluate(()=>({focus:document.querySelector('[data-focus]')?document.querySelector('[data-focus]').id:null, stack:HOTKEYS._focusStack.map(c=>c.name), idx:HOTKEYS.focusCurrent()?HOTKEYS.focusCurrent().index:null, items:HOTKEYS.focusCurrent()?HOTKEYS.focusItems(HOTKEYS.focusCurrent()).length:null}))); }
  if (dev==='phone') { await page.evaluate(()=>START.open(false)); await page.waitForTimeout(400); console.log('phone menu dump', await page.evaluate(()=>{ const t=document.querySelector('#start-sys .start-tile'); const tr=t.getBoundingClientRect(); const g=document.getElementById('start-sys'); const gr=g.getBoundingClientRect(); const b=document.getElementById('burger-btn').getBoundingClientRect(); return {tile:[tr.x,tr.y,tr.width,tr.height], grid:[gr.x,gr.y,gr.width,gr.height], burger:[b.x,b.y,b.width,b.height], menu:[...(()=>{const m=document.getElementById('start-menu').getBoundingClientRect(); return [m.x,m.y,m.width,m.height];})()], body:document.body.className}; })); }
  await page.screenshot({path:`.beta/shots/dbg5-${dev}.png`});
}
await b.close();
