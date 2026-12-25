'use strict';
// Run locally against reviewed HTML without executing analytics, payment code or remote requests.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {parseHTML} = require('linkedom');
const {ROOT, fileForUrl} = require('./published-integrity');
const read = file => fs.readFileSync(path.join(ROOT,file), 'utf8');
const source = read('js/navigation.js');
const invite = source.match(/const invite = '(https:\/\/discord\.gg\/[a-zA-Z0-9-]+)'/)[1];
const configuredExpiry = require('../config/community.json').expiresAt;
const expiry = Date.parse(configuredExpiry || '2030-01-01T00:00:00Z');
const finiteSource = source.replace('const expiresAt = Infinity;',"const expiresAt = Date.parse('2030-01-01T00:00:00Z');");
const origin = 'https://kingshotdata.kr';

test('site navigation loads on every published page and static drawers use the localized contact fallback', () => {
  let drawers = 0;
  for (const url of require('./published-baseline.json').sitemapUrls) {
    const html = fs.readFileSync(fileForUrl(ROOT, url),'utf8');
    assert.match(html,/\/js\/navigation\.js/,url);
    assert.doesNotMatch(html,/discord\.gg\//i,url);
    if (!html.includes('drawer-quick-pill')) continue;
    const lang = new URL(url).pathname.match(/^\/(en|ja|zh-tw)\//)?.[1];
    const contact = (lang?'/'+lang:'')+'/contact/';
    assert.ok(html.includes('href="'+contact+'" target="_blank" rel="noopener noreferrer" data-slg="drawer"'),url);
    assert.ok(html.includes('https://open.kakao.com/o/gHPnO4uh'),url);
    drawers++;
  }
  assert.ok(drawers>0);
  assert.doesNotMatch(read('js/footer-tools.js'), /discord\.gg\//i);
});

for (const lang of ['ko','en','ja','zh-tw']) {
  const contact = (lang==='ko'?'':'/'+lang)+'/contact/';
  for (const [route, placement] of [[contact,'contact'],['/'+lang+'/guides/kingshot-giftcode.html','code-report']]) {
    test(route+' community guard, placement, idempotency, privacy and expiry',()=>{
      const location = new URL(route, origin);
      const {document,CustomEvent,Event} = parseHTML(read(route.slice(1)+(route.endsWith('/')?'index.html':'')));
      const now = {ms:expiry-1000};
      const history = {pushState(){},replaceState(){}};
      const win = {addEventListener(){},setTimeout(){}};
      // Resolve relative URLs like the browser when accessing the href property.
      const URLClass = class extends URL { constructor(input,base=location.href){super(input,base);} };
      vm.runInNewContext(finiteSource,{
        window:win,document,history,location,CustomEvent,URL:URLClass,
        Date:{parse: Date.parse,now:()=>now.ms},setTimeout(){},clearTimeout(){}
      });
      win.KD_NAV.refreshChrome();
      assert.equal(document.querySelectorAll('[data-slg="'+placement+'"]').length,1);
      const a = document.querySelector('[data-slg="'+placement+'"]');
      assert.equal(a.getAttribute('href'), invite);
      assert.equal(a.target,'_blank');
      assert.match(a.rel,/noopener noreferrer/);
      assert.ok(document.querySelector('[data-slg="header"]'));
      const events=[];
      document.addEventListener('slg:community-click',e=>events.push(e.detail));
      a.dispatchEvent(new Event('click',{bubbles:true}));
      assert.deepEqual({...events[0]},{site:'kingshotdata',game:'kingshot',locale:lang,placement});
      now.ms=expiry;
      a.dispatchEvent(new Event('contextmenu',{bubbles:true}));
      assert.equal(document.querySelectorAll('a[href^="https://discord.gg/"]').length,0);
      if (placement==='contact') assert.match(a.getAttribute('href'),/^mailto:/);
      else assert.equal(a.getAttribute('href'),contact);
      assert.equal(events.length,1);
    });
  }
}

test('community configuration, partner references and menu accessibility remain synchronized',()=>{
  const config = require('../config/community.json');
  assert.equal(invite,config.supportDiscordUrl);
  assert.ok(source.includes(config.expiresAt===null?'const expiresAt = Infinity;':"const expiresAt = Date.parse('"+config.expiresAt+"');"));
  for(const lang of ['ko','en','ja','zh-tw']){
    const base=lang==='ko'?'':lang+'/';
    for(const [file,key] of [[lang+'/guides/kingshot-giftcode.html','codes'],[base+'events/index.html','events'],[lang+'/events/calendar/index.html','events']]){
      const html=read(file);
      const links=parseHTML(html).document.querySelectorAll('a[data-cc-guide]');
      assert.equal(links.length,1,file);
      assert.equal(links[0].href,'https://couponcountdown.com/'+lang+'/games/kingshot/#'+key,file);
      if(key==='codes') assert.doesNotMatch(html,/VIP777|Kingshot888/);
    }
    const contact=read(base+'contact/index.html');
    assert.match(contact,/id="mobileDrawer" aria-hidden="true" inert/);
    assert.ok(contact.includes("drawer.removeAttribute('inert')"));
  }
});
test('only recent, official, time-bounded observations are published, exactly until expiry or review deadline',()=>{
  const rules=require('../js/coupon-state.js');
  const now=Date.UTC(2026,11,1),ttl=72*3600000;
  const row={code:'LOCAL_FIXTURE',status:'active',expiresAt:new Date(now+2*ttl).toISOString(),officialVerified:true,sources:[{official:true,checkedAt:new Date(now).toISOString(),observedStatus:'active'}]};
  assert.equal(rules.isActive(row,now),true);
  assert.equal(rules.isActive(row,now+ttl),false);
  assert.equal(rules.nextChange([row],now),now+ttl);
  for(const patch of [{reviewRequired:true},{sources:[]},{officialVerified:false},{expiresAt:''},{expiresAt:new Date(now).toISOString()},{status:'candidate'}])assert.equal(rules.isActive({...row,...patch},now),false);
});
