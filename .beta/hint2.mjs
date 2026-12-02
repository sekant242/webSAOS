import {launch,openApp} from './lib.mjs';
const b=await launch(); const {page}=await openApp(b,'phone');
await page.evaluate(()=>START.open()); await page.waitForTimeout(500);
console.log(JSON.stringify(await page.evaluate(()=>{
  const body=document.querySelector('.start-body');
  const appTiles=[...document.querySelectorAll('#start-apps .start-tile')];
  const last=appTiles[appTiles.length-1];
  const footer=document.getElementById('start-footer');
  return {body: body.getBoundingClientRect().toJSON(), footer: footer.getBoundingClientRect().toJSON(),
    last: last? last.getBoundingClientRect().toJSON():null,
    grid: document.getElementById('start-apps').getBoundingClientRect().toJSON(),
    cs: (()=>{const s=getComputedStyle(body);return {ov:s.overflowY, disp:s.display, minH:s.minHeight, maxH:s.maxHeight, flex:s.flex}})(),
    scroll:{sh:body.scrollHeight, ch:body.clientHeight}};
}),null,1));
await b.close();
