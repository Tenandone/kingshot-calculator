'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {parseHTML} = require('linkedom');
const {ROOT} = require('./published-integrity');
const {sitemap, scope, render, tag} = require('./adsense-head.cjs');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const expectedClient = 'ca-pub-9189957764761115';
const expectedSrc = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + expectedClient;
const router = read('js/app.js');
const classify = vm.runInNewContext('(' + router.slice(router.indexOf('function adContentPath('), router.indexOf('  var originalAdScope')) + ')');
const counts = {}, seen = new Set();
let total = 0, metadata = 0;
for (const {path: file, kind} of require('./published-baseline.json').files) {
  if (kind !== 'html') continue;
  const html = read(file), reason = scope(file, html), url = sitemap.get(file);
  assert.equal(render(file, html) === html, true, 'AdSense generation drift: ' + file);
  assert.doesNotMatch(html, /<script\b[^>]*src=["'][^"']*\/js\/consent\.js/i, file);
  assert.doesNotMatch(html, /adsbygoogle\s*(?:\|\||\.push)/, file);
  const matches = html.match(/<script\b[^>]*\bsrc\s*=\s*["']?[^ >]*adsbygoogle\.js[^>]*>/gi) || [];
  const eligible = reason === 'content';
  assert.equal(matches.length, Number(eligible), file);
  counts[reason] = (counts[reason] || 0) + 1;
  if (!url) continue;
  const scriptPaths = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"'?#]+)/gi)].map(m=>m[1]);
  assert.equal(new Set(scriptPaths).size, scriptPaths.length, 'Repeated external script: ' + file);
  if (html.includes('<footer class="kx-footer">')) {
    const locale = file.split('/')[0];
    const terms = (locale === 'ko' ? '' : '/' + locale) + '/terms/';
    assert.ok(html.match(/<footer class="kx-footer">[\s\S]*?<\/footer>/)?.[0].includes('href="' + terms + '"'),file);
  }
  seen.add(file);
  const pathname = new URL(url).pathname;
  assert.equal(classify(pathname), eligible, 'SPA/document boundary mismatch: ' + file);
  const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i)?.[0];
  const {document} = parseHTML('<html>' + head + '<body></body></html>');
  const tags = document.head.querySelectorAll('script[src*="adsbygoogle.js"]');
  assert.equal(tags.length, Number(eligible), file);
  const accounts = document.head.querySelectorAll('meta[name="google-adsense-account"]');
  assert.ok(accounts.length <= 1, file);
  if (accounts.length) {
    assert.equal(accounts[0].getAttribute('content'), expectedClient, file);
    metadata++;
  }
  if (!eligible) continue;
  assert.equal(tags[0].getAttribute('src'), expectedSrc, file);
  assert.ok(tags[0].hasAttribute('async'), file);
  assert.equal(tags[0].getAttribute('crossorigin'), 'anonymous', file);
  assert.doesNotMatch(html, /<input\b[^>]*\btype\s*=\s*["']?(?:range|number)\b|data-range-submit/i, file);
  total++;
}
assert.equal(seen.size, sitemap.size);
assert.deepEqual(counts, {content:469, information:16, tools:36, interactive:84, 'facility-note':39, unlisted:186});
assert.equal(metadata, 308);
const home = read('index.html'), policy = read('privacy/index.html');
assert.equal(render('index.html', home.replace(tag, tag + '\n' + tag)) === home, true);
assert.equal(render('privacy/index.html', policy.replace('</head>', tag + '\n</head>')) === policy, true);
assert.equal(render('index.html', home.replace('</head>', '<meta name="robots" content="noindex"></head>')).includes(tag), false);
assert.throws(() => render('index.html', home.replace(expectedSrc, expectedSrc.replace('9189957764761115', '0000000000000000'))), /Unexpected AdSense/);
for (const lang of ['ko','en','ja','zh-TW']) {
  const text = JSON.parse(read('i18n/' + lang + '/common.json'))['privacy.s5.li2'];
  const page = read((lang === 'ko' ? '' : lang.toLowerCase() + '/') + 'privacy/index.html');
  assert.ok(text.includes('AdSense') && text.includes('IP') && page.includes(text), lang);
}
assert.doesNotMatch(read('js/privacy-controls.js'), /adsbygoogle|ad_(?:storage|personalization|user_data):'granted'/);
console.log('AdSense PASS: ' + total + ' eligible, ' + (seen.size-total) + ' excluded, ' + counts.unlisted + ' unlisted, ' + metadata + ' publisher meta tags, ' + seen.size + ' route checks.');
