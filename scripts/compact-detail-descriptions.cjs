'use strict';
// Preserve the complete story in visible content. The head should describe the
// actual records on this page rather than repeating the story three times.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {fileForUrl,ROOT,readJson}=require('./published-integrity');
const {parseHTML}=require('linkedom');
const eventDescriptions={
  'alliance-brawl':'Alliance Brawl pairs alliances from different kingdoms. Review the event overview, scoring objectives and rewards before coordinating participation.',
  'merchant-empire':'Merchant Empire can run alongside Alliance Brawl or separately in kingdoms that do not qualify. Check how the event fits into your kingdom’s schedule.',
  'strongest-governor':'The Strongest Governor awards points for development and combat activities. Compare the event objectives and rewards, including hero shards and resources.'
};
const units={INF:['보병','Infantry','歩兵'],CAV:['기병','Cavalry','騎兵'],ARC:['궁병','Archer','弓兵']};
function heroDescription(lang,slug){
  const hero=readJson(fileForUrl(ROOT,'https://kingshotdata.kr/data/ui/heroes/'+slug+'.'+lang+'.json'));
  const {title,rarity,unit,skills}=hero;
  const conquest=skills.conquest[0]?.title,expedition=skills.expedition[0]?.title;
  assert(title&&rarity&&units[unit]&&conquest&&expedition,slug+' has missing hero identity or skill names');
  switch(lang){
    case 'ko':return title+'('+rarity+' '+units[unit][0]+')의 능력치와 성장 자료입니다. 토벌 스킬 ‘'+conquest+'’, 원정 스킬 ‘'+expedition+'’의 효과를 모드별로 확인하세요.';
    case 'ja':return title+'（'+rarity+'・'+units[unit][2]+'）の能力と育成データ。討伐スキル「'+conquest+'」と遠征スキル「'+expedition+'」の効果をモード別に確認できます。';
    case 'en':return title+' ('+rarity+' '+units[unit][1]+') • Review stats and growth, including the Conquest skill '+conquest+' and the Expedition skill '+expedition+'.';
  }
}
let count=0;
for(const url of require('./published-baseline.json').sitemapUrls){
  const route=new URL(url).pathname;
  const hero=route.match(/^\/(?:(en|ja)\/)?hero\/([^/]+)\/$/);
  const event=route.match(/^\/en\/events\/([^/]+)\/$/);
  if(!hero&&!(event&&eventDescriptions[event[1]]))continue;
  const file=fileForUrl(ROOT,url),source=fs.readFileSync(file,'utf8'),head=source.split('</head>')[0];
  const {document}=parseHTML(head+'</head><body></body></html>');
  const old=document.querySelector('meta[name="description"]')?.content;
  if(!head.includes('data-summary="catalog"')&&old.length<=300)continue;
  const next=hero?heroDescription(hero[1]||'ko',hero[2]):eventDescriptions[event[1]];
  const escaped=next.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  const updated=head.replace(/<meta (?:name="description"|name="twitter:description"|property="og:description")[^>]*>/g,tag=>{
    const out=tag.replace(/content="[^"]*"/,'content="'+escaped+'"');
    return out.startsWith('<meta name="description"')&&!out.includes('data-summary=')?out.replace(/\s*\/?>$/, ' data-summary="catalog" />'):out;
  });
  assert.equal(updated.split('content="'+escaped+'"').length,4,file);
  if(process.argv.includes('--check'))assert.equal(updated===head,true,'Stale summary for '+route);
  else if(updated!==head)fs.writeFileSync(file,updated+source.slice(head.length));
  count++;
}
assert(count>=99,'Expected all reviewed summaries.');
console.log('Verified '+count+' detail summaries without touching visible body content.');
