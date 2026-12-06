'use strict';
// SPA route headings are deliberately shorter than the editorial search title.
// Reuse the canonical-aware head observer for all static SPA entry points.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {parseHTML} = require('linkedom');
const {ROOT,fileForUrl,readJson} = require('./published-integrity');
const {readModel,selectEntry} = require('../js/seo-editorial');
const file=path.join(ROOT,'data/seo/editorial.json');
const source=readJson(file);
const pages=new Map(source.pages.map(e=>[e.path,e]));
const expected=[];
for(const url of require('./published-baseline.json').sitemapUrls) {
  const html=fs.readFileSync(fileForUrl(ROOT,url),'utf8');
  if(!html.includes('function syncRouteHead('))continue;
  const doc=parseHTML(html.split('</head>')[0]+'</head><body></body></html>').document;
  const current=new URL(url).pathname;
  assert(doc.querySelector('script[src*="/js/seo-editorial.js"]'),current);
  assert.equal(doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),url);
  const entry={path:current,title:doc.title.trim(),description:doc.querySelector('meta[name="description"]').content.trim()};
  assert(entry.title&&entry.description,current);
  expected.push(entry);
  pages.set(current,entry);
}
assert(expected.length>=300,'Static SPA templates missing or renamed. Review metadata coverage.');
const version='ks-reviewed-20261206';
const payload={version,pages:[...pages.values()]};
const runtime=readModel(payload);
for(const entry of expected) {
  assert.deepEqual(selectEntry(runtime,entry.path,entry.path),entry);
  assert.equal(selectEntry(runtime,entry.path,'/unrelated/'),null);
}
if(process.argv.includes('--check')){
  assert.deepEqual(source,payload,'Run npm run refresh:reviewed to update the reviewed head fields.');
}else if(JSON.stringify(source)!==JSON.stringify(payload)){
  const text='{\n  "version": '+JSON.stringify(version)+',\n  "pages": [\n'+payload.pages.map(e=>'    '+JSON.stringify(e)).join(',\n')+'\n  ]\n}\n';
  fs.writeFileSync(file,text);
}
console.log('Matched '+expected.length+' canonical SPA titles and descriptions. Preserved '+(pages.size-expected.length)+' standalone overrides.');
