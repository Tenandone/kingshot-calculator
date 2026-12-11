'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {building,training,gear,render,languages} = require('../js/scoped-calculators');
const data = require('../data/buildings-calc.json');
const records = require('../data/primary-verified-fields.json');
const proof = Object.fromEntries(records.filter(r=>r.status==='VERIFIED').map(r=>[r.file+'|'+r.field,r]));
const check = require('../js/calculation-proof').create(proof,{});
assert.deepEqual(building(data,check,0,1,3),[0,985,0,0,66]);
assert.deepEqual(building(data,check,1,1,2),[0,90,0,0]);
assert.equal(building(data,check,8,11,12),null);
assert.equal(building(data,check,7,1,2),null);
assert.equal(building(data,check,0,1,31),null);
assert.equal(building(data,check,0,1,1),null);
assert.equal(building(data,null,0,1,2),null);
let ranges = 0;
for (const i of [0,1,2,3,4,5,6,8]) for (let from=1;from<30;from++) for(let to=from+1;to<=30;to++) {
  const result = building(data,check,i,from,to);
  if (i===8 && from<12 && to>=12) {assert.equal(result,null);continue;}
  const expected = [2,3,4,5].map(c=>data.buildings[i].table.slice(from+1,to+1).reduce((sum,row)=>sum+row[c],0));
  assert.deepEqual(result?.slice(0,4),expected);
  ranges++;
}
for(const mutate of [b=>b.table[2][3]++,b=>b.table[2][0]++,b=>b.slug='academy',b=>b.table[0].reverse()]){
  const changed=structuredClone(data);
  mutate(changed.buildings[0]);
  assert.equal(building(changed,check,0,1,2),null);
}
delete proof['data/buildings-calc.json|buildings.0.table.2.3'].source;
assert.equal(building(data,check,0,1,2),null);
assert.deepEqual(training(100,150,6),[2,200,60]);
assert.deepEqual(training(100,150,1),[0,0,60]);
assert.deepEqual(gear(8,3,6),[24,18]);
assert.deepEqual(gear(8,3,26),[24,0]);
for(const bad of [0,-1,1.5,Infinity,NaN,null,'',Number.MAX_SAFE_INTEGER+1]) {
  assert.equal(training(10,bad,6),null);
  assert.equal(gear(8,bad,2),null);
}
for(const l of languages)for(const k of ['building','training','hero-gear'])assert.match(render(k,l),/<output aria-live="polite"/);
console.log('Verified '+ranges+' building ranges, missing evidence and invalid inputs, batch and gear arithmetic, four languages.');

async function checkCompletions() {
  const calls = [];
  const window = {
    KD_METRICS: {emit: (name,params) => calls.push([name,{...params}])},
    KD_PROOF: {field: () => true},
    fetch: async () => ({ok:true,json:async () => data})
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/scoped-calculators'),'utf8'),{window,document:{}});
  function worksheet(kind,values) {
    const handlers = {}, output = {dataset:{}};
    const form = {
      isConnected:true, querySelector:()=>output, querySelectorAll:()=>values.map(value=>({value})),
      addEventListener:(type,fn)=>{handlers[type]=fn;}
    };
    window.KD_SCOPED.mount({querySelector:()=>form},kind,'ko');
    return {form,output,edit:handlers.input,reset:handlers.reset,submit:(isTrusted=true)=>handlers.submit({isTrusted,preventDefault(){}})};
  }
  for (const [kind,values] of [['building',[0,1,3]],['training',[100,150,6]],['hero-gear',[8,3,6]]]) {
    const sheet = worksheet(kind,values);
    await sheet.submit();
    assert.deepEqual(calls.splice(0),[['calculator_complete',{calculator:kind}]]);
    if(kind==='training')assert.equal(sheet.output.dataset.kdCalculatorResult,undefined,'Time-budget worksheet has no sponsor result');
    else assert.equal(sheet.output.dataset.kdCalculatorValid,'true');
    values[1] = 0;
    sheet.edit();
    await sheet.submit();
    assert.deepEqual(calls,[]);
    if(kind!=='training')assert.equal(sheet.output.dataset.kdCalculatorValid,'false');
  }
  const sheet = worksheet('building',[0,1,3]);
  const stale = sheet.submit();
  sheet.edit();
  await stale;
  assert.deepEqual(calls,[]);
  await Promise.all([sheet.submit(),sheet.submit()]);
  assert.deepEqual(calls.splice(0),[['calculator_complete',{calculator:'building'}]]);
  const left = sheet.submit();
  sheet.form.isConnected=false;
  await left;
  sheet.form.isConnected=true;
  window.fetch = async () => { throw Error('offline'); };
  await sheet.submit();
  assert.deepEqual(calls,[]);
  delete window.KD_METRICS;
  const offline = worksheet('hero-gear',[8,3,6]);
  await offline.submit();
  assert.match(offline.output.textContent,/24/);
  assert.equal(offline.output.dataset.kdCalculatorShortage,'true');
  offline.reset();
  assert.equal(offline.output.dataset.kdCalculatorValid,'false');
  await offline.submit(false);
  assert.equal(offline.output.dataset.kdCalculatorValid,'false','Untrusted programmatic calculation does not reveal a sponsor');
  const covered = worksheet('hero-gear',[8,3,24]);
  await covered.submit();
  assert.equal(covered.output.dataset.kdCalculatorShortage,'false','Sufficient inventory suppresses a sponsor');
  const buildingSheet = worksheet('building',[0,1,3]);
  await buildingSheet.submit();
  assert.equal(buildingSheet.output.dataset.kdCalculatorValid,'false','Failed data load cannot reveal a sponsor');
  console.log('Verified type-only completion once per successful result, no invalid, stale, disconnected or failed fetch events, and metrics-free operation.');
}
checkCompletions().catch(error=>{console.error(error);process.exitCode=1;});
