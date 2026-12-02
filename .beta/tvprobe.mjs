import {launch,openApp} from './lib.mjs';
const b=await launch();
const {page,logs}=await openApp(b,'tv');
const info = await page.evaluate(()=>{
  const out={attr:document.body.getAttribute('data-taskbar-pos'), cls:document.body.className};
  const sels=['#taskbar-container','#burger-btn','#windows-widget','#clock-widget','#storage-widget','#desktop-icons','#notif-center','#control-center'];
  out.els={};
  for(const s of sels){const el=document.querySelector(s); if(!el){out.els[s]='missing';continue;} const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); out.els[s]={rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)},display:cs.display,pos:cs.position,top:cs.top,bottom:cs.bottom,left:cs.left,right:cs.right,margin:cs.margin,transform:cs.transform};}
  out.windows=[...document.querySelectorAll('.window')].map(w=>{const r=w.getBoundingClientRect();return {id:w.id,display:getComputedStyle(w).display,rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}};}).filter(w=>w.display!=='none');
  return out;
});
console.log(JSON.stringify(info,null,1));
console.log('logs',logs);
await page.screenshot({path:'.beta/shots/tv-probe.png'});
await b.close();
