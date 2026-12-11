'use strict';
// Optional browser QA: PLAYWRIGHT_MODULE may point to an existing Playwright install.
// Requests to analytics and advertiser hosts are blocked; no live ad clicks are made.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.BUFFHUB_BASE_URL || 'http://127.0.0.1:4173';
const output = path.resolve(process.env.BUFFHUB_OUTPUT || '.audit/buffhub-browser');
const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/sponsors/buffhub.json'), 'utf8'));
const widths = [320,360,375,390,412,430,768,1024,1280,1440,1920], locales = ['ko','en','ja','zh-tw'];
const report = {base, home:[], guides:[], guideLayouts:[], failures:[], networkErrors:[]};
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser = await chromium.launch({headless:true});
 async function pageFor(width) {
  const p=await browser.newPage({viewport:{width,height:width<768?844:1000},deviceScaleFactor:1});
  await p.addInitScript(()=>localStorage.setItem('KSD_CONSENT_V1',JSON.stringify({necessary:true,analytics:false,ads:false})));
  await p.route(/google-analytics|googletagmanager|doubleclick|googlesyndication|https:\/\/buffhub\.com/,r=>r.abort());
  p.on('pageerror',e=>report.failures.push({page:p.url(),error:e.message}));
  p.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)report.networkErrors.push({url:r.url(),status:r.status()})});
  return p;
 }
 for(const locale of locales){
  const p=await pageFor(390), route=locale==='ko'?'/':'/'+locale+'/';
  await p.goto(base+route,{waitUntil:'networkidle'});
  await p.locator('[data-sponsor-placement="home_hero"]').waitFor();
  for(const width of widths){
   await p.setViewportSize({width,height:width<768?844:1000});
   await p.waitForTimeout(100);
   const data=await p.evaluate(()=>{
    const ads=[...document.querySelectorAll('[data-kd-sponsor]')];
    return {overflow:document.documentElement.scrollWidth-innerWidth,canonical:document.querySelector('link[rel=canonical]').href,ads:ads.map(e=>({id:e.dataset.sponsorPlacement,lang:e.lang,href:e.querySelector('a').href,rect:e.getBoundingClientRect().toJSON(),button:e.querySelector('a').getBoundingClientRect().toJSON(),overflow:e.scrollWidth-e.clientWidth}))};
   });
   assert.equal(data.overflow,0,locale+' '+width+' horizontal overflow');
   assert.equal(new Set(data.ads.map(a=>a.id)).size,data.ads.length);
   assert.equal(data.canonical,'https://kingshotdata.kr'+route);
   const hero=data.ads.find(a=>a.id==='home_hero');
   assert(hero.rect.y>=0&&hero.rect.y+hero.rect.height<= (width<768?844:1000),'Hero ad in first viewport: '+locale+width);
   for(const ad of data.ads){assert.equal(ad.href,config.creatives[locale].href);assert.equal(ad.lang,locale==='zh-tw'?'zh-Hant':locale);if(ad.rect.width){assert(ad.button.height>=44);assert(ad.button.width>=44);assert.equal(ad.overflow,0);}}
   report.home.push({locale,width,heroTop:hero.rect.y,heroHeight:hero.rect.height,ads:data.ads.length,overflow:data.overflow});
   if([390,1440].includes(width))await p.screenshot({path:path.join(output,'after-'+locale+'-'+width+'.png')});
  }
  await p.setViewportSize({width:390,height:844});
  if(locale==='ko'){
   await p.locator('.gift-panel').screenshot({path:path.join(output,'home-giftcode.png')});
   const copy=p.locator('.copy-code[data-code]').first();
   if(await copy.count()){
    const before=p.url();await copy.click();assert.equal(p.url(),before);assert.equal(p.context().pages().length,1);
    report.giftcodeCopy=true;
   }
  }
  await p.close();
 }
 let cursor=0;
 await Promise.all(Array.from({length:4},async()=>{
  const p=await pageFor(390);
  while(cursor<config.approvedPaths.length){
   const route=config.approvedPaths[cursor++];
   await p.goto(base+route,{waitUntil:'networkidle'});
   const slot=p.locator('[data-sponsor-placement="guide_after_intro"]');await slot.waitFor();
   await p.waitForFunction(()=>document.querySelector('[data-kd-sponsor] img')?.naturalWidth>0);
   const data=await p.evaluate(()=>({count:document.querySelectorAll('[data-kd-sponsor]').length,href:document.querySelector('[data-kd-sponsor] a').href,loaded:document.querySelector('[data-kd-sponsor] img').naturalWidth,canonical:document.querySelector('link[rel=canonical]').href,overflow:document.documentElement.scrollWidth-innerWidth}));
   const locale=route.split('/')[1];assert.equal(data.count,1,route);assert.equal(data.href,config.creatives[locale].href);assert.equal(data.canonical,'https://kingshotdata.kr'+route);assert.equal(data.overflow,0,route);
   report.guides.push({route,...data});
   if(route.includes('/kingshot-bearhunt.html')){
    await slot.scrollIntoViewIfNeeded();await p.screenshot({path:path.join(output,'guide-'+locale+'.png')});
    for(const width of widths){
     await p.setViewportSize({width,height:width<768?844:1000});
     const layout=await slot.evaluate(e=>({overflow:document.documentElement.scrollWidth-innerWidth,slotOverflow:e.scrollWidth-e.clientWidth,buttonHeight:e.querySelector('a').getBoundingClientRect().height}));
     assert.equal(layout.overflow,0,route+' '+width);assert.equal(layout.slotOverflow,0);assert(layout.buttonHeight>=44);
     report.guideLayouts.push({locale,width,...layout});
    }
    await p.setViewportSize({width:390,height:844});
   }
  }
  await p.close();
 }));
 await browser.close();
 assert.equal(report.failures.length,0,JSON.stringify(report.failures));assert.equal(report.networkErrors.length,0,JSON.stringify(report.networkErrors));
 fs.writeFileSync(path.join(output,'browser-report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({base,homeCases:report.home.length,guides:report.guides.length,guideLayouts:report.guideLayouts.length,errors:report.failures,networkErrors:report.networkErrors,output}));
})().catch(e=>{report.failures.push({error:e.stack});fs.writeFileSync(path.join(output,'browser-report.json'),JSON.stringify(report,null,2));console.error(e);process.exit(1)});
