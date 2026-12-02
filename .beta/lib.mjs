import { chromium } from 'playwright-core';
export const BASE='http://127.0.0.1:8000/2.0/';
export async function launch(){ return chromium.launch({executablePath:'/tmp/chromium', args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'], headless:true}); }

export const DEVICES = {
  pc: { viewport:{width:1440,height:900}, deviceScaleFactor:1, userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', hasTouch:false, isMobile:false },
  phone: { viewport:{width:390,height:844}, deviceScaleFactor:2, userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', hasTouch:true, isMobile:true },
  tv: { viewport:{width:1920,height:1080}, deviceScaleFactor:1, userAgent:'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.0 TV Safari/537.36', hasTouch:false, isMobile:false },
};

export async function openApp(browser, key, {fresh=true}={}){
  const ctx = await browser.newContext({...DEVICES[key], locale:'ru-RU'});
  const page = await ctx.newPage();
  const logs=[];
  page.on('console', m=>{ if(m.type()==='error') logs.push('console.error: '+m.text()); });
  page.on('pageerror', e=>logs.push('pageerror: '+e.message));
  await page.goto(BASE, {waitUntil:'load'});
  await page.waitForTimeout(900);
  await page.locator('#users-grid .user-card').first().click();
  await page.waitForTimeout(1200);
  return {ctx,page,logs};
}
export const q = (page,sel)=>page.locator(sel).count();

export async function overflow(page){
  return page.evaluate(()=>{
    const vw=innerWidth, vh=innerHeight;
    const bad=[];
    const clippedBy = (el) => {
      for (let p=el.parentElement; p && p!==document.body; p=p.parentElement) {
        const cs=getComputedStyle(p);
        if (/(auto|scroll|hidden|clip)/.test(cs.overflowY + ' ' + cs.overflowX)) return true;
      }
      return false;
    };
    document.querySelectorAll('body *').forEach(el=>{
      const cs=getComputedStyle(el);
      if(cs.display==='none'||cs.visibility==='hidden'||!el.offsetParent) return;
      const r=el.getBoundingClientRect();
      if(r.width===0||r.height===0) return;
      if(r.right>vw+1||r.left<-1||r.bottom>vh+1||r.top<-1){
        if(r.width>=vw*3||r.height>=vh*3) return;
        if(clippedBy(el)) return;
        bad.push({tag:el.tagName.toLowerCase(),id:el.id,cls:(el.className&&String(el.className).slice(0,60))||'',rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}});
      }
    });
    const seen=new Set();
    const uniq=bad.filter(b=>{const k=b.tag+b.id+b.cls+b.rect.x+b.rect.y;if(seen.has(k))return false;seen.add(k);return true;});
    return {docW:document.documentElement.scrollWidth, docH:document.documentElement.scrollHeight, vw, vh, bad:uniq.slice(0,20), count:uniq.length};
  });
}
