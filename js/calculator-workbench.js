(function(root){
 'use strict';
 function deficit(required,owned){if(!Number.isFinite(required)||!Number.isFinite(owned)||required<0||owned<0)return null;return Math.max(0,Math.ceil(required-owned));}
 if(typeof module==='object'&&module.exports){module.exports={deficit};return;}
 const copy={ko:['계산 결과 활용하기','보유 자원과 비교','보유량','부족량','필요량','자원 준비율 · 가장 부족한 재료 기준','보유량은 0 이상의 숫자로 입력하세요.','관련 데이터와 다음 단계','입력한 보유량은 서버로 전송하지 않습니다. 게임에서 이미 사용한 재료는 제외하세요.','결과가 바뀌면 보유량과 부족량을 다시 확인하세요.'],en:['Use your result','Compare your inventory','Owned','Missing','Required','Resource readiness · least-covered material','Enter a non-negative inventory amount.','Related data & next steps','Inventory amounts are not sent to a server. Exclude materials already spent in game.','Review the inventory and deficit whenever your result changes.'],ja:['計算結果の使い方','所持素材と比較','所持量','不足量','必要量','素材準備率 · 最も不足する素材基準','所持量は0以上の数値で入力してください。','関連データと次の手順','所持量はサーバーに送信しません。使用済みの素材は含めないでください。','計算結果が変わったら所持量と不足量を再確認してください。'],'zh-tw':['使用計算結果','比較持有材料','持有量','不足量','需求量','材料準備率 · 以最缺少的材料為準','請輸入大於或等於0的持有量。','相關資料與下一步','持有量不會傳送至伺服器，請排除已使用的材料。','結果變更後，請重新確認持有量與不足量。']};
 const relations={'hero-gear':[['gear','/ko/database/mastery-forging.html'],['items','/items/forgehammers/'],['guides','/ko/guides/kingshot-f2p-guide.html']],building:[['buildings','/ko/buildings/'],['research','/research/'],['guides','/ko/guides/truegold.html']],gear:[['gear','/ko/database/governor-gear.html'],['guides','/ko/guides/kingshot-f2p-guide.html']],charm:[['gear','/ko/database/governor-charm.html']],pet:[['pets','/ko/pet/'],['items','/items/']],training:[['research','/research/'],['events','/events/']]};
 const descriptions={
 'hero-gear':{ko:'일반 강화·단련·마스터리 중 한 방식을 선택하고 장비 부위를 누르세요. 선택한 모든 부위에 같은 현재·목표 단계를 적용해 재료를 합산합니다. 예: 부위 2개, 마스터리 0→1은 부위 1개의 비용 두 배입니다. 강화 경험치는 XP 단위입니다. 100점 부품 1개를 보유했다면 보유량에 100을 입력하세요.',en:'Choose enhancement, tempering or mastery, then select equipment slots. The same current and target stages apply to every selected slot. Example: two slots at mastery 0→1 cost twice as much as one slot. Experience is in XP: enter 100 for one 100-point enhancement part.',ja:'強化・鍛錬・マスタリーを選び、対象部位を押してください。全選択部位に同じ現在・目標段階を適用します。例：2部位のマスタリー0→1は1部位の2倍の素材が必要です。経験値はXP単位です。100点素材1個の所持量は100と入力します。','zh-tw':'先選強化、淬鍊或精通，再選裝備部位。所有部位使用相同的目前與目標階段。例如兩個部位的精通0→1，需求為一個部位的兩倍。經驗值以XP計算，持有一個100點材料時請輸入100。'},
 building:{ko:'건물과 목표 레벨을 먼저 선택하세요. 선행 건물을 포함할 때는 현재 보유한 선행 건물 레벨을 입력해야 중복 비용을 줄일 수 있습니다.',en:'Select the building and target level first. When including prerequisites, enter their current levels to avoid counting upgrades already completed.',ja:'建物と目標レベルを選び、前提建物を含める場合は現在のレベルも入力してください。', 'zh-tw':'先選擇建築與目標等級。包含前置建築時，請填寫目前等級，避免重複計算已完成的升級。'},
 gear:{ko:'강화할 장비 부위만 선택하고 현재 단계와 목표 단계를 비교하세요. 아래 보유량 비교에는 선택한 장비 전체의 재료 합계가 사용됩니다.',en:'Select only the equipment slots you plan to upgrade. Inventory comparisons use the total materials for all selected slots.',ja:'強化する部位だけを選択してください。所持量との比較には選択部位の合計素材を使用します。','zh-tw':'只選擇準備升級的裝備部位。持有量比較使用所選部位的材料總和。'},
 charm:{ko:'병종별 보석 개수와 현재·목표 단계를 확인하세요. 속성 증가량과 재료 소모량은 서로 다른 지표입니다.',en:'Check the charm counts per troop type and the current and target stages. Attribute increases and material costs are different measures.',ja:'兵種ごとの宝石数と現在・目標段階を確認してください。属性と素材消費量は別の指標です。','zh-tw':'確認各兵種寶石數量與目前、目標階段。屬性提升與材料消耗是不同指標。'},
 pet:{ko:'펫을 선택한 뒤 현재·목표 레벨 구간을 비교하세요. 펫 종류가 바뀌면 적용되는 재료 표도 달라집니다.',en:'Select a pet and compare the current and target levels. Changing pets also changes the applicable upgrade table.',ja:'ペットを選択し、現在と目標レベルを比較してください。種類によって適用素材表も変わります。','zh-tw':'選擇寵物並比較目前與目標等級。切換寵物時，使用的升級材料表也會改變。'},
 training:{ko:'훈련·승급 방식, 병력 티어, 훈련 속도와 가속 일수를 비교하세요. 이 도구의 시간·점수 결과를 자원 비용으로 해석하지 마세요.',en:'Compare training or promotion mode, troop tier, speed and available speedups. Time and point outputs do not represent resource costs.',ja:'訓練・昇格方式、兵士ティア、速度、加速日数を比較します。時間やポイントは資源消費量ではありません。','zh-tw':'比較訓練或晉升模式、兵種階級、速度與加速天數。時間及分數結果不代表資源消耗。'}
 };
 const workflow={"ko":"필요량은 목표까지의 합계이고 부족량은 필요량에서 보유량을 뺀 값입니다(최소 0). 결과 확인 후 보유량을 입력하고 목표로 저장하세요. 다시 방문하면 저장된 계산 목표를 열어 저장값 불러오기를 누른 뒤 조건을 확인합니다.","en":"Required is the total to your target; missing is required minus owned, with a minimum of zero. Enter inventory after calculating, then save the result as a goal. On your next visit, open Saved calculator goal and load the saved inputs before reviewing the result.","ja":"必要量は目標までの合計、不足量は必要量から所持量を引いた値（最小0）です。計算後に所持量を入力して目標に保存してください。再訪時は保存した計算目標を開き、保存入力を読み込んで条件を確認します。","zh-tw":"需求量是到目標為止的總量；不足量為需求減持有量，最低為0。計算後填入持有量並儲存目標。再次造訪時，開啟已儲存目標並載入輸入，然後確認條件。"};const examples={"building":["예: TC1→TC2를 선택하면 한 단계 자원과 기본 시간·보너스 적용 시간을 비교할 수 있습니다.","Example: TC1→TC2.","例：TC1→TC2。","例：TC1→TC2。"],"gear":["예: 부위 1개를 고급→고급 1성으로 선택해 한 단계 비용을 확인합니다.","Example: select one slot, Green→Green 1-star, to see one upgrade cost.","例：1部位を高級→高級1星にして1段階の素材を確認します。","例：選一個部位，高級→高級1星，查看單次升級需求。"],"charm":["예: 보석 1개, Lv.1→Lv.2로 선택하면 두 단계의 누적 속성과 한 단계 재료를 구분할 수 있습니다.","Example: one charm, Lv.1→Lv.2, distinguishes the target total attribute from a single upgrade cost.","例：宝石1個、Lv.1→Lv.2で、目標の累計属性と1段階の費用を区別できます。","例：一顆寶石Lv.1→Lv.2，可區分目標累計屬性與單次升級費用。"],"pet":["예: 회색늑대 Lv.1→Lv.2는 먹이 150입니다. 돌파는 ↑가 붙은 단계로 구분합니다.","Example: Gray Wolf Lv.1→Lv.2 requires 150 food. Breakthrough steps have an ↑ marker.","例：灰色狼Lv.1→Lv.2は餌150です。突破には↑印があります。","例：灰狼Lv.1→Lv.2需要150飼料。突破階段以↑標示。"],"training":["예: 훈련 속도 0%와 보유 가속 1일을 입력해 선택 티어의 훈련 가능량을 비교합니다. 가속 일수가 이 계산기의 보유 시간 예산이며, 자원 보유량이나 재료 부족량은 계산하지 않습니다.","Example: compare a selected tier using 0% speed and one day of owned speedups. Speedup days are your time budget; this tool does not calculate owned resources or material deficits.","例：速度0%・所持加速1日で対象ティアの訓練可能数を比較します。加速日数が所持時間予算です。資源所持量や素材不足量は計算しません。","例：速度0%、持有加速1天，比較所選階級可訓練數量。加速天數是持有的時間預算；不計算資源持有量或材料不足量。"]};
 root.KD_CALCULATOR_SIGNATURE=()=>JSON.stringify(Array.from(document.querySelectorAll('#content input,#content select')).filter(e=>!e.closest('.calc-workbench')&&!e.closest('[data-kd-personal]')).map(e=>[e.id,e.name,e.value,e.checked]).concat(kind()==='hero-gear'?[root.KD_HERO_GEAR_STATE?.capture()]:[]));
 const esc=s=>root.KD_HUB.esc(s);let currentResult=null;
 // Sponsor eligibility stays local: only result state, never quantities, crosses this boundary.
 const interacted = new WeakSet(), validInputs = new WeakMap();
 const calculatorHost = () => document.querySelector('#charm-calc, #gear-calc, #pet-calc');
 function sponsorState(host,calculator,valid,hasShortage){
  if(!host)return;
  host.dataset.kdCalculatorResult=calculator;
  host.dataset.kdCalculatorValid=String(valid===true);
  host.dataset.kdCalculatorShortage=typeof hasShortage==='boolean'?String(hasShortage):'unknown';
  root.dispatchEvent(new CustomEvent('kd:calculator-result',{detail:{calculator,valid:valid===true,...(typeof hasShortage==='boolean'?{hasShortage}:{})}}));
 }
 function clearResult(calculator){
  if(calculator!==kind())return;
  const host=document.getElementById('calc-inventory');
  sponsorState(host,calculator,false,false);
  if(host)host.innerHTML='';
  currentResult=null;root.KD_CALCULATOR_RESULT=null;
 }
 function captureCalculation(event){
  const host=calculatorHost();
  if(!host||!host.contains(event.target)||event.target.closest('.calc-workbench,[data-kd-sponsor]'))return;
  if(event.type==='click'&&!event.target.closest('button'))return;
  if(event.isTrusted===true)interacted.add(host);
  validInputs.set(host,Array.from(host.querySelectorAll('input[type="number"],select')).every(input=>{
   if(input.tagName==='SELECT')return input.value!==''&&Array.from(input.options).some(option=>option.value===input.value);
   const value=input.value===''?NaN:Number(input.value);
   return Number.isSafeInteger(value)&&value>=0&&(!input.checkValidity||input.checkValidity());
  }));
  if(event.type!=='click')clearResult(kind());
 }
 ['input','change','click'].forEach(name=>document.addEventListener(name,captureCalculation,true));
 root.addEventListener('kd:calculator-reset',e=>clearResult(e.detail?.calculator));
 function kind(){return location.pathname.match(/\/calc-(building|gear|charm|pet|training|hero-gear)(?:\/|$)/)?.[1];}
 function context(){const k=kind(),host=document.getElementById('content');if(!k||!host||host.querySelector('[data-scoped-calc],[data-calc-context]')||!host.querySelector('input,select'))return;const l=root.KD_HUB.lang(),c=copy[l];const blocked=['building','hero-gear','training'].includes(k);const section=document.createElement('section');section.className='calc-workbench';section.dataset.calcContext=k;section.innerHTML='<h2>'+c[0]+'</h2><p>'+esc(blocked?(root.KD_PROOF?.message()||'Verified data unavailable.'):descriptions[k][l])+'</p><p>'+esc((blocked?[]:examples[k]||[])[['ko','en','ja','zh-tw'].indexOf(l)]||'')+'</p><p>'+esc(blocked?'':workflow[l])+'</p><div id="calc-inventory"></div><h3>'+c[7]+'</h3><nav class="calc-related">'+relations[k].map(([key,url])=>{const href=url.startsWith('/ko/')?url.replace('/ko/','/'+l+'/'):(l==='ko'?url:'/'+l+url);return '<a href="'+href+'">'+esc(root.KD_HUB.COPY[l].categories[key])+' →</a>';}).join('')+'</nav>';host.appendChild(section);}
 function render(data){context();const host=document.getElementById('calc-inventory');if(!host)return;currentResult=data;root.KD_CALCULATOR_RESULT=data;data.signature=root.KD_CALCULATOR_SIGNATURE();const l=root.KD_HUB.lang(),c=copy[l];const resources=(data.resources||[]).filter(r=>Number.isFinite(r.required)&&r.required>0);if(!resources.length){sponsorState(host,data.kind,false,false);host.innerHTML='';return;}
 host.innerHTML='<h3>'+c[1]+'</h3><p>'+c[8]+'</p><div class="inventory-grid">'+resources.map((r,i)=>'<div class="inventory-item"><strong>'+esc(r.label)+'</strong><span>'+c[4]+': '+Math.ceil(r.required).toLocaleString()+'</span><label for="owned-'+i+'">'+c[2]+'</label><input id="owned-'+i+'" data-inventory="'+esc(r.key)+'" type="number" min="0" step="1" value="0" inputmode="numeric"><span>'+c[3]+': <output data-missing="'+i+'"></output></span></div>').join('')+'</div><label for="resource-readiness">'+c[5]+'</label><progress id="resource-readiness" max="100" value="0"></progress><output id="readiness-text"></output><p role="status" id="inventory-status"></p><p>'+c[9]+'</p>';
 function update(){let ready=1,valid=true,hasShortage=false;const owned={};resources.forEach((r,i)=>{const input=host.querySelector('#owned-'+i);const value=input.value===''?NaN:Number(input.value);const missing=deficit(r.required,value);input.setAttribute('aria-invalid',String(missing===null));host.querySelector('[data-missing="'+i+'"]').textContent=missing===null?'—':missing.toLocaleString();if(missing===null)valid=false;else{owned[r.key]=value;ready=Math.min(ready,value/r.required);hasShortage=hasShortage||missing>0;}});const pct=valid?Math.min(100,Math.floor(ready*100)):0;host.querySelector('progress').value=pct;host.querySelector('#readiness-text').textContent=valid?pct+'%':'—';host.querySelector('#inventory-status').textContent=valid?'':c[6];currentResult.owned=owned;currentResult.valid=valid;currentResult.readiness=pct;
 const source=calculatorHost(),resultValid=Array.isArray(data.resources)&&data.resources.length>0&&data.resources.every(r=>Number.isFinite(r.required)&&r.required>=0);
 const inventoryValid=Object.values(owned).every(value=>Number.isSafeInteger(value)&&value>=0);
 sponsorState(host,data.kind,valid&&inventoryValid&&resultValid&&!!source&&interacted.has(source)&&validInputs.get(source)!==false,hasShortage);
 }
 host.oninput=update;update();root.dispatchEvent(new CustomEvent('kd:result-ready',{detail:data}));
 }
 root.addEventListener('kd:calculated',e=>{if(e.detail.kind!==kind())return;render(e.detail);root.KD_METRICS?.emit('calculator_complete',{calculator:e.detail.kind});});
 document.addEventListener('input',e=>{if(kind()&&e.target.closest('#content')&&!e.target.closest('.calc-workbench'))clearResult(kind());},true);
 function start(){let timer;new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(context,70);}).observe(document.getElementById('content')||document.body,{childList:true,subtree:true});context();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof window!=='undefined'?window:this);
