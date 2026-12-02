import { chromium } from 'playwright-core';
import { BASE, overflow } from './lib.mjs';
const variants = [
  ['pc1366', {viewport:{width:1366,height:768}, userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'}],
  ['pc1280', {viewport:{width:1280,height:720}, userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'}],
  ['phone360', {viewport:{width:360,height:640}, deviceScaleFactor:2, hasTouch:true, isMobile:true, userAgent:'Mozilla/5.0 (Linux; Android 13; SM-A125F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}],
  ['phone-land', {viewport:{width:844,height:390}, deviceScaleFactor:2, hasTouch:true, isMobile:true, userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'}],
];
const b = await chromium.launch({executablePath:'/tmp/chromium', args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'], headless:true});
const out = {};
for (const [name, opt] of variants) {
  const ctx = await b.newContext({...opt, locale:'ru-RU'});
  const page = await ctx.newPage();
  const logs=[]; page.on('pageerror',e=>logs.push('pageerror: '+e.message)); page.on('console',m=>{if(m.type()==='error')logs.push(m.text())});
  await page.goto(BASE,{waitUntil:'load'}); await page.waitForTimeout(900);
  await page.locator('#users-grid .user-card').first().click(); await page.waitForTimeout(1200);
  const det = await page.evaluate(()=>({body:document.body.className, vw:innerWidth, vh:innerHeight}));
  await page.evaluate(()=>START.open()); await page.waitForTimeout(400);
  const menu = await page.evaluate(()=>{const m=document.getElementById('start-menu');const r=m.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight,scroll:m.querySelector('.start-body')?.scrollHeight>m.querySelector('.start-body')?.clientHeight}});
  await page.evaluate(()=>START.close());
  await page.evaluate(()=>WM.openBuiltin('win-store')); await page.waitForTimeout(600);
  const store = await page.evaluate(()=>{const w=document.getElementById('win-store');const r=w.getBoundingClientRect();const bw=w.querySelector('.win-body');return {x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight,bodyScrollY: bw? bw.scrollHeight>bw.clientHeight:null}});
  const of = await overflow(page);
  out[name] = {det, menu, store, overflow: of.bad.length, bad: of.bad.slice(0,4), logs};
  await ctx.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();
