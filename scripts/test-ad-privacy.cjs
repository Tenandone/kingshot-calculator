'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {parseHTML} = require('linkedom');
const code = fs.readFileSync(path.resolve(__dirname, '../js/privacy-controls.js'), 'utf8');

function open(route, ads, region, ok = true) {
  const {document} = parseHTML('<html><head>' + (ads ? '<script src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script>' : '') + '</head><body><main></main><footer></footer></body></html>');
  let requests = 0, checks = 0;
  const root = {
    document, location:new URL(route,'https://kingshotdata.kr'),
    localStorage:{getItem:()=>null},
    addEventListener(){},
    googlefc:{
      callbackQueue:{push(item){ checks++; item.CONSENT_API_READY(); }},
      showRevocationMessage(){ requests++; }
    },
    __tcfapi(command,version,callback) {
      assert.equal(command,'addEventListener');
      assert.equal(version,0);
      callback({gdprApplies:region,eventStatus:'tcloaded'}, ok);
    }
  };
  const context = {window:root,URLSearchParams};
  vm.runInNewContext(code,context);
  vm.runInNewContext(code,context);
  assert.equal(document.querySelectorAll('.kd-privacy-settings[type="button"]').length,1);
  return {document,root,requests:()=>requests,checks:()=>checks};
}

for (const locale of ['/','/en/','/ja/','/zh-tw/']) {
  const excluded = open(locale+'privacy/', false, true);
  assert.equal(excluded.document.querySelectorAll('[data-kd-google-settings]').length,1);
  assert.equal(excluded.document.querySelector('[data-kd-google-settings]').getAttribute('href'),locale+'?privacy=google');
  assert.equal(excluded.document.querySelectorAll('script').length,0);
  assert.equal(excluded.checks(),0);
  const ordinary = open(locale,true,true);
  assert.equal(ordinary.document.querySelector('[data-kd-google-settings],[data-kd-google-review]'),null);
  const home = open(locale+'?privacy=google',true,true);
  assert.equal(home.requests(),0);
  const button = home.document.querySelector('[data-kd-google-review]');
  assert.ok(!button.hidden);
  button.click();
  assert.equal(home.requests(),1);
  assert.equal(home.root.KD_PRIVACY.status().consent,'unset');
  for (const [region, ok] of [[false,true],[undefined,true],[true,false]]) {
    const test = open(locale+'?privacy=google',true,region,ok);
    const action = test.document.querySelector('[data-kd-google-review]');
    assert.ok(action.hidden);
    action.click();
    assert.equal(test.requests(),0);
  }
}
console.log('Ad privacy: 4 locales; no loader on excluded pages, no automatic revocation, explicit action only with an applicable Google TCF response.');
