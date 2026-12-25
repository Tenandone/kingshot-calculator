'use strict';

// Verification only. A publisher meta tag must never bootstrap ad serving.
// Re-enabling advertising needs an approved account and a validated CMP rollout.
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, fileForUrl, listSitemapUrls } = require('./published-integrity');
const client = 'ca-pub-9189957764761115';
const src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client;
const tag = '<script async src="' + src + '" crossorigin="anonymous"></script>';
const sitemap = new Map(listSitemapUrls(fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8'))
  .map(url => [path.relative(ROOT, fileForUrl(ROOT, url)).split(path.sep).join('/'), url]));

function scope(relative, html) {
  const url = sitemap.get(relative);
  if (!url) return 'unlisted';
  const route = new URL(url).pathname.replace(/^\/(?:(?:ko|en|ja|zh-tw)\/)?/, '');
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
  const canonical = head.match(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']+)["']/i)?.[1];
  if (canonical !== url || /<meta\b[^>]*(?:\bnoindex\b|http-equiv=["']refresh["'])/i.test(head)) return 'noncanonical';
  if (/^(?:about|privacy|contact|terms)\//.test(route)) return 'information';
  if (/^(?:calculator|calc-[^/]+|growth-planner|waracademy)\//.test(route)) return 'tools';
  // Include articles only where no calculator controls or cost-range actions
  // share the document. Search fields and reading filters are not calculators.
  if (/<input\b[^>]*\btype\s*=\s*["']?(?:number|range)\b|\bdata-range-submit\b/i.test(html)) return 'interactive';
  if (/^buildings\//.test(route) && route !== 'buildings/' && !/<table\b/i.test(html)) return 'facility-note';
  if (route && !/^(?:buildings|guides|heroes|hero|events|items|research|pet|database|masters|alliance)\//.test(route)) return 'unreviewed';
  return 'content';
}

function render(relative, html) {
  // Normalize only our own tag. A foreign or modified publisher must be reviewed.
  const stripped = html.replaceAll(tag + '\r\n', '').replaceAll(tag + '\n', '').replaceAll(tag, '');
  if (/<script\b[^>]*\bsrc\s*=\s*["'][^"']*adsbygoogle\.js/i.test(stripped))
    throw new Error('Unexpected AdSense script in ' + relative);
  const publisher = '<meta name="google-adsense-account" content="'+client+'">';
  const declarations=stripped.match(/<meta\b[^>]*name=["']google-adsense-account["'][^>]*>/gi)||[];
  if (declarations.length>1 || declarations.some(t=>t!==publisher)) throw Error('Unexpected AdSense publisher in '+relative);
  const reason = scope(relative, stripped);
  if (reason === 'unlisted') return stripped;
  // Expire the pre-boundary routers on both sides of a document transition.
  const routed = stripped.replace(/(\/js\/(?:app|guide-reader)\.js\?v=)ks-ui16-tw-20261012(?=["'])/g, '$1ks-ads-20261206');
  if (reason !== 'content' || declarations.length) return routed;
  const newline = html.includes('\r\n') ? '\r\n' : '\n';
  return routed.replace(/<\/head>/i, end => publisher + newline + end);
}

function sync(write) {
  const counts = {}, changes = [];
  const protectedHtml = require('./published-baseline.json').files.filter(item => item.kind === 'html');
  for (const {path: relative} of protectedHtml) {
    const file = path.join(ROOT, relative), original = fs.readFileSync(file, 'utf8');
    const reason = scope(relative, original), result = render(relative, original);
    counts[reason] = (counts[reason] || 0) + 1;
    if (result !== original) changes.push({file, result});
  }
  if (write) for (const {file, result} of changes) fs.writeFileSync(file, result);
  console.log('AdSense head: ' + JSON.stringify(counts) + ', ' + (write ? 'updated ' : 'drift ') + changes.length);
  if (!write && changes.length) throw new Error('Run npm run refresh:adsense and review changes: ' + changes[0].file);
}

module.exports = {client, src, tag, sitemap, scope, render};
if (require.main === module) sync(process.argv.includes('--write'));
