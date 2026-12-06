'use strict';
// Refresh the retained catalog model and the matching Pages articles together.
// Run node scripts/enrich-items.cjs --check to detect drift without writing.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const V=require('../js/ui/equipment-pets-items-view');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const json=file=>JSON.parse(read(file));
const data=json('data/pet-upgrade.json');
const records=json('data/primary-verified-fields.json').filter(r=>r.status==='VERIFIED'&&r.source&&r.verified_at);
const proof=require('../js/calculation-proof').create(Object.fromEntries(records.map(r=>[r.file+'|'+r.field,r])),json('data/calculation-layout.json'));
const species=[['graywolf','common'],['giant-rhino','SSR']];
const keys={'pet-food':'food','pet-notebook':'notebook','pet-supplement':'supplement','pet-promotion-medal':'medal'};
const copy={
 ko:{
  stage:'구간',level:'레벨업',break:'돌파',guide:'사용 전 확인할 점',
  food:'먹이는 이미 도달한 레벨 다음부터 목표 레벨까지 더합니다. 아래 수치는 각 구간에만 드는 먹이입니다. 구간 사이의 돌파 재료는 별도로 준비하세요.',
  notebook:'같은 레벨이라도 펫에 따라 필요한 수첩이 다릅니다. 목표 레벨에 도달만 한다면 그 레벨의 돌파 비용은 빼세요.',
  supplement:'보충제가 필요한 첫 돌파와 그 이후 수량을 비교하세요. 표는 한 번의 돌파 비용입니다. 앞 단계에서 이미 쓴 보충제는 다시 더하지 않습니다.',
  medal:'메달이 필요한 돌파만 비교했습니다. 50레벨 돌파 이후에는 두 펫의 성장표 길이가 달라집니다. 회색늑대의 표를 다른 펫에 연장 적용하지 마세요.',
  note:'각 열은 해당 펫의 성장표에 근거합니다. — 표시는 해당 펫의 표에 없는 단계입니다. 패치 후 게임 화면과 다르면 게임의 요구량을 우선하세요.',
  purpose:['대상 건물과 전쟁아카데미 성장에 사용합니다. 순금 조각과 담금질된 순금은 각각 별도의 재료입니다.','조건을 충족한 영웅 장비의 제련 숙련을 올립니다. 강화 경험치나 전용무기 부속품은 망치를 대신할 수 없습니다.'],
  truegold:'도시센터에서 다음 단계에 필요한 선행 건물을 먼저 적으세요. 각 건물의 현재 단계 다음 행부터 목표 행까지 순금 열만 합산합니다. 여러 건물이 같은 선행 건물을 요구하면 그 건물은 가장 높은 목표까지 한 번만 더하고, 마지막에 미사용 순금을 뺍니다.',
  'truegold-dust':'같은 연구를 연속으로 올릴 때는 각 단계의 순금 조각 비용을 합산합니다. 교환 전에 보유 조각을 먼저 빼고, 게임의 현재 교환 비율과 남은 교환 횟수를 확인하세요. 교환에 쓸 순금을 건물 예산에도 잡으면 같은 재료를 두 번 계산하게 됩니다.',
  'mythic-general-hero-shard':'영웅을 이미 보유했다면 해금 비용을 제외합니다. 현재 성급에서 끝낸 티어를 건너뛰고 목표 티어까지 더한 뒤, 해당 영웅의 전용 조각부터 빼세요. 공용 조각을 쓸 수 있는 영웅인지 확인하고, 여러 영웅이 같은 공용 조각 잔액을 나눠 쓰도록 계획하세요.',
  forgehammers:'두 부위를 비교할 때는 강화 레벨이 아닌 현재 제련 숙련과 다음 단계의 망치 수량을 각각 적으세요. 한 부위를 먼저 올린 뒤 남은 망치로 두 번째 부위까지 가능한지 확인하면 같은 재고를 두 번 빼는 실수를 피할 수 있습니다.',
  'transfer-passes':'희망 왕국에서 실제로 이전할 수 있는지와 신청 기간을 먼저 확인하세요. 화면에 표시된 필요량에서 보관함의 이전권을 뺀 뒤에만 상점 구매를 검토하세요. 대상 왕국을 바꾸거나 다음 회차로 미룬 경우 이전 견적을 재사용하지 마세요.'
 },
 en:{
  stage:'Stage',level:'Level up',break:'Breakthrough',guide:'Before spending',
  food:'Count food from the level after your current level through the target. Each row covers just that interval. Budget separately for breakthroughs between intervals.',
  notebook:'Manual costs differ by pet even at the same level. If you only need to reach a level, leave out the breakthrough at that level.',
  supplement:'Compare the first breakthrough that needs potions with the later ones. Each row covers one breakthrough. Omit steps you already paid for.',
  medal:'Only breakthroughs that use medallions are listed. The two tables have different limits after the level 50 breakthrough. Do not extrapolate the Gray Wolf costs to other pets.',
  note:'Each column uses the named pet’s growth table. A dash marks a stage outside that table. Check the in-game cost if a patch changes the requirements.',
  purpose:['Used for eligible buildings and War Academy progression. Keep Truegold Dust and Tempered Truegold in separate balances.','Raises Mastery Forging on eligible hero gear. Enhancement XP and exclusive gear components cannot replace hammers.'],
  truegold:'Start with the prerequisites for your next Town Center stage. For each building, add the Truegold column from the next stage through the target. If two upgrades share a prerequisite, count it once through the higher target. Subtract your unspent balance once at the end.',
  'truegold-dust':'For consecutive research upgrades, add the Dust cost of each remaining step. Deduct stored Dust before checking the live exchange rate and remaining exchanges. Reserve the Truegold you plan to exchange so it cannot also fund building upgrades.',
  'mythic-general-hero-shard':'For an owned hero, skip the unlock cost and completed tiers. Sum the remaining tiers through your target, then subtract that hero’s own shards first. Confirm the hero accepts general shards and reserve only the shortfall from the pool shared by all eligible heroes.',
  forgehammers:'For two pieces, write down each current Mastery Forging level and the hammer cost of its next step. The enhancement level tracks a separate progression. After funding the first piece, compare only the remaining hammers with the second cost.',
  'transfer-passes':'Check the target kingdom’s entry conditions and application window first. Subtract passes already in your bag from the live quote before considering a shop offer. Request a fresh quote if you change kingdoms or wait for another transfer window.'
 },
 ja:{
  stage:'区間',level:'レベル上げ',break:'突破',guide:'使用前の確認',
  food:'現在の次のレベルから目標までの餌を合計します。各行はその区間だけの消費量です。区間の間の突破素材は別に用意してください。',
  notebook:'同じレベルでもペットごとに必要冊数が異なります。目標レベルに到達するだけなら、そのレベルでの突破分は除きます。',
  supplement:'薬剤が必要になる最初の突破とその後を比較できます。各行は突破1回分です。すでに支払った段階は除きます。',
  medal:'メダルを使う突破だけを比較します。レベル50の突破以降は成長表の範囲が異なります。灰色オオカミの費用を他のペットに当てはめないでください。',
  note:'各列は該当ペットの成長表に基づきます。— は表にない段階です。更新後に差がある場合はゲーム内の必要量を優先してください。',
  purpose:['対象の建物や戦争学院の育成に使います。黄金微粒子と焼き入れした黄金は別に管理します。','対象の英雄装備の熟練鍛造に使います。強化経験値や専用パーツでは代用できません。'],
  truegold:'タウンセンターの次の段階に必要な前提建物を洗い出します。各建物で現在の次の段階から目標まで黄金の列だけを加算します。前提が重複したら高い方の目標まで一度だけ数え、最後に未使用の黄金を差し引きます。',
  'truegold-dust':'連続して研究する場合は残りの各段階の微粒子を合計します。手持ち分を差し引いてから交換比率と残り回数を確認しましょう。交換に回す黄金は建物用の予算から除きます。',
  'mythic-general-hero-shard':'所持済みの英雄は解放費用と完了した段階を除きます。目標までの合計からまず専用の欠片を引きます。共通の欠片を使えるか確認し、他の英雄と共有する残高から不足分だけを確保します。',
  forgehammers:'2部位を比較するときは、各部位の現在の熟練鍛造レベルと次段階のハンマー数を記録します。通常の強化レベルとは別です。先に鍛造する部位の費用を引いた残りで、次の部位も鍛造できるか判断します。',
  'transfer-passes':'移転先の受け入れ条件と申請期間を先に確認します。画面の必要枚数から所持分を引いてから購入を検討しましょう。移転先や開催回が変わったら、必要枚数をもう一度確認します。'
 },
 'zh-tw':{
  stage:'區間',level:'升級',break:'突破',guide:'使用前先確認',
  food:'從目前等級的下一級算到目標等級。每列只計算該區間的飼料，區間之間的突破材料要另備。',
  notebook:'相同等級的不同寵物可能需要不同數量的手冊。若只要達到目標等級，請排除該等級的突破費用。',
  supplement:'比較首次需要藥劑的突破和後續階段。每列是單次突破的用量，已完成的階段不用重算。',
  medal:'表中只列出需要獎牌的突破。50 級突破後兩張成長表的範圍不同，請勿將灰狼的費用直接套用至其他寵物。',
  note:'各欄取自對應寵物的成長表。— 表示該表沒有這個階段。改版後若有差異，請以遊戲內需求為準。',
  purpose:['用於符合條件的建築與戰爭學院成長。真金粉塵和淬鍊真金請分開計算。','用於提升符合條件的英雄裝備精通鍛造等級。強化經驗與專屬零件無法代替鍛造錘。'],
  truegold:'先列出市政廳下一階所需的前置建築。每棟只加總目前下一階到目標階的真金欄。若兩個目標共用前置建築，僅計算一次到較高的目標階，最後再扣除未使用的真金。',
  'truegold-dust':'連續研究時，加總剩餘各階的粉塵費用。先扣除已有的粉塵，再查看目前兌換比例及剩餘次數。要拿去兌換的真金應從建築預算中扣除，以免重複計算。',
  'mythic-general-hero-shard':'已擁有的英雄不用計入解鎖費用或已完成的階段。加總至目標階段後先扣除該英雄的專屬碎片。確認能否使用通用碎片，再從所有英雄共用的庫存中預留缺額。',
  forgehammers:'比較兩件裝備時，先分別記下目前的精通鍛造等級和下一階所需的錘數。一般強化等級另計。扣除第一件所需數量後，用剩餘的錘數判斷能否繼續鍛造第二件。',
  'transfer-passes':'先查目標王國的轉入資格和申請期間。用遊戲畫面顯示的需求扣除背包內的轉移券，再決定是否購買。若更換王國或等到下一期，請重新查詢需求。'
 }
};
function table(key,model,t){
 const cost=species.map(([id,rarity])=>{
  const rows=data.levelsByRarity[rarity];
  assert(proof.pet(data,id,rows,0,rows.length-1),'Invalid row or missing verification for '+id);
  const values=new Map();
  for(const [idx,row] of rows.entries()){
   if(!idx||!row[key])continue;
   const food=key==='food';
   assert.equal(row.type,food?'level':'breakthrough');
   const stage=food?Math.ceil(row.level/10)*10:row.level;
   values.set(stage,(values.get(stage)||0)+row[key]);
  }
  if(key==='food')for(const end of values.keys())assert(rows.some(r=>r.level===end&&r.type==='level'));
  return {title:model.entities.find(e=>e.type==='pet'&&e.slug===id).title,values};
 });
 const stages=[...new Set(cost.flatMap(c=>[...c.values.keys()]))].sort((a,b)=>a-b);
 return '<table><thead><tr><th scope="col">'+t.stage+'</th>'+cost.map(c=>'<th scope="col">'+V.esc(c.title)+'</th>').join('')+'</tr></thead><tbody>'+
 stages.map(end=>'<tr><th scope="row">'+(key==='food'?Math.max(1,end-10)+' → '+end:t.break+' '+end)+'</th>'+cost.map(c=>'<td>'+(c.values.get(end)?.toLocaleString('en-US')??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
const writes=new Map();
let count=0;
for(const [lang,t] of Object.entries(copy)){
 const catalog=json('data/ui/equipment-pets-items/'+lang+'.json');
 for(const group of ['equipment-pets-items','pet-materials']){
  const file='data/ui/'+group+'/'+lang+'.json',model=json(file);
  for(const item of model.entities.filter(e=>e.route.includes('/items/'))){
   const key=keys[item.slug],target=item.route.slice(1)+'index.html',src=read(target).replaceAll('\r\n','\n');
   // The original Traditional Chinese static pages carry the merged catalog version.
   const render=()=>V.detail(lang==='zh-tw'?{...model,version:catalog.version}:model,lang,V.routeInfo(item.route)).replaceAll('href="#','href="'+item.route+'#');
   const original=render();
   assert(src.includes(original),'Unexpected retained article '+item.route);
   if(lang==='en'&&['pet-notebook','pet-supplement'].includes(item.slug)){
    const description=src.match(/<meta name="description" content="([^"]+)"/)[1];
    item.seo.description=description;
    item.seo.og['og:description']=description;
    item.seo.twitter['twitter:description']=description;
    for(const graph of item.seo.jsonLd)if(graph['@type']==='WebPage')graph.description=description;
   }
   const purposeIndex=['truegold','forgehammers'].indexOf(item.slug);
   if(purposeIndex>=0){
    const fields=[...item.preservedHTML.matchAll(/<dd>([^<>]*)<\/dd>/g)];
    assert.equal(fields.length,3);
    item.preservedHTML=item.preservedHTML.replace(fields[1][0],'<dd>'+V.esc(t.purpose[purposeIndex])+'</dd>');
   }
   const title=key?item.title+' · '+(key==='food'?t.level:t.break):t.guide;
   const body=t[key||item.slug];assert(body,item.route);
   const html='<section id="item-planning"><h2 id="item-planning-title">'+V.esc(title)+'</h2><p>'+V.esc(body)+'</p>'+(key?table(key,catalog,t)+'<p>'+V.esc(t.note)+'</p>':'')+'</section>';
   item.sections=(item.sections||[]).filter(s=>s.id!=='item-planning');
   item.sections.push({id:'item-planning',append:true,html});
   const next=src.replace(original,()=>render());
   assert.equal(next.split('id="item-planning"').length,2);
   if(next!==src)writes.set(target,next);
   count++;
  }
  if(JSON.stringify(model)!==JSON.stringify(json(file)))writes.set(file,JSON.stringify(model,null,lang==='zh-tw'?2:0)+'\n');
 }
}
assert.equal(count,36);
if(process.argv.includes('--check'))assert.equal(writes.size,0,'Stale items: '+[...writes.keys()].join(', '));
else for(const [file,content] of writes)fs.writeFileSync(path.join(root,file),content);
console.log('Checked '+count+' item details and all cost rows for two verified pets. Updated files: '+writes.size);
