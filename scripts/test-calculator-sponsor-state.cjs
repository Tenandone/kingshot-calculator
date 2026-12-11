'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {parseHTML} = require('linkedom');
const source = fs.readFileSync(require.resolve('../js/calculator-workbench'), 'utf8');

function fixture(kind) {
  const {document, CustomEvent} = parseHTML('<html><head></head><body><main id="content"><div id="'+kind+'-calc"><input id="amount" type="number" value="1">'+(kind==='pet'?'<select><option value="graywolf" selected>Gray Wolf</option></select>':'')+'<button type="button">Calculate</button></div><section class="calc-workbench" data-calc-context="'+kind+'"><div id="calc-inventory"></div></section></main></body></html>');
  const listeners = new Map(), captures = new Map(), states = [];
  document.addEventListener = (type, fn) => {if (!captures.has(type)) captures.set(type, []);captures.get(type).push(fn);};
  const window = {
    KD_HUB:{lang:()=> 'ko',esc:value=>String(value)},
    addEventListener(type, fn) {if (!listeners.has(type)) listeners.set(type, []);listeners.get(type).push(fn);},
    dispatchEvent(event) {
      if (event.type === 'kd:calculator-result') states.push({...event.detail});
      for (const fn of listeners.get(event.type)||[]) fn(event);
    }
  };
  vm.runInNewContext(source,{window,document,location:{pathname:'/calc-'+kind+'/'},CustomEvent,
    MutationObserver:class {observe(){}},setTimeout,clearTimeout});
  const host = document.getElementById('calc-inventory');
  function capture(type, target, isTrusted=true) {for (const fn of captures.get(type)||[]) fn({type,target,isTrusted});}
  function calculate(resources=[{key:'material',label:'Material',required:20}]) {
    window.dispatchEvent(new CustomEvent('kd:calculated',{detail:{kind,start:0,target:1,resources}}));
  }
  return {window, document, host, states, calculate, capture, CustomEvent};
}

for (const kind of ['charm','gear','pet']) {
  const f=fixture(kind), input=f.document.getElementById('amount');
  f.calculate();
  assert.equal(f.host.dataset.kdCalculatorValid,'false',kind+': initial automatic calculation does not advertise');
  f.capture('input',input,false);
  f.calculate();
  assert.equal(f.host.dataset.kdCalculatorValid,'false',kind+': script events cannot simulate user calculation');
  f.capture('input',input);
  f.calculate();
  assert.equal(f.host.dataset.kdCalculatorResult,kind);
  assert.equal(f.host.dataset.kdCalculatorValid,'true');
  assert.equal(f.host.dataset.kdCalculatorShortage,'true');

  f.host.querySelector('#owned-0').value='20';
  f.host.oninput();
  assert.equal(f.host.dataset.kdCalculatorValid,'true');
  assert.equal(f.host.dataset.kdCalculatorShortage,'false',kind+': covered inventory suppresses the placement');
  f.host.querySelector('#owned-0').value='';
  f.host.oninput();
  assert.equal(f.host.dataset.kdCalculatorValid,'false',kind+': empty inventory cannot advertise');
  f.host.querySelector('#owned-0').value='-1';
  f.host.oninput();
  assert.equal(f.host.dataset.kdCalculatorValid,'false',kind+': negative inventory cannot advertise');
  f.host.querySelector('#owned-0').value='1.5';
  f.host.oninput();
  assert.equal(f.host.dataset.kdCalculatorValid,'false',kind+': fractional integer inventory cannot advertise');
  f.host.querySelector('#owned-0').value='0';
  f.host.oninput();
  assert.equal(f.host.dataset.kdCalculatorValid,'true');

  input.value='-4';
  f.capture('input',input);
  input.value='1'; // The legacy calculator may clamp a bad value; that attempt remains ineligible.
  f.calculate();
  assert.equal(f.host.dataset.kdCalculatorValid,'false',kind+': invalid input cannot become an eligible result through clamping');
  f.capture('change',input);
  f.calculate();
  assert.equal(f.host.dataset.kdCalculatorValid,'true');
  f.capture('input',input);
  assert.equal(f.host.dataset.kdCalculatorValid,'false',kind+': editing invalidates the old result immediately');
  f.calculate();
  f.window.dispatchEvent(new f.CustomEvent('kd:calculator-reset',{detail:{calculator:kind}}));
  assert.equal(f.host.dataset.kdCalculatorValid,'false');
  assert.equal(f.host.children.length,0,kind+': reset clears inventory and sponsor anchor state');
  f.calculate([{key:'material',label:'Material',required:NaN}]);
  assert.equal(f.host.dataset.kdCalculatorValid,'false');
  f.calculate([{key:'material',label:'Material',required:0}]);
  assert.equal(f.host.dataset.kdCalculatorValid,'false');
  f.calculate([{key:'material',label:'Material',required:20},{key:'bad',label:'Bad',required:-1}]);
  assert.equal(f.host.dataset.kdCalculatorValid,'false');
  f.calculate();
  f.calculate();
  assert.equal(f.document.querySelectorAll('[data-kd-calculator-result]').length,1,kind+': recalculation reuses one anchor');

  for(const state of f.states) {
    assert.deepEqual(Object.keys(state).sort(),['calculator','hasShortage','valid']);
    assert.equal(state.calculator,kind);
    assert.equal(typeof state.valid,'boolean');
    assert.equal(typeof state.hasShortage,'boolean');
  }
  for (const file of ['charm','gear','pet']) {
    assert.match(fs.readFileSync(require.resolve('../js/'+file+'-calculator'),'utf8'),new RegExp("kd:calculator-reset.*calculator:'"+file+"'"));
  }
}
console.log('Calculator sponsor state: 3 live calculators, initial suppression, trusted interaction, shortage, invalid inputs, reset, deduplication and quantity-free lifecycle passed.');
