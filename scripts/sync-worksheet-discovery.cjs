'use strict';
const fs = require('node:fs');
const {languages,copy} = require('../js/scoped-calculators');
const home = [
  ['범위 제한','건물 자원 · 훈련 시간 · 영웅 장비 재료','건물은 검증된 일반 단계만, 훈련과 영웅 장비는 직접 입력한 값만 계산합니다. 새 결과는 저장하지 않습니다.'],
  ['Limited scope','Building resources, training time and hero gear','Only checked building stages are included. Training and gear use your own inputs. New results are not saved.'],
  ['範囲限定','建物資源・訓練時間・英雄装備素材','建物は検証済みの通常段階、訓練と英雄装備は入力値のみを計算します。新しい結果は保存しません。'],
  ['限定範圍','建築資源、訓練時間與英雄裝備材料','建築僅計算已核實的一般階段。訓練與英雄裝備使用自行輸入的數值。結果不會另存。']
];
function edit(file, change) {
  const old=fs.readFileSync(file,'utf8'), next=change(old);
  if(old!==next)fs.writeFileSync(file,next);
}
for(const [i,lang] of languages.entries()) {
  const [label,title,summary]=home[i];
  edit((lang==='ko'?'':lang+'/')+'index.html',source=>source.replace(/<details class="hub-disclosure hub-paused-tools">[\s\S]*?<\/details>/,block=>block
    .replace(/<summary>.*?<\/summary><p>.*?<\/p>/,'<summary>'+title+'</summary><p>'+summary+'</p>')
    .replace(/<small>.*?<\/small>/g,'<small>'+label+'</small>')
    .replaceAll('data-calculation-state="paused"','data-calculation-state="scoped"')));
  for(const folder of ['catalog','ui/navigation','ui/search']){
    edit('data/'+folder+'/'+lang+'.json',text=>{
      const model=JSON.parse(text),rows=Array.isArray(model)?model:model.entries;
      for(const [kind,values] of Object.entries(copy)){
        const row=rows.find(r=>r.url?.endsWith('/calc-'+kind+'/'));
        if(!row)throw Error('Missing tool '+kind+' in '+folder+'/'+lang);
        row.description=values[i][1];
      }
      return JSON.stringify(model,null,text.startsWith('[\n')||text.startsWith('[\r\n')?2:0)+(text.endsWith('\n')?'\n':'');
    });
  }
}
