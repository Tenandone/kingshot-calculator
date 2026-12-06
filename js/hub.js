(function(root){
 'use strict';
 const COPY={
 ko:{title:'킹샷 데이터와 성장 도구',intro:'영웅·건물·연구 데이터를 확인하고 필요한 자원을 계산하세요. 비공식 KingShot 정보 사이트입니다.',search:'통합 검색',hint:'영웅 이름, 건물, 아이템 또는 공략을 검색하세요',tools:'성장 계산기',browse:'데이터 둘러보기',guides:'공략과 이벤트',empty:'검색 결과가 없습니다. 다른 이름이나 카테고리로 검색해 보세요.',count:'개 결과',open:'전체 보기',codes:'기프트코드',codeText:'게임 쿠폰과 공식 교환 방법을 확인하세요.',categories:{heroes:'영웅',buildings:'건물',research:'연구',gear:'장비',pets:'펫',masters:'거장',items:'아이템',events:'이벤트',guides:'가이드',tools:'계산기',data:'성장 데이터',codes:'기프트코드'}},
 en:{title:'Kingshot data & growth tools',intro:'Explore heroes, buildings and research. Calculate your next upgrade with this unofficial KingShot information hub.',search:'Search all content',hint:'Search heroes, buildings, items or guides',tools:'Upgrade calculators',browse:'Explore the data',guides:'Guides & events',empty:'No results. Try another name or category.',count:'results',open:'View all',codes:'Gift codes',codeText:'Find game gift codes and the official redemption guide.',categories:{heroes:'Heroes',buildings:'Buildings',research:'Research',gear:'Gear',pets:'Pets',masters:'Masters',items:'Items',events:'Events',guides:'Guides',tools:'Calculators',data:'Growth data',codes:'Gift codes'}},
 ja:{title:'Kingshot データと育成ツール',intro:'英雄・建物・研究データを確認し、次の育成に必要な素材を計算できる非公式情報サイトです。',search:'サイト内検索',hint:'英雄、建物、アイテム、ガイドを検索',tools:'育成計算機',browse:'データを探す',guides:'ガイドとイベント',empty:'一致する結果がありません。別の名前やカテゴリで検索してください。',count:'件',open:'すべて見る',codes:'ギフトコード',codeText:'ゲームのギフトコードと公式交換方法を確認できます。',categories:{heroes:'英雄',buildings:'建物',research:'研究',gear:'装備',pets:'ペット',masters:'巨匠',items:'アイテム',events:'イベント',guides:'ガイド',tools:'計算機',data:'育成データ',codes:'ギフトコード'}},
 'zh-tw':{title:'Kingshot 資料與成長工具',intro:'查看英雄、建築與研究資料，計算下一次升級所需材料。本網站為非官方資訊站。',search:'全站搜尋',hint:'搜尋英雄、建築、道具或攻略',tools:'成長計算器',browse:'探索資料',guides:'攻略與活動',empty:'找不到結果，請嘗試其他名稱或分類。',count:'筆結果',open:'查看全部',codes:'禮包碼',codeText:'查看遊戲禮包碼及官方兌換方式。',categories:{heroes:'英雄',buildings:'建築',research:'研究',gear:'裝備',pets:'寵物',masters:'大師',items:'道具',events:'活動',guides:'攻略',tools:'計算器',data:'成長資料',codes:'禮包碼'}}
 };
 const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function normalize(s){return String(s||'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim();}
 function legacySearch(entries,q){const terms=normalize(q).split(' ').filter(Boolean);if(!terms.length)return [];return entries.map(e=>{const title=normalize(e.title+' '+(e.aliases||[]).join(' '));const body=normalize(title+' '+e.description+' '+e.category);const compactNames=e.category==='research'&&String(e.id||'').startsWith('ks:research:')?[e.title,...(e.aliases||[])].map(n=>normalize(n).replace(/\s+/g,'')):[];const compactMatch=t=>compactNames.some(n=>n.includes(t));return {e,score:terms.every(t=>body.includes(t)||compactMatch(t))?terms.reduce((n,t)=>n+(title.startsWith(t)?8:title.includes(t)||compactMatch(t)?4:1),0):0};}).filter(r=>r.score).sort((a,b)=>b.score-a.score||a.e.title.localeCompare(b.e.title)).map(r=>r.e);}
 function lang(){const p=location.pathname.match(/^\/(en|ja|zh-tw)\//i);return p?p[1].toLowerCase():'ko';}
  const NAV_VERSION='ks-ui9-20261012',NAV_CATEGORIES=['all','buildings','heroes','research','gear','pets','items','other'];
 const SEARCH_COPY={'zh-tw':{all:'全部',other:'其他',submit:'搜尋',clear:'清除搜尋',filter:'結果類型',reset:'清除篩選',similar:'相近名稱',retry:'重新載入',unavailable:'無法載入搜尋資料，請使用下方連結或重試。'},ko:{all:'전체',other:'기타',submit:'검색',clear:'검색어 지우기',filter:'결과 유형',reset:'필터 해제',similar:'비슷한 이름',retry:'다시 불러오기',unavailable:'검색 자료를 불러오지 못했습니다. 아래 메뉴로 이동하거나 다시 시도해 주세요.'},en:{all:'All',other:'Other',submit:'Search',clear:'Clear search',filter:'Result type',reset:'Clear filter',similar:'Similar name',retry:'Retry',unavailable:'Search could not load. Use the links below or try again.'},ja:{all:'すべて',other:'その他',submit:'検索',clear:'検索語を消去',filter:'種類',reset:'絞り込み解除',similar:'似た名前',retry:'再読み込み',unavailable:'検索データを読み込めませんでした。下のリンクから移動するか再試行してください。'}};
 function compact(value){return normalize(value).replace(/[\s·・._'’"“”()（）-]+/gu,'');}
 function safeURL(value){try{if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||value.includes('\\')||/[\u0000-\u001f]/.test(value))return false;return new URL(value,'https://kingshotdata.kr').origin==='https://kingshotdata.kr';}catch{return false;}}
 function editOne(a,b){const x=Array.from(a),y=Array.from(b);if(Math.abs(x.length-y.length)>1)return false;let i=0,j=0,n=0;while(i<x.length&&j<y.length){if(x[i]===y[j]){i++;j++;continue;}if(++n>1)return false;if(x.length<=y.length)j++;if(x.length>=y.length)i++;}return n+(i<x.length||j<y.length?1:0)<=1;}
 function rankResults(entries,query,category='all'){
  const q=normalize(query).slice(0,200),tg=q.match(/\btg\s*(10|[1-9])\b/i),name=normalize(tg?q.replace(tg[0],' '):q),cq=compact(name),terms=name.split(' ').filter(Boolean),seen=new Set(),out=[];
  if(!q&&category==='all'||name&&!cq)return out;
  for(const e of entries){if(!e||!safeURL(e.url)||seen.has(e.id||e.url))continue;const group=NAV_CATEGORIES.includes(e.category)?e.category:'other';if(category!=='all'&&category!==group)continue;
   const stage=tg?(e.stageLinks||[]).find(s=>compact(s.key||s.label)==='tg'+tg[1]&&safeURL(s.url)):null;if(tg&&!stage)continue;
   const names=[e.title,...(e.aliases||[])].filter(x=>typeof x==='string').map(normalize),compacts=names.map(compact),title=names[0]||'',body=normalize((e.description||'')+' '+(e.category||''));let score=0,similar=false;
   if(!name)score=5;
   else if(title===name||compact(title)===cq)score=1000;
   else if(names.slice(1).some(n=>n===name)||compacts.slice(1).includes(cq))score=900;
   else if(title.startsWith(name)||compact(title).startsWith(cq))score=750;
   else if(names.some(n=>n.startsWith(name))||compacts.some(n=>n.startsWith(cq)))score=650;
   else if(names.some(n=>n.includes(name))||compacts.some(n=>n.includes(cq)))score=500;
   else if(terms.every(t=>names.some(n=>n.includes(t))||compacts.some(n=>n.includes(compact(t)))||body.includes(t)))score=150;
   else if(terms.length===1&&Array.from(cq).length>=4&&compacts.some(n=>editOne(cq,n))){score=40;similar=true;}
   if(!score)continue;seen.add(e.id||e.url);out.push({entry:e,score,similar,url:stage?stage.url:e.url,stage:stage?.label||''});
  }
  return out.sort((a,b)=>b.score-a.score||String(a.entry.title).localeCompare(String(b.entry.title)));
 }
 function search(entries,q){return rankResults(entries,q).map(x=>x.entry);}
 const navigationPromises={};
 function navigationCatalog(l){return navigationPromises[l]||(navigationPromises[l]=fetch('/data/ui/search/'+l+'.json?v='+NAV_VERSION,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Search index unavailable');return r.json();}).then(p=>{if(p?.locale!==l||!Array.isArray(p.entries)||p.entries.some(e=>!e.id||!e.title||!safeURL(e.url)))throw Error('Invalid navigation index');return p.entries;}).catch(e=>{delete navigationPromises[l];throw e;}));}
 function resultCard(hit,l){const e=hit.entry,c=COPY[l],s=SEARCH_COPY[l];return '<li><a class="hub-search-result" data-router-ignore="true" data-search-id="'+esc(e.id)+'" href="'+esc(hit.url)+'">'+(safeURL(e.image)?'<img src="'+esc(e.image)+'" alt="" width="44" height="44" loading="lazy" decoding="async">':'')+'<span><small>'+esc(c.categories[e.category]||s.other)+(hit.stage?' · '+esc(hit.stage):'')+(hit.similar?' · '+esc(s.similar):'')+'</small><strong>'+esc(e.title)+'</strong><span class="hub-result-description">'+esc(searchSnippet(e.description))+'</span></span><b aria-hidden="true">›</b></a></li>';}
 // Measure trusted search intent before document routers stop event propagation.
 // A single listener and weak per-results binding avoid retaining detached search views.
 const searchClickBindings=new WeakMap();
 if(typeof root.addEventListener==='function')root.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const a=e.target?.closest?.('.hub-search-result'),results=a?.closest('#hub-results');
  if(!a?.isConnected||!results?.isConnected||results.hidden||a.hasAttribute('download')||a.closest('[aria-disabled="true"],[disabled],[inert]'))return;
  searchClickBindings.get(results)?.(a);
 },true);
 function bindUnifiedSearch(container,entries,l){
  const input=container.querySelector('#hub-search'),results=container.querySelector('#hub-results'),status=container.querySelector('#hub-search-status'),filters=container.querySelector('.hub-search-filters'),h=HOME[l],s=SEARCH_COPY[l];let timer,limit=8,category='all',composing=false,lastMeasured='',pendingMeasure=null;
  const params=new URLSearchParams(location.search);input.value=(params.get('q')||'').slice(0,200);category=NAV_CATEGORIES.includes(params.get('type'))?params.get('type'):'all';limit=Math.min(80,Math.max(8,Number(params.get('shown'))||8));
  function measure(){clearTimeout(timer);if(pendingMeasure){const {signature,...data}=pendingMeasure;pendingMeasure=null;if(signature!==lastMeasured){lastMeasured=signature;root.KD_METRICS?.emit('search_execute',data);}}}
  function update(writeURL,trigger='typing'){const q=input.value.trim(),all=rankResults(entries,q,q?'all':category),hits=category==='all'?all:all.filter(x=>(NAV_CATEGORIES.includes(x.entry.category)?x.entry.category:'other')===category),active=!!q||category!=='all';results.hidden=!active;filters.hidden=!active;
   filters.innerHTML=NAV_CATEGORIES.map(k=>{const count=k==='all'?all.length:all.filter(x=>(NAV_CATEGORIES.includes(x.entry.category)?x.entry.category:'other')===k).length;return '<button type="button" data-search-type="'+k+'" aria-pressed="'+(category===k)+'">'+esc(k==='all'?s.all:k==='other'?s.other:COPY[l].categories[k])+(q?' <span>'+count+'</span>':'')+'</button>';}).join('');
   status.textContent=active?(hits.length?h.shown.replace('{shown}',Math.min(limit,hits.length)).replace('{total}',hits.length):h.empty):'';
   results.innerHTML=active?'<ol class="hub-result-list">'+hits.slice(0,limit).map(x=>resultCard(x,l)).join('')+'</ol>'+(hits.length>limit?'<button class="hub-more-results" type="button">'+esc(h.more)+'</button>':'')+(!hits.length&&category!=='all'?'<button class="hub-more-results" type="button" data-search-reset>'+esc(s.reset)+'</button>':''):'';
   container.querySelector('[data-search-clear]').hidden=!q;
   if(writeURL){try{const u=new URL(location.href);q?u.searchParams.set('q',q):u.searchParams.delete('q');category!=='all'?u.searchParams.set('type',category):u.searchParams.delete('type');limit>8?u.searchParams.set('shown',limit):u.searchParams.delete('shown');history.replaceState(history.state,'',u.pathname+u.search+u.hash);}catch{}}
   clearTimeout(timer);pendingMeasure=null;if(!q)lastMeasured='';else if(writeURL){pendingMeasure={signature:normalize(q)+'|'+category,category,result_count:hits.length,trigger};if(trigger==='typing')timer=setTimeout(measure,600);else measure();}
  }
  input.addEventListener('compositionstart',()=>{composing=true;});input.addEventListener('compositionend',()=>{composing=false;limit=8;update(true);});input.addEventListener('input',()=>{if(!composing){limit=8;update(true);}});
  input.addEventListener('keydown',e=>{if(e.isComposing)return;if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('a')?.focus();}else if(e.key==='Escape'){input.value='';category='all';limit=8;update(true);}});
  container.querySelector('form').addEventListener('submit',e=>{e.preventDefault();update(true,'submit');results.querySelector('a')?.focus();});
  container.querySelector('[data-search-clear]').addEventListener('click',()=>{input.value='';category='all';limit=8;update(true);input.focus();});
  filters.addEventListener('click',e=>{const b=e.target.closest('[data-search-type]');if(b){category=b.dataset.searchType;limit=8;update(true,'filter');filters.querySelector('[data-search-type="'+category+'"]')?.focus();}});
  searchClickBindings.set(results,a=>{
   if(!container.isConnected||!container.contains(results))return;
   const position=[...results.querySelectorAll('a')].indexOf(a)+1,hit=rankResults(entries,input.value.trim(),category)[position-1];
   if(!hit||a.dataset.searchId!==String(hit.entry.id)||a.getAttribute('href')!==hit.url)return;
   measure();root.KD_METRICS?.emit('search_result_click',{category:NAV_CATEGORIES.includes(hit.entry.category)?hit.entry.category:'other',position});
  });
  results.addEventListener('click',e=>{if(e.target.closest('.hub-more-results')){const reset=e.target.closest('[data-search-reset]');if(reset)category='all';else limit+=8;const old=limit-8;update(true);if(!reset)results.querySelectorAll('a')[old]?.focus();}});
  results.addEventListener('keydown',e=>{const anchors=[...results.querySelectorAll('a')],index=anchors.indexOf(e.target);if(e.key==='Escape'){e.preventDefault();input.focus();}else if(index>=0&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?anchors.length-1:index+(e.key==='ArrowDown'?1:-1);if(next<0)input.focus();else anchors[Math.min(next,anchors.length-1)]?.focus();}});
  update(false);return{update};
 }

 const promises={},researchPromises={};
 function baseCatalog(l){return promises[l]||(promises[l]=fetch('/data/catalog/'+l+'.json?v='+encodeURIComponent(root.__V||'2026100621'),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Search index unavailable');return r.json();}).catch(e=>{delete promises[l];throw e;}));}
 function mergeResearchCatalog(entries,payload,l){
  if(!['ko','en','ja','zh-tw'].includes(l)||payload?.locale!==l||!Array.isArray(payload.items))return entries;
  const merged=entries.slice(),urls=new Set(entries.map(e=>e.url)),ids=new Set(entries.map(e=>e.id).filter(Boolean));
  const allowed=l==='ko'?/^\/(?:ko\/)?research\/(?:academy\/|advanced-truegold\/)?$/:new RegExp('^/'+l+'/research/(?:academy/|advanced-truegold/)?$');
  for(const entry of payload.items){
   if(!entry||entry.category!=='research'||typeof entry.id!=='string'||!entry.id.trim()||typeof entry.title!=='string'||!entry.title.trim()||typeof entry.url!=='string'||!entry.url.startsWith('/')||entry.url.startsWith('//')||entry.url.includes('\\'))continue;
   let target;try{target=new URL(entry.url,'https://kingshotdata.kr');}catch{continue;}
   if(target.origin!=='https://kingshotdata.kr'||!allowed.test(target.pathname)||target.searchParams.get('kdu_item')!==entry.id||urls.has(entry.url)||ids.has(entry.id))continue;
   urls.add(entry.url);ids.add(entry.id);merged.push({id:entry.id,title:entry.title,url:entry.url,description:typeof entry.description==='string'?entry.description:'',aliases:Array.isArray(entry.aliases)?entry.aliases.filter(x=>typeof x==='string'):[],category:'research',image:''});
  }
  return merged;
 }
 function researchCatalog(l){return researchPromises[l]||(researchPromises[l]=fetch('/data/ui/research/catalog.'+l+'.json?v='+encodeURIComponent(root.__V||'2026100621'),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Research search index unavailable');return r.json();}).then(payload=>{if(payload?.locale!==l||!Array.isArray(payload.items))throw Error('Research search index invalid');return payload;}).catch(()=>{delete researchPromises[l];return null;}));}
 function plannerEntry(l){const c={"ko":["성장 플래너","현재 상태에서 목표까지 · 건물·연구 조건과 비용"],"en":["Growth planner","Current state to goal · building and research requirements and costs"],"ja":["育成プラン","現在から目標まで・建物と研究の条件・コスト"],"zh-tw":["成長規劃","從目前狀態到目標，查看建築與研究的條件及費用"]}[l];return {id:'ks:tool:growth-planner',title:c[0],description:c[1],aliases:['planner','성장 계획','育成'],url:(l==='ko'?'':'/'+l)+'/growth-planner/',category:'tools',image:''};}
 async function catalog(l){if(!['ko','en','ja','zh-tw'].includes(l))return baseCatalog(l);return navigationCatalog(l);}
 function card(e,labels){return '<a class="hub-card" href="'+esc(e.url)+'">'+(e.image?'<img src="'+esc(e.image)+'" alt="" width="64" height="64" loading="lazy" decoding="async">':'<span class="hub-mark" aria-hidden="true">↗</span>')+'<span><small>'+esc(labels.categories[e.category])+'</small><strong>'+esc(e.title)+'</strong><span>'+esc(e.description)+'</span></span></a>';}
 async function renderLegacy(container){const l=lang(),c=COPY[l],prefix=l==='ko'?'':'/'+l;const entries=await catalog(l);const updates=await fetch('/data/site-updates.json?v=2026100608').then(r=>r.ok?r.json():[]).catch(()=>[]);if(!container.isConnected)return;
 const tools=entries.filter(e=>e.category==='tools'&&/\/calc-/.test(e.url));const groups=['heroes','buildings','research','gear','pets','masters','items','events'];
 container.innerHTML='<div class="professional-hub"><section class="hub-hero"><p class="hub-eyebrow">KINGSHOT DATA</p><h1>'+esc(c.title)+'</h1><p>'+esc(c.intro)+'</p><form class="hub-search" role="search"><label for="hub-search">'+esc(c.search)+'</label><input id="hub-search" type="search" autocomplete="off" placeholder="'+esc(c.hint)+'" aria-controls="hub-results"><p id="hub-search-status" role="status"></p></form><div id="hub-results" hidden></div></section><section class="hub-section"><div class="hub-section-title"><h2>'+esc(c.tools)+'</h2><a href="'+prefix+'/calculator/">'+esc(c.open)+' →</a></div><div class="hub-grid">'+tools.map(e=>card(e,c)).join('')+'</div></section><section class="hub-section"><h2>'+esc(c.browse)+'</h2><div class="hub-categories">'+groups.map(k=>{const group=entries.filter(e=>e.category===k);const e=(k==='gear'?group.find(e=>/governor-gear/.test(e.url)):null)||group.find(e=>/\/(heroes|buildings|research|pets?|masters|items|events)\/$/.test(e.url))||group[0];return e?'<a href="'+esc(e.url)+'"><strong>'+esc(c.categories[k])+'</strong><span>'+group.length+' '+esc(c.count)+'</span></a>':'';}).join('')+'</div></section><div id="hub-personal"></div><section class="hub-section hub-code"><div><p class="hub-eyebrow">GIFT CODES</p><h2>'+esc(c.codes)+'</h2><p>'+esc(c.codeText)+'</p></div><a class="hub-button" href="/'+l+'/guides/kingshot-giftcode.html">'+esc(c.open)+' →</a></section><section class="hub-section"><div class="hub-section-title"><h2>'+esc(c.guides)+'</h2><a href="/'+l+'/guides/">'+esc(c.open)+' →</a></div><div class="hub-grid">'+entries.filter(e=>e.category==='guides'&&/f2p-guide|bearhunt|transfer\.html/.test(e.url)).slice(0,3).map(e=>card(e,c)).join('')+'</div></section></div>';
 const updatesHost=container.querySelector('.professional-hub');if(updates.length)updatesHost.insertAdjacentHTML('beforeend','<section class="hub-section"><h2>'+({ko:'사이트 업데이트',en:'Site updates',ja:'サイト更新',"zh-tw":'網站更新'})[l]+'</h2><ul>'+updates.map(u=>'<li><time>'+esc(u.date)+'</time> · <a href="'+esc((l==='ko'?'':'/'+l)+u.url)+'">'+esc(u.titles[l])+'</a></li>').join('')+'</ul></section>');
 const input=container.querySelector('#hub-search'),results=container.querySelector('#hub-results'),status=container.querySelector('#hub-search-status');let timer;
 function update(){const q=input.value.trim();const hits=legacySearch(entries,q);results.hidden=!q;results.innerHTML=q?'<div class="hub-grid">'+hits.slice(0,18).map(e=>card(e,c)).join('')+'</div>':'';status.textContent=q?(hits.length?hits.length+' '+c.count:c.empty):'';clearTimeout(timer);if(q)timer=setTimeout(()=>root.KD_METRICS?.emit('search',{result_count:hits.length}),600);}
 input.addEventListener('input',update);input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('a')?.focus();}if(e.key==='Escape'){input.value='';update();}});container.querySelector('form').addEventListener('submit',e=>{e.preventDefault();results.querySelector('a')?.focus();});
 input.value=new URLSearchParams(location.search).get('q')||'';update();root.dispatchEvent(new CustomEvent('kd:page-ready'));return container;
 }
 const HOME={
 'zh-tw':{title:'Kingshot 遊戲資料',intro:'找到下一步成長所需的資訊。',hint:'搜尋英雄、建築、研究、道具',primary:'熱門資料',buildings:'建築 · TG',buildingNote:'等級、資源、時間',heroes:'英雄比較',heroNote:'{n} 位英雄 · 技能與兵種',research:'研究',researchNote:'條件、費用、效果',other:'更多資料',personal:'我的成長紀錄',personalHint:'目標、收藏、最近瀏覽',tools:'計算器',paused:'限定範圍',pausedTools:'建築資源、訓練時間與英雄裝備材料',pausedHint:'建築僅計算已核實的一般階段。訓練與英雄裝備使用自行輸入的數值。結果不會另存。',guides:'攻略與活動',guideMore:'展開推薦攻略',updates:'網站更新',more:'更多結果',shown:'顯示 {shown} / {total} 筆',searchLabel:'全站搜尋',ready:'請輸入搜尋詞。',empty:'找不到結果，請嘗試其他名稱或別名。'},
 ko:{title:'킹샷 데이터',intro:'다음 성장에 필요한 정보를 찾아보세요.',hint:'영웅·건물·연구·아이템 검색',primary:'자주 찾는 정보',buildings:'건물 · TG',buildingNote:'레벨·자원·시간',heroes:'영웅 비교',heroNote:'{n}명 · 스킬·병종',research:'연구',researchNote:'조건·비용·효과',other:'다른 데이터',personal:'나의 성장 기록',personalHint:'목표 · 즐겨찾기 · 최근 본 정보',tools:'계산기',paused:'범위 제한',pausedTools:'건물 자원 · 훈련 시간 · 영웅 장비 재료',pausedHint:'건물은 검증된 일반 단계만, 훈련과 영웅 장비는 직접 입력한 값만 계산합니다. 새 결과는 저장하지 않습니다.',guides:'공략·이벤트',guideMore:'추천 공략 펼치기',updates:'사이트 업데이트',more:'결과 더 보기',shown:'{shown} / {total}개 표시',searchLabel:'통합 검색',ready:'검색어를 입력하세요.',empty:'검색 결과가 없습니다. 다른 이름이나 별칭을 입력하세요.'},
 en:{title:'Kingshot Data',intro:'Find what you need for your next upgrade.',hint:'Search heroes, buildings, research or items',primary:'Start here',buildings:'Buildings · TG',buildingNote:'Resources & build times',heroes:'Compare heroes',heroNote:'{n} heroes · skills & troops',research:'Research',researchNote:'Requirements, costs & effects',other:'More data',personal:'My progress',personalHint:'Goals · favorites · recent pages',tools:'Calculators',paused:'Limited scope',pausedTools:'Building resources, training time and hero gear',pausedHint:'Only checked building stages are included. Training and gear use your own inputs. New results are not saved.',guides:'Guides & events',guideMore:'Browse recommended guides',updates:'Site updates',more:'Show more results',shown:'Showing {shown} of {total}',searchLabel:'Search all content',ready:'Enter a name or keyword.',empty:'No results. Try another name or alias.'},
 ja:{title:'Kingshot データ',intro:'次の育成に必要な情報を探しましょう。',hint:'英雄・建物・研究・アイテムを検索',primary:'よく使う情報',buildings:'建物・TG',buildingNote:'レベル別の資源・時間',heroes:'英雄を比較',heroNote:'{n}名・スキル・兵種',research:'研究',researchNote:'条件・コスト・効果',other:'その他のデータ',personal:'マイ育成記録',personalHint:'目標・お気に入り・閲覧履歴',tools:'計算機',paused:'範囲限定',pausedTools:'建物資源・訓練時間・英雄装備素材',pausedHint:'建物は検証済みの通常段階、訓練と英雄装備は入力値のみを計算します。新しい結果は保存しません。',guides:'ガイド・イベント',guideMore:'おすすめガイドを開く',updates:'サイト更新',more:'検索結果をさらに表示',shown:'{total}件中 {shown}件を表示',searchLabel:'サイト内検索',ready:'名前やキーワードを入力してください。',empty:'一致する結果がありません。別の名前や別名を入力してください。'}
 };
 const blockedTool=e=>/\/calc-(?:building|hero-gear|training)\/$/.test(e.url);
 function heroCount(entries){return new Set(entries.filter(e=>e.category==='heroes'&&/\/(?:en\/|ja\/|ko\/|zh-tw\/)?hero\/[^/]+\/$/.test(e.url)).map(e=>e.url)).size;}
 function searchSnippet(value){const text=String(value||'').replace(/\s+/g,' ').trim(),chars=Array.from(text);if(chars.length<=160)return text;let head=chars.slice(0,159).join('');const boundary=head.lastIndexOf(' ');if(boundary>=120)head=head.slice(0,boundary);return head.trimEnd()+'…';}
 function homeCard(e,l,searchResult=false){const c=COPY[l],h=HOME[l],paused=e.category==='tools'&&blockedTool(e);const description=e.description;return '<a '+(e.id==='ks:tool:growth-planner'?'data-router-ignore="true" ':'')+'class="hub-card hub-compact-card" href="'+esc(e.url)+'">'+(e.image?'<img src="'+esc(e.image)+'" alt="" width="40" height="40" loading="lazy" decoding="async">':'')+'<span><small>'+esc(c.categories[e.category]||'')+(paused?' · '+esc(h.paused):'')+'</small><strong>'+esc(e.title)+'</strong><span class="hub-result-description">'+esc(searchResult?searchSnippet(description):description)+'</span></span></a>';}
 function homeMarkup(entries,l,updates=[]){
  const c=COPY[l],h=HOME[l];if(!h)throw Error('Home layout is limited to ko/en/ja');const prefix=l==='ko'?'':'/'+l;
  const pick=(category,pattern)=>entries.find(e=>e.category===category&&pattern.test(e.url));
  const main=[{key:'buildings',entry:pick('buildings',/\/buildings\/$/),title:h.buildings,note:h.buildingNote},{key:'heroes',entry:pick('heroes',/\/heroes\/$/),title:h.heroes,note:h.heroNote.replace('{n}',heroCount(entries))},{key:'research',entry:pick('research',/\/research\/$/),title:h.research,note:h.researchNote}];
  const groups=['gear','pets','masters','items','events'];const tools=entries.filter(e=>e.category==='tools'&&/\/calc-/.test(e.url));
  const toolLink=e=>'<a href="'+esc(e.url)+'"'+(blockedTool(e)?' data-calculation-state="scoped"':'')+'><span>'+esc(e.title)+'</span>'+(blockedTool(e)?'<small>'+esc(h.paused)+'</small>':'<span aria-hidden="true">›</span>')+'</a>';
  const guides=entries.filter(e=>e.category==='guides'&&/f2p-guide|bearhunt|transfer\.html/.test(e.url)).slice(0,3);
  return '<div class="professional-hub kd-home-v2 kd-home-v3" data-home-locale="'+l+'"><section class="hub-hero"><h1>'+esc(h.title)+'</h1><p class="hub-intro">'+esc(h.intro)+'</p><form class="hub-search" role="search"><label class="hub-sr-only" for="hub-search">'+esc(h.searchLabel)+'</label><div class="hub-search-field"><input id="hub-search" type="search" autocomplete="off" inputmode="search" maxlength="200" placeholder="'+esc(h.hint)+'" aria-controls="hub-results" aria-describedby="hub-search-status"><button type="button" data-search-clear hidden aria-label="'+esc(SEARCH_COPY[l].clear)+'">×</button><button type="submit" class="hub-search-submit">'+esc(SEARCH_COPY[l].submit)+'</button></div><p id="hub-search-status" role="status" aria-live="polite"></p></form><div class="hub-search-filters" aria-label="'+esc(SEARCH_COPY[l].filter)+'" hidden></div><div id="hub-results" hidden></div></section>'+
   '<nav class="hub-primary" aria-label="'+esc(h.primary)+'">'+main.filter(x=>x.entry).map(x=>'<a href="'+esc(x.entry.url)+'" data-home-primary="'+x.key+'"><strong>'+esc(x.title)+'</strong><span>'+esc(x.note)+'</span><i aria-hidden="true">↗</i></a>').join('')+'</nav>'+
   '<section class="hub-section hub-more-data"><h2>'+esc(h.other)+'</h2><nav class="hub-category-links">'+groups.map(k=>{const group=entries.filter(e=>e.category===k),e=(k==='gear'?group.find(e=>/governor-gear/.test(e.url)):null)||group.find(e=>/\/(pets?|masters|items|events)\/$/.test(e.url))||group[0];return e?'<a href="'+esc(e.url)+'">'+esc(c.categories[k])+' <span aria-hidden="true">›</span></a>':'';}).join('')+'<a href="/'+l+'/events/calendar/">'+esc(({ko:'이벤트 일정 · KvK · 이민',en:'Event calendar · KvK · Transfer',ja:'イベント日程・KvK・移民','zh-tw':'活動日程 · KvK · 移民'})[l])+'</a><a href="/'+l+'/alliance/tech/">'+esc(({ko:'연맹 기술',en:'Alliance technology',ja:'同盟技術','zh-tw':'聯盟科技'})[l])+'</a></nav></section>'+
   '<section class="hub-section hub-home-tools"><div class="hub-section-title"><h2>'+esc(h.tools)+'</h2><a href="'+prefix+'/calculator/">'+esc(c.open)+' →</a></div><div class="hub-tool-links">'+tools.filter(e=>!blockedTool(e)).map(toolLink).join('')+'</div><details class="hub-disclosure hub-paused-tools"><summary>'+esc(h.pausedTools)+'</summary><p>'+esc(h.pausedHint)+'</p><div class="hub-tool-links">'+tools.filter(blockedTool).map(toolLink).join('')+'</div></details></section>'+
   '<details class="hub-disclosure hub-progress-disclosure" data-home-personal><summary><strong>'+esc(h.personal)+'</strong><span>'+esc(h.personalHint)+'</span></summary><div id="hub-personal"></div></details>'+
   '<section class="hub-section hub-help"><div class="hub-utility-nav"><a href="/'+l+'/guides/kingshot-giftcode.html"><strong>'+esc(c.codes)+'</strong><span>'+esc(c.codeText)+'</span></a><a href="/'+l+'/guides/"><strong>'+esc(h.guides)+'</strong><span>'+esc(c.open)+' →</span></a></div><details class="hub-disclosure"><summary>'+esc(h.guideMore)+'</summary><div class="hub-grid">'+guides.map(e=>homeCard(e,l)).join('')+'</div></details></section>'+
   (updates.length?'<details class="hub-disclosure hub-updates"><summary>'+esc(h.updates)+'</summary><ul>'+updates.map(u=>'<li><time>'+esc(u.date)+'</time> · <a href="'+esc(prefix+u.url)+'">'+esc(u.titles[l])+'</a></li>').join('')+'</ul></details>':'')+'</div>';
 }
 let renderTicket=0;
 async function render(container){
  const l=lang();const ticket=++renderTicket,pathname=location.pathname;
  try{const [entries,updates]=await Promise.all([catalog(l),fetch('/data/site-updates.json?v=2026100608').then(r=>r.ok?r.json():[]).catch(()=>[])]);
   if(!container.isConnected||ticket!==renderTicket||pathname!==location.pathname)return;
   const previous=container.querySelector('#hub-search'),draft=previous?.value||'',focused=!!previous&&document.activeElement===previous,caret=focused?[previous.selectionStart,previous.selectionEnd]:null,keepDraft=!!draft&&!new URLSearchParams(location.search).has('q');
   const originalHome=homeMarkup(entries,l,updates);
   container.innerHTML=root.KD_EDITORIAL?root.KD_EDITORIAL.markup(l,originalHome):originalHome;const searchUI=bindUnifiedSearch(container,entries,l),input=container.querySelector('#hub-search');
   if(root.KD_EDITORIAL)root.KD_EDITORIAL.bind(container,l);
   if(keepDraft){input.value=draft.slice(0,200);searchUI.update(true);}if(focused){input.focus({preventScroll:true});if(keepDraft&&caret?.every(Number.isInteger)){try{input.setSelectionRange(Math.min(caret[0],input.value.length),Math.min(caret[1],input.value.length));}catch{}}}
   root.dispatchEvent(new CustomEvent('kd:page-ready'));return container;
  }catch(error){if(!container.isConnected||ticket!==renderTicket||pathname!==location.pathname)return;const c=SEARCH_COPY[l];if(!container.querySelector('.hub-hero')){const p=l==='ko'?'':'/'+l;container.innerHTML=homeMarkup([{category:'buildings',url:'/'+l+'/buildings/'},{category:'heroes',url:p+'/heroes/'},{category:'research',url:p+'/research/'}],l,[]);}let note=container.querySelector('[data-search-error]');if(!note){note=document.createElement('p');note.dataset.searchError='';note.setAttribute('role','alert');container.querySelector('.hub-hero').append(note);}note.innerHTML=esc(c.unavailable)+' <button type="button">'+esc(c.retry)+'</button>';note.querySelector('button').addEventListener('click',()=>{note.remove();render(container);},{once:true});}
 }
 function syncHomeClass(doc){doc.body?.classList.toggle('kd-home-view',!!doc.querySelector('#content > .kd-home-v2'));}
 if(typeof document!=='undefined'&&typeof root.MutationObserver==='function'){
  const install=()=>{syncHomeClass(document);const content=document.getElementById('content');if(content)new root.MutationObserver(()=>syncHomeClass(document)).observe(content,{childList:true});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
  root.addEventListener('kd:page-ready',()=>syncHomeClass(document));
 }
 const api={render,search,rankResults,catalog,lang,COPY,esc,card,homeMarkup,heroCount};if(typeof module==='object'&&module.exports)module.exports={search,legacySearch,rankResults,normalize,compact,safeURL,bindUnifiedSearch,homeMarkup,heroCount,blockedTool,homeCard,syncHomeClass,searchSnippet,mergeResearchCatalog};else root.KD_HUB=api;
})(typeof window!=='undefined'?window:this);

// Independent first-party sponsor bootstrap. Existing HTML and hub behavior stay intact.
// Campaign eligibility is decided only by the exact-path allowlist in buffhub.json.
(function (root) {
 'use strict';
 if (!root || !root.document?.head || root.KD_SPONSORS || root.__kdSponsorLoading) return;
 root.__kdSponsorLoading = true;
 let finish;
 root.__kdSponsorReady = new Promise(resolve => { finish = resolve; });
 const script = root.document.createElement('script');
 script.src = '/js/sponsors.js?v=buffhub-20261119-v2';
 script.async = true;
 script.onload = () => { Promise.resolve(root.KD_SPONSORS?.ready).then(() => finish(true), () => finish(false)); };
 script.onerror = () => { root.__kdSponsorLoading = false; finish(false); };
 root.document.head.appendChild(script);
})(typeof window === 'undefined' ? null : window);
