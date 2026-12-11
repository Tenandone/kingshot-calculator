// Separate worksheets. They do not read or publish legacy results or write goals.
(function (root) {
  'use strict';
  const slugs = ['towncenter','embassy','commandcenter','barracks','stable','range','infirmary',null,'academy'];
  const whole = (v, min = 0) => Number.isSafeInteger(v) && v >= min;
  function building(data, proof, index, from, to) {
    if (!whole(index) || !slugs[index] || !whole(from,1) || !whole(to,2) || to <= from || to > 30) return null;
    const b = data?.buildings?.[index];
    if (b?.slug !== slugs[index] || b.table?.[0]?.join('|') !== '레벨|요구 건물|빵|나무|석재|철|트루골드|담금질 된 순금|건설 시간|전투력') return null;
    const columns = index === 0 ? [2,3,4,5,8] : [2,3,4,5];
    const totals = columns.map(() => 0);
    for (let lv = from + 1; lv <= to; lv++) {
      const row = b.table[lv];
      if (row?.[0] !== lv || (index === 8 && lv === 12)) return null;
      for (const [pos,col] of columns.entries()) {
        const v = row[col];
        if (!proof?.field?.('data/buildings-calc.json', 'buildings.'+index+'.table.'+lv+'.'+col, v)) return null;
        const amount = col === 8 ? Math.round(v * 60) : v;
        if (!whole(amount) || !whole(totals[pos] += amount)) return null;
      }
    }
    return totals;
  }
  function training(size, seconds, minutes) {
    if (![size, seconds, minutes].every(v => whole(v,1)) || !whole(minutes*60)) return null;
    const batches = Math.floor(minutes*60 / seconds);
    return whole(batches*size) ? [batches,batches*size,minutes*60-batches*seconds] : null;
  }
  function gear(cost, count, owned) {
    return whole(cost,1) && whole(count,1) && whole(owned) && whole(cost*count) ?
      [cost*count,Math.max(0,cost*count-owned)] : null;
  }
  const languages = ['ko','en','ja','zh-tw'];
  const copy = {
    building: [
      ['건물 자원 계산기','일반 건물 8종의 현재 레벨 다음 단계부터 목표 레벨까지 비용을 합산합니다. 기본 시간은 도시 센터만 제공합니다.','도시 센터 1 → 3은 나무 180 + 805 = 985, 기본 시간 6 + 60 = 66초입니다. 선행 건물, 지원, 버프, TG 비용은 제외합니다. 아카데미 12레벨을 포함한 구간은 원문 단위가 불명확해 계산할 수 없습니다.','건물|현재 레벨|목표 레벨','빵|나무|석재|철|기본 시간(초)','도시 센터|대사관|지휘부|보병대|기병대|궁병대|야전 병원||아카데미'],
      ['Building resource calculator','Add the upgrade costs above your current level through your target for eight regular buildings. Only the Town Center includes base time.','Town Center 1 → 3 uses 180 + 805 = 985 wood and 6 + 60 = 66 base seconds. Prerequisites, help, buffs and TG costs are excluded. An ambiguous wood unit blocks ranges including Academy level 12.','Building|Current level|Target level','Bread|Wood|Stone|Iron|Base time (s)','Town Center|Embassy|Command Center|Barracks|Stable|Range|Infirmary||Academy'],
      ['建物の資源計算機','通常建物8種で現在の次のレベルから目標までの費用を合計します。基本時間は役場のみです。','役場1 → 3では木材180 + 805 = 985、基本時間6 + 60 = 66秒です。前提建物、支援、バフ、TGは除外。学院Lv.12は木材の単位が不明なため、その段階を含む計算は停止します。','建物|現在のレベル|目標レベル','パン|木材|石材|鉄|基本時間（秒）','役場|大使館|指揮所|歩兵営舎|騎兵営舎|弓兵営舎|野戦病院||学院'],
      ['建築資源計算器','計算八種一般建築從目前等級的下一級到目標的總費用。只有城市中心提供基礎時間。','城市中心 1 → 3 需木材 180 + 805 = 985，基礎時間 6 + 60 = 66 秒。不含前置建築、協助、增益及 TG。學院 12 級的木材單位不明，因此無法計算包含該級的區間。','建築|目前等級|目標等級','麵包|木材|石材|鐵|基礎時間（秒）','城市中心|大使館|指揮部|步兵營|騎兵營|弓兵營|野戰醫院||學院']
    ],
    training: [
      ['병력 훈련 시간 배분','게임에 표시된 한 번의 훈련 인원과 최종 소요 시간으로 가속 예산 안에 완료할 수 있는 횟수와 인원을 계산합니다.','동일한 인원, 등급, 버프를 유지하고 대기열이 비었다고 가정합니다. 표시 시간에 속도 보너스를 다시 적용하지 마세요. 남은 시간은 다음 한 회를 끝내기에 부족한 시간입니다. 승급과 이벤트 점수는 제외됩니다.','한 번에 훈련할 인원|한 번의 최종 시간(초)|가속 예산(분)','완료 횟수|훈련 인원|남은 시간(초)'],
      ['Troop training time budget','Enter the troop count and final duration shown for one batch in your game to estimate full batches and troops within a speedup budget.','Use the same size, tier and bonuses with an empty queue. Do not apply speed bonuses again. Leftover seconds cannot finish another full batch. Promotions and event scores are excluded.','Troops per batch|Final seconds per batch|Speedup budget (min)','Full batches|Troops trained|Seconds left'],
      ['兵士訓練の時間配分','ゲーム内に表示される1回の人数と最終所要時間から、加速時間内に完了する回数と人数を求めます。','待機列が空で、人数、兵種ランク、バフが同じ場合の計算です。速度ボーナスは再適用しません。残りの秒数ではもう1回分を完了できません。昇格とイベント得点は対象外です。','1回の人数|1回の最終時間（秒）|加速時間（分）','完了回数|訓練人数|残り時間（秒）'],
      ['部隊訓練時間分配','輸入遊戲顯示的每批人數與最終時間，估算加速預算內可完成的批次和人數。','假設佇列為空，每批人數、等級及增益相同。不要重複套用速度加成。剩餘秒數不足以完成下一整批。排除晉升與活動積分。','每批人數|每批最終時間（秒）|加速預算（分）','完成批次|訓練人數|剩餘秒數']
    ],
    'hero-gear': [
      ['영웅 장비 재료 부족량','게임에 표시된 장비 한 부위의 한 단계 비용에 같은 비용의 부위 수를 곱하고 보유량을 뺍니다.','재료 한 종류씩 계산하세요. 경험치와 강화 부품 개수는 서로 다른 단위입니다. 단계나 비용이 다르면 필요량을 따로 합산한 뒤 보유량은 한 번만 빼세요.','한 부위의 재료 수량|비용이 같은 부위 수|보유한 같은 재료 수량','총 필요량|부족량'],
      ['Hero gear material shortfall','Multiply the in-game cost for one upgrade by the number of slots with that exact cost, then subtract your stock.','Check one material at a time. XP and enhancement parts use different units. For mixed stages, add separate requirements before subtracting your inventory once.','Material per slot|Slots at this cost|Owned in the same unit','Required|Shortfall'],
      ['英雄装備の不足素材','ゲーム内で確認した1部位の1段階分の費用に、同じ費用の部位数を掛けて所持量を引きます。','素材は1種類ずつ計算します。経験値と強化部品の個数は別単位です。段階や費用が違う場合は必要量を別々に合計し、所持量を一度だけ引きます。','1部位の必要数|同じ費用の部位数|同じ素材の所持数','合計必要数|不足数'],
      ['英雄裝備材料缺口','將遊戲中單一部位升一階的費用乘以費用相同的部位數，再扣除持有量。','每次只算一種材料。經驗值與強化零件數量的單位不同。若階段或費用不同，分別加總需求後再扣一次庫存。','每個部位的材料數|費用相同的部位數|同單位持有量','總需求|缺口']
    ]
  };
  const ui = [
    ['계산하기','입력 범위와 검증 자료를 확인하세요. 결과를 표시할 수 없습니다.','게임 업데이트 후에는 표시값을 다시 확인하세요. 미검증 자동 계산과 새 결과 저장은 중단 상태입니다. 기존 기록은 보존됩니다.'],
    ['Calculate','Check the inputs and source coverage. No result is available.','Recheck the game after updates. Unverified automatic calculations and new saves remain disabled. Existing records are preserved.'],
    ['計算する','入力範囲または検証資料を確認してください。結果を表示できません。','更新後はゲーム内の表示を再確認してください。未検証の自動計算と新規保存は停止中です。過去の記録は保持されます。'],
    ['計算','請檢查輸入範圍與驗證資料。無法顯示結果。','更新後請重新核對遊戲畫面。未驗證的自動計算與新增儲存仍暫停，保留既有紀錄。']
  ];
  function render(kind, lang) {
    const n = languages.indexOf(lang);
    const [title,summary,example,fields,,names] = copy[kind][n];
    const labels = fields.split('|').map((label,i) => {
      const style = 'style="width:100%;min-width:0;padding:10px;border:1px solid #94a3b8;border-radius:8px;font:inherit;box-sizing:border-box"';
      const control = names && !i ? '<select '+style+'>'+names.split('|').map((s,j)=>s?'<option value="'+j+'">'+s+'</option>':'').join('')+'</select>' :
        '<input '+style+' required type="number" inputmode="numeric" step="1" min="'+(kind==='hero-gear'&&i===2?0:1)+'" '+(names?'max="30" value="'+(i===1?1:3)+'"':'')+'>';
      return '<label style="min-width:0;display:grid;gap:6px">'+label+control+'</label>';
    }).join('');
    return '<section data-scoped-calc="'+kind+'" style="max-width:960px;margin:0 auto;padding:16px;line-height:1.65;overflow-wrap:anywhere"><h1>'+title+'</h1><p>'+summary+'</p><form><div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr))">'+labels+'</div><button type="submit" style="margin:16px 0;padding:12px 22px;border:0;border-radius:8px;background:#164687;color:white;font-weight:700;cursor:pointer">'+ui[n][0]+'</button><output aria-live="polite" style="display:block;font-weight:700"></output></form><p>'+example+'</p><p>'+ui[n][2]+'</p></section>';
  }
  function mount(el,kind,lang) {
    const n = languages.indexOf(lang);
    el.innerHTML = render(kind,lang);
    const form = el.querySelector('form'), out = form.querySelector('output');
    let seq = 0;
    const sponsorState = (valid,hasShortage) => {
      if (!['building','hero-gear'].includes(kind)) return;
      out.dataset.kdCalculatorResult=kind;
      out.dataset.kdCalculatorValid=String(valid===true);
      out.dataset.kdCalculatorShortage=typeof hasShortage==='boolean'?String(hasShortage):'unknown';
      // No user inputs or result quantities are included in sponsor lifecycle events.
      if (typeof root.dispatchEvent==='function') root.dispatchEvent(new CustomEvent('kd:calculator-result',{detail:{calculator:kind,valid:valid===true,...(typeof hasShortage==='boolean'?{hasShortage}:{})}}));
    };
    sponsorState(false,false);
    const clear = () => {seq++;out.textContent='';sponsorState(false,false);};
    form.addEventListener('input',clear);
    form.addEventListener('change',clear);
    form.addEventListener('reset',clear);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const token = ++seq;
      sponsorState(false,false);
      out.textContent = '…';
      const args = Array.from(form.querySelectorAll('input,select'),e=>e.value==='' ? NaN : Number(e.value));
      let result;
      try {
        if (kind === 'building') {
          const response = await root.fetch('/data/buildings-calc.json',{cache:'no-cache'});
          if (response.ok) result = building(await response.json(),root.KD_PROOF,...args);
        } else result = (kind==='training'?training:gear)(...args);
      } catch { result = null; }
      if (token!==seq || !form.isConnected) return;
      const names = copy[kind][n][4].split('|');
      out.textContent = result ? result.map((v,i)=>names[i]+' '+v.toLocaleString(lang)).join(' · ') : ui[n][1];
      if (result) root.KD_METRICS?.emit('calculator_complete',{calculator:kind});
      sponsorState(!!result&&event.isTrusted===true,kind==='hero-gear'?!!result&&result[1]>0:undefined);
    });
    document.title = copy[kind][n][0]+' | KingshotData';
  }
  const api = {building,training,gear,copy,languages,render,mount};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.KD_SCOPED = api;
})(typeof window==='undefined'?{}:window);
