'use strict';
// Optional real-browser regression. No analytics or affiliate destinations are contacted.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const output = path.resolve(process.env.OUTPUT_DIR || '.audit/buffhub-calculators');
const kinds = (process.env.CALCULATORS || 'charm,gear,pet,building,hero-gear').split(',');
const locales = (process.env.LOCALES || 'ko,en,ja,zh-tw').split(',');
const widths = (process.env.WIDTHS || '1440,390').split(',').map(Number);
const layoutWidths = [320,360,375,390,412,430,768,1024,1280,1440,1920];
const selector = '[data-sponsor-placement="calculator_result"]';
const expected = {ko:'/ko/top-up/kingshot.html',en:'/top-up/kingshot.html',ja:'/ja/top-up/kingshot.html','zh-tw':'/zh-Hant/top-up/kingshot.html'};
fs.mkdirSync(output,{recursive:true});

async function resultCount(page,count){await page.waitForFunction(([s,n])=>document.querySelectorAll(s).length===n,[selector,count],{timeout:10000});}
async function calculate(page,kind){
  if(kind==='charm'){
    await page.locator('#charm-calc select').nth(1).selectOption('1');
    await page.locator('#charm-calc input[type="number"]').first().fill('1');
  }else if(kind==='gear'){
    await page.locator('#gear-calc select').nth(1).selectOption('1');
    await page.locator('#gc-quick-all').click();
  }else if(kind==='pet'){
    await page.locator('button[data-pet-id="graywolf"]').click();
    await page.locator('#pc-to').selectOption('1');
  }else{
    const inputs=page.locator('[data-scoped-calc] input');
    if(kind==='building'){
      await page.locator('[data-scoped-calc] select').selectOption('0');
      await inputs.nth(0).fill('1');await inputs.nth(1).fill('3');
    }else{
      await inputs.nth(0).fill('8');await inputs.nth(1).fill('3');await inputs.nth(2).fill('6');
    }
    await page.locator('[data-scoped-calc] button[type="submit"]').click();
  }
  await resultCount(page,1);
}
async function untrusted(page,kind){
  await page.evaluate(kind=>{
    if(['building','hero-gear'].includes(kind)){
      const form=document.querySelector('[data-scoped-calc] form');
      if(kind==='hero-gear')Array.from(form.querySelectorAll('input')).forEach((input,i)=>input.value=[8,3,6][i]);
      form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    }else if(kind==='charm'){
      const input=document.querySelector('#charm-calc input[type="number"]');input.value='1';input.dispatchEvent(new Event('input',{bubbles:true}));
    }else if(kind==='gear')document.querySelector('#gc-quick-all').click();
    else{const to=document.querySelector('#pc-to');to.value='1';to.dispatchEvent(new Event('change',{bubbles:true}));}
  },kind);
  await page.waitForTimeout(200);
  await resultCount(page,0);
}
async function lifecycle(page,kind){
  if(['charm','gear','pet'].includes(kind)){
    const owned=page.locator('#calc-inventory [data-inventory]');
    for(let i=0;i<await owned.count();i++)await owned.nth(i).fill('173910000');
    await resultCount(page,0);
    await owned.first().fill('-1');await resultCount(page,0);
    await owned.first().fill('0');await resultCount(page,1);
    if(kind==='charm')await page.locator('#cc-clear').click();
    else if(kind==='gear')await page.locator('#gc-reset').click();
    else await page.locator('#pc-to').selectOption('0');
    await resultCount(page,0);
  }else{
    const inputs=page.locator('[data-scoped-calc] input');
    if(kind==='hero-gear'){
      await inputs.nth(2).fill('24');await resultCount(page,0);
      await page.locator('[data-scoped-calc] button[type="submit"]').click();await resultCount(page,0);
    }
    await inputs.first().fill('');await resultCount(page,0);
    await page.evaluate(()=>document.querySelector('[data-scoped-calc] form').reset());await resultCount(page,0);
  }
  await calculate(page,kind);
  await calculate(page,kind);
  await resultCount(page,1);
}
async function layouts(page,kind,locale,originalWidth){
  const results=[];
  for(const width of layoutWidths){
    await page.setViewportSize({width,height:width<768?844:1000});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.locator(selector).scrollIntoViewIfNeeded();
    const result=await page.locator(selector).evaluate(element=>{
      const slot=element.getBoundingClientRect(),link=element.querySelector('a').getBoundingClientRect();
      return {pageOverflow:document.documentElement.scrollWidth>innerWidth,slotOverflow:element.scrollWidth>element.clientWidth,
        slotWidth:slot.width,ctaHeight:link.height,ctaWithinSlot:link.left>=slot.left&&link.right<=slot.right,
        pageWidth:document.documentElement.scrollWidth};
    });
    result.width=width;
    result.passed=!result.pageOverflow&&!result.slotOverflow&&result.slotWidth<=width&&result.ctaHeight>=44&&result.ctaWithinSlot;
    if(!result.passed)await page.screenshot({path:path.join(output,'FAILED-layout-'+kind+'-'+locale+'-'+width+'.png')});
    results.push(result);
  }
  await page.setViewportSize({width:originalWidth,height:originalWidth<768?844:1000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  return results;
}

(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:{channel:'chrome'})});
  const results=[];
  try{
    for(const width of widths)for(const locale of locales)for(const kind of kinds){
      const context=await browser.newContext({viewport:{width,height:width<768?844:1000},deviceScaleFactor:1});
      await context.addInitScript(()=>localStorage.setItem('KSD_CONSENT_V1',JSON.stringify({analytics:false})));
      const requests=[],errors=[],failures=[];
      await context.route('**/*',route=>/google-analytics|googletagmanager|googlesyndication|doubleclick|buffhub\.com/.test(route.request().url())?route.abort():route.continue());
      const page=await context.newPage();
      page.on('request',request=>requests.push({url:request.url(),method:request.method(),body:request.postData()}));
      page.on('pageerror',error=>errors.push(error.message));
      page.on('requestfailed',request=>{if(request.url().startsWith(baseURL))failures.push({url:request.url(),error:request.failure()?.errorText});});
      const route=(locale==='ko'?'':'/'+locale)+'/calc-'+kind+'/';
      const entry={route,width,passed:false};
      try{
        await page.goto(baseURL+route,{waitUntil:'domcontentloaded'});
        await page.waitForSelector(['building','hero-gear'].includes(kind)?'[data-scoped-calc] input':'#'+kind+'-calc select',{state:'attached'});
        await page.waitForFunction(()=>window.KD_SPONSORS?.status().configured);
        await page.waitForTimeout(250);
        await resultCount(page,0);
        await untrusted(page,kind);
        await calculate(page,kind);
        const ad=page.locator(selector),link=ad.locator('a');
        const href=new URL(await link.getAttribute('href'));
        assert.equal(href.origin,'https://buffhub.com');assert.equal(href.pathname,expected[locale]);assert.equal(href.search,'?aff_short=kingshot');
        assert.equal(await ad.getAttribute('lang'),locale==='zh-tw'?'zh-Hant':locale);
        for(const token of ['sponsored','noopener','noreferrer'])assert.ok((await link.getAttribute('rel')).split(' ').includes(token));
        assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://kingshotdata.kr'+route);
        await lifecycle(page,kind);
        if(width===1440){
          entry.layouts=await layouts(page,kind,locale,width);
          assert.ok(entry.layouts.every(result=>result.passed),'All 11 result layouts have no page or slot overflow and accessible CTA targets');
        }
        await ad.scrollIntoViewIfNeeded();
        const box=await ad.boundingBox();assert.ok(box.width>0&&box.width<=width);
        assert.ok((await link.boundingBox()).height>=44,'Touch target is at least 44 px');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'No horizontal page overflow');
        const screenshot=path.join(output,'calculator-'+kind+'-'+locale+'-'+width+'.png');
        await page.screenshot({path:screenshot});
        assert.deepEqual(errors,[],'No uncaught JavaScript errors');
        assert.deepEqual(failures,[],'No failed first-party requests');
        assert.equal(requests.some(r=>/google-analytics|googletagmanager|buffhub\.com/.test(r.url)),false,'Declined analytics and affiliate targets are never contacted');
        assert.equal(requests.some(r=>r.method!=='GET'||(r.url+(r.body||'')).includes('173910000')),false,'Inputs are not transmitted');
        Object.assign(entry,{passed:true,screenshot,requests:requests.length,errors,failures});
      }catch(error){entry.error=error.stack;entry.errors=errors;entry.failures=failures;entry.state=await page.evaluate(()=>({url:location.href,sponsors:window.KD_SPONSORS?.status(),anchors:[...document.querySelectorAll('[data-kd-calculator-result]')].map(e=>({...e.dataset})),text:document.querySelector('#content')?.innerText.slice(-1800)})).catch(()=>null);await page.screenshot({path:path.join(output,'FAILED-'+kind+'-'+locale+'-'+width+'.png')}).catch(()=>{});}
      results.push(entry);console.log((entry.passed?'PASS ':'FAIL ')+route+' '+width+(entry.error?' '+entry.error.split('\n')[0]:''));
      await context.close();
      const layoutResults=results.flatMap(result=>result.layouts||[]);
      fs.writeFileSync(path.join(output,'calculator-browser-results.json'),JSON.stringify({baseURL,checkedAt:new Date().toISOString(),passed:results.every(x=>x.passed),flowChecks:results.length,layoutChecks:layoutResults.length,layoutPassed:layoutResults.filter(result=>result.passed).length,layoutWidths,results},null,2));
    }
  }finally{await browser.close();}
  if(results.some(x=>!x.passed))process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1;});
