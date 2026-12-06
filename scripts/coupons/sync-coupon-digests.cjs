'use strict';
// Called by the scheduled job only after coupon tests and path validation.
// No other protected file, URL, or baseline metadata can be refreshed here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {BASELINE_FILE,ROOT,readJson,normalize,sha256,resolveInside} = require('../published-integrity');
function update(baseline, files) {
  const entries = [['data/coupons.json',2,'coupons'],['data/coupon-candidates.json',1,'candidates']];
  const next = structuredClone(baseline);
  let checked;
  for(const [file,version,field] of entries) {
    const data = JSON.parse(files[file]);
    assert.equal(data.schemaVersion,version);
    assert(Array.isArray(data[field]));
    assert(Number.isFinite(Date.parse(data.lastCheckedAt)));
    if(checked)assert.equal(checked,data.lastCheckedAt);
    checked=data.lastCheckedAt;
    const matches = next.files.filter(item=>item.path===file);
    assert.equal(matches.length,1);
    matches[0].sha256 = sha256(normalize(files[file]));
  }
  return next;
}
if(require.main===module) {
  const read=file=>fs.readFileSync(resolveInside(ROOT,file),'utf8');
  const original=readJson(BASELINE_FILE);
  const next=update(original,{
    'data/coupons.json':read('data/coupons.json'),
    'data/coupon-candidates.json':read('data/coupon-candidates.json')
  });
  if(JSON.stringify(next)!==JSON.stringify(original))fs.writeFileSync(BASELINE_FILE,JSON.stringify(next,null,2)+'\n');
}
module.exports = {update};
