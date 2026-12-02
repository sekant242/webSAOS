import {launch,openApp} from './lib.mjs';
const b=await launch();
const ids=['win-terminal','win-file-manager','win-notepad','win-store','win-settings','win-taskman','win-app-manager'];
for (const dev of ['pc','phone','tv']) {
  const {page,logs}=await openApp(b,dev);
  const out=[];
  for (const id of ids) {
    await page.evaluate(i=>WM.openBuiltin(i), id);
    await page.waitForTimeout(500);
    const info=await page.evaluate(i=>{
      const w=document.getElementById(i); if(!w) return {missing:true};
      const r=w.getBoundingClientRect(); const h=w.querySelector('.win-header').getBoundingClientRect();
      const c=w.querySelector('.ctrl-close'); const cr=c.getBoundingClientRect();
      const cx=cr.x+cr.width/2, cy=cr.y+cr.height/2;
      const top=document.elementFromPoint(cx,cy);
      return {rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)},
        headerTop:Math.round(h.y), headerBottom:Math.round(h.bottom),
        close:{x:Math.round(cr.x),y:Math.round(cr.y)},
        topEl: top? (top.id||top.className||top.tagName):null,
        closeHittable: top && (top===c || c.contains(top))};
    }, id);
    let closed=null;
    try {
      await page.locator(`#${id} .ctrl-close`).click({timeout:1500});
      await page.waitForTimeout(200);
      // если включено подтверждение — подтверждаем
      const hasModal=await page.evaluate(()=>{const m=document.getElementById('modal-overlay'); return m && getComputedStyle(m).display!=='none';});
      if (hasModal) await page.evaluate(()=>{const b=[...document.querySelectorAll('#modal-overlay button')].find(x=>/Закрыть|OK|Да/i.test(x.textContent)); if(b) b.click();});
      await page.waitForTimeout(400);
      closed=await page.evaluate(i=>!document.getElementById(i)||document.getElementById(i).style.display==='none', id);
    } catch(e){ closed='click-failed'; }
    out.push({id, ...info, closed});
    await page.evaluate(()=>WM.closeAll(true));
  }
  console.log(dev, JSON.stringify(out,null,0));
  console.log(dev,'logs',JSON.stringify(logs));
}
await b.close();
