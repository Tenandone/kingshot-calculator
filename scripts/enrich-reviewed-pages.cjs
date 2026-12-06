'use strict';
// Only reviewed calculator and building sections are replaced. Display-only
// costs are never copied into a worksheet or its verification ledger.
const fs = require('node:fs');
const {languages,copy,render} = require('../js/scoped-calculators');
const {sitemapUrls} = require('./published-baseline.json');
const review = require('./facility-copy.cjs');
const levels={'court-of-justice':6,'hero-hall':4,'enlistment-office':11,arena:8,monument:8,watchtower:6};
const labels=['활용 방법','How to use this facility','施設の活用方法','設施使用建議'];
const limits=['단계별 건설 비용은 확인되지 않아 합계에서 제외합니다.','Level costs are unconfirmed and excluded from totals.','段階別の建設費は未確認のため合計に含みません。','各級建造費用尚未核實，不列入合計。'];
const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
let buildings=0, tools=0;
for(const url of sitemapUrls){
  const route=new URL(url).pathname;
  const calc=route.match(/^\/(?:(en|ja|zh-tw)\/)?calc-(building|training|hero-gear)\/$/);
  const b=route.match(/^\/(ko|en|ja|zh-tw)\/buildings\/(.*)$/);
  if(!calc&&!b)continue;
  const file=route.slice(1)+(route.endsWith('/')?'index.html':'');
  const old=fs.readFileSync(file,'utf8');
  let h=old;
  const lang=(calc||b)[1]||'ko', n=languages.indexOf(lang);
  if(calc){
    const k=calc[2], desc=copy[k][n][1];
    h=h.replace(/<aside\b[^>]*data-verification-note[^>]*>[\s\S]*?<\/aside>/g,'')
      .replace(/(<meta\b[^>]*(?:name="description"|property="og:description"|name="twitter:description")[^>]*content=")[^"]*/g,(_,prefix)=>prefix+esc(desc))
      .replace(/(<article class="ssg-initial-content"[^>]*>[\s\S]*?<\/nav>\s*)[\s\S]*?(?=<h2>|<\/article>)/,(_,head)=>head+render(k,lang));
    if(!h.includes('data-scoped-calc'))throw Error('Unexpected calculator template '+file);
    tools++;
  }else{
    // Some localized building documents repeated the exact presentation
    // bootstrap at the end of the body, installing a second observer.
    const seen=new Set();
    h=h.replace(/<script\b[^>]*\bdata-kd-presentation="v1"[^>]*><\/script>/gi,tag=>{
      if(seen.has(tag))return '';
      seen.add(tag);
      return tag;
    });
    const key=b[2].replace('.html','').replace('-localized','');
    if(review[key]){
      const level=levels[key],tc=['도시 센터','Town Center','役場','城市中心'][n];
      let source=level?'<a href="https://kingshotwiki.com/buildings/town-center/">'+tc+' Lv.'+level+'</a>':'';
      if(key==='court-of-justice')source+=' · <a href="https://kingshotwiki.com/buildings/court-of-justice/">Kingshot Wiki</a>';
      const panel='<section class="kd-building-section" data-facility-note><h2>'+labels[n]+'</h2><p>'+review[key][n]+'</p>'+(source?'<p>'+source+'</p>':'')+'<p class="kd-building-reference-note">'+limits[n]+'</p></section>';
      h=h.replace(/<p class="kd-empty">[\s\S]*?<\/p>|<section class="kd-building-section" data-facility-note>[\s\S]*?<\/section>/,panel);
      if(!h.includes('data-facility-note'))throw Error('Missing facility anchor '+file);
      buildings++;
    }
    if(lang==='zh-tw'&&['barricade-1','defense-tower','enlistment-office','arena','suggestion-box'].includes(key)){
      h=h.replace(/<title>([^<|]+?)(?:建築指南)* \| Kingshot Data<\/title>/,'<title>$1建築指南 | Kingshot Data</title>');
    }
    h=h.replace(/<!-- building-meta:start -->[\s\S]*?<!-- building-meta:end -->/g,'');
    const title=h.match(/<title>(.*?)<\/title>/)[1],desc=h.match(/<meta name="description" content="([^"]*)"/)[1];
    const image=h.match(/<img class="kd-building-image" src="([^"]+)"/)?.[1]||'/img/kingshotdata-logo-56.webp';
    let extra='';
    if(!h.includes('property="og:image"'))for(const [name,v] of Object.entries({title,description:desc,image:new URL(image,url).href,url,type:'website'})){
      if(!h.includes('property="og:'+name+'"'))extra+='<meta property="og:'+name+'" content="'+v+'">';
    }
    if(!h.includes('application/ld+json'))extra+='<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'WebPage',url,name:title.replace(/&amp;/g,'&'),description:desc.replace(/&amp;/g,'&'),inLanguage:lang==='zh-tw'?'zh-TW':lang}).replace(/</g,'\\u003c')+'</script>';
    if(extra)h=h.replace('</head>','<!-- building-meta:start -->'+extra+'<!-- building-meta:end --></head>');
  }
  if(h!==old)fs.writeFileSync(file,h);
}
console.log('Facility guidance:',buildings,'Scoped calculators:',tools);
