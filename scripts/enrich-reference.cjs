'use strict';
// Project only reviewed fields. The source tables, URL set, locale flags and filter stay intact.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {parseHTML} = require('linkedom');
const {withTerms} = require('./external/page.cjs');
const root = path.resolve(__dirname,'..');
const copy = {
  ko: ['거장 8명 친밀도 비교','거장','합계','각 거장의 표에서 레벨 2~5에 표시된 친밀도 네 칸을 더했습니다. 이미 3단계라면 4와 5만 더하세요. 레벨 0이나 1의 시작 비용, 문장과 승급 재료는 제외했습니다. 같은 합계라도 효과가 다르므로 이름을 눌러 목표 스킬을 확인하세요.','성장 플래너 · 건물과 연구의 선행 조건 및 남은 비용','레벨 2~5의 친밀도와 스킬별 단계표를 확인하세요.'],
  en: ['Compare affinity for eight Masters','Master','Sum','The sum covers the affinity entries for levels 2–5 in each linked table. Already at level 3? Add only rows 4 and 5. Starting costs at level 0 or 1, emblems and advancement materials are excluded. Open a name to compare skill effects before spending.','Growth planner · prerequisites and remaining building and research costs','Check affinity at levels 2–5 and the individual skill tables.'],
  ja: ['マスター8人の親密度比較','マスター','合計','各表のレベル2〜5の親密度を合計しました。すでにレベル3なら4と5だけを足してください。レベル0・1の初期費用、エンブレム、昇格素材は含みません。名前を選ぶとスキルの効果を確認できます。','育成プラン · 建築と研究の前提条件と残りの費用','レベル2〜5の親密度と各スキルの段階表を確認できます。'],
  'zh-tw': ['八位大師的好感度比較','大師','合計','合計取自各表第 2 至 5 級的好感度欄。若目前已達第 3 級，只需加總第 4、5 級。此處不含第 0 或 1 級的起始費用、徽章及晉升材料。點選姓名可核對技能效果，再決定資源分配。','成長規劃 · 建築與研究的前置條件及剩餘費用','查看第 2 至 5 級好感度與各項技能的階段表。']
};
const ids = ['aena','cassia','guinevere','isnor','pan','roman','valora','wilson'];
function entry(html) {
  const d=parseHTML(html).document;
  const rows=[...d.querySelector('main table').querySelectorAll('tbody tr')];
  const values=[2,3,4,5].map(level=>{
    const match=rows.filter(r=>r.children[0].textContent.trim()===String(level));
    assert.equal(match.length,1,'Expected a single affinity row for '+level);
    const raw=match[0].children[1].textContent.trim();
    assert(/^\d+$/.test(raw),'Missing affinity value at '+level);
    return Number(raw);
  });
  return {name:d.querySelector('h1').textContent.trim(),values,sum:values.reduce((a,b)=>a+b)};
}
function metadata(s,kind,value) {
  const escaped=value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
  if(kind==='title') s=s.replace(/<title>[^<]*<\/title>/i,'<title>'+escaped+'</title>');
  return s.replace(/<meta\b[^>]*>/gi,tag=>new RegExp('(?:property|name)="(?:og:|twitter:)?'+kind+'"').test(tag)?tag.replace(/content="[^"]*"/,'content="'+escaped+'"'):tag);
}
function build({check=false}={}) {
  const changes=new Map();
  function edit(file,fn){
    const dest=path.join(root,file,'index.html');
    const old=fs.readFileSync(dest,'utf8'),next=withTerms(fn(old),file.split('/')[0]);
    if(old!==next)changes.set(dest,next);
  }
  const facts=new Map();
  for(const [lang,[heading,who,total,note,planner,description]] of Object.entries(copy)){
    for(const route of ['alliance/tech','events/calendar'])edit(lang+'/'+route,s=>s);
    const list=lang+'/masters/';
    const body=[];
    for(const id of ids)edit(list+id,s=>{
      const {name,values,sum}=entry(s);
      if(facts.has(id))assert.deepEqual(values,facts.get(id),lang+'/'+id+' disagrees with the other affinity tables');
      facts.set(id,values);
      body.push('<tr><th scope="row"><a href="/'+list+id+'/">'+name+'</a></th>'+values.map(n=>'<td>'+n+'</td>').join('')+'<td><strong>'+sum+'</strong></td></tr>');
      if(['pan','roman','valora'].includes(id))return s;
      return metadata(s,'description',name+' · '+description+' '+values.join(' + ')+' = '+sum+'.');
    });
    edit(list,s=>{
      const table='<section data-affinity-comparison><h2>'+heading+'</h2><p>'+note+'</p><div class="kx-scroll" tabindex="0" role="region" aria-label="'+heading+'"><table class="kx-table"><thead><tr>'+[who,'Lv. 2','Lv. 3','Lv. 4','Lv. 5',total].map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody></table></div></section>';
      s=s.replace(/<section data-affinity-comparison>[\s\S]*?<\/section>/,'');
      assert(s.includes('</main>'));
      s=s.replace('</main>',table+'</main>');
      return metadata(metadata(s,'title',heading+' | KingshotData'), 'description',heading+' · '+note);
    });
    const prefix=lang==='ko'?'':lang+'/';
    edit(prefix+'calculator',s=>{
      const anchor='<li data-planner-link><a href="/'+prefix+'growth-planner/">'+planner+'</a></li>';
      s=s.replace(/<li data-planner-link>.*?<\/li>/,'');
      const updated=s.replace(/(href="[^"]*\/calc-hero-gear\/">[^<]+<\/a><\/li>)/,'$1'+anchor);
      assert(updated.includes(anchor),'Calculator links missing for '+lang);
      return updated;
    });
  }
  for(const id of fs.readdirSync(path.join(root,'zh-tw/hero'),{withFileTypes:true}).filter(x=>x.isDirectory())){
    edit('zh-tw/hero/'+id.name,s=>{
      const name=parseHTML(s).document.querySelector('h1').textContent.trim();
      if(!/^[A-Za-z -]+$/.test(name))return s;
      return metadata(s,'title',name+' 英雄技能與成長資料 | KingshotData');
    });
  }
  for(const [slug,name] of [['pet-notebook','Growth Manual (Notebook)'],['pet-supplement','Nutrient Potion (Supplement)']]){
    edit('en/items/'+slug,s=>metadata(s,'description',name+' for pet breakthroughs. Open the growth table for your pet and check the material column at the target stage.'));
  }
  if(check)assert.equal(changes.size,0,'Run node scripts/enrich-reference.cjs after updating the published tables');
  else for(const [file,s] of changes)fs.writeFileSync(file,s);
  return changes.size;
}
module.exports={entry,build};
if(require.main===module)console.log('Reference pages changed:',build({check:process.argv.includes('--check')}));
