(function(root){
 'use strict';if(root.__kdPrivacy)return;root.__kdPrivacy=true;
 const key='KSD_CONSENT_V1',id='G-TMGDGSEWW6';
 // Enable only after the exact GA4 stream's Enhanced Measurement is disabled and recorded.
 // send_page_view:false alone does not stop history pageviews or raw site-search events.
 const STREAM_PRIVACY_VERIFIED=true;
 let choice=null,transportReady=false,loaded=false,loadFailed=false,pending=[],panel,setting;
 const copies={ko:['분석 설정','방문 통계 수집을 허용할까요? 검색 원문과 저장한 목표 내용은 보내지 않습니다. 성장 기록과 즐겨찾기는 선택과 관계없이 이 브라우저에 저장됩니다.','분석 허용','거절','현재 방문 통계 전송은 중지되어 있습니다. 선택한 설정은 이 브라우저에 보관됩니다.'],en:['Analytics settings','Allow usage analytics? Search text and saved plan details are not sent. Progress and favorites stay in this browser regardless of this choice.','Allow analytics','Decline','Usage analytics transmission is currently paused. Your preference stays in this browser.'],ja:['分析設定','利用統計の収集を許可しますか？検索文や保存した計画の内容は送信しません。育成記録とお気に入りは選択に関わらずこのブラウザに保存します。','分析を許可','拒否','現在、利用統計の送信は停止しています。設定はこのブラウザに保存します。'],'zh-tw':['分析設定','是否允許收集使用統計？不傳送搜尋原文或已儲存計畫內容。無論此選擇為何，成長紀錄與收藏僅儲存在此瀏覽器。','允許分析','拒絕','目前已暫停傳送使用統計。設定將保存在此瀏覽器。']};
 function refreshLocale(){const lang=root.location.pathname.match(/^\/(ko|en|ja|zh-tw)(?:\/|$)/i)?.[1]?.toLowerCase()||'ko',copy=copies[lang]||copies.ko;if(!panel)return;panel.lang=lang==='zh-tw'?'zh-Hant':lang;panel.setAttribute('aria-label',copy[0]);panel.querySelector('[data-privacy-description]').textContent=copy[1];const note=panel.querySelector('.kd-privacy-note');if(note)note.textContent=copy[4];panel.querySelector('[data-allow]').textContent=copy[2];panel.querySelector('[data-decline]').textContent=copy[3];if(setting){setting.textContent=copy[0];setting.lang=panel.lang;}}
 function read(){try{return JSON.parse(root.localStorage.getItem(key));}catch(_){return null;}}
 function allowed(){return choice?.analytics===true&&read()?.analytics===true;}
 function production(){return root.location.hostname==='kingshotdata.kr';}
 function context(){const language=root.location.pathname.match(/^\/(ko|en|ja|zh-tw)(?:\/|$)/)?.[1]||'ko',type=root.KD_METRICS?.pageType()||'other';return{page_location:'https://kingshotdata.kr/'+language+'/'+type+'/',page_referrer:'',page_title:'KingShotData | '+type,ignore_referrer:true};}
 function canRecord(){return STREAM_PRIVACY_VERIFIED&&production()&&allowed()&&!loadFailed&&!root['ga-disable-'+id];}
 function canSend(){return canRecord()&&transportReady;}
 function send(name,params){if(!canRecord())return false;const event=root.KD_METRICS?.clean(name,params);if(!event)return false;const data={...event.params,...context(),send_to:id};if(!transportReady){if(['page_view','detail_view','planner_enter'].includes(event.name))return false;if(pending.length>=32)return false;pending.push({name:event.name,data});return true;}root.gtag('event',event.name,data);return true;}
 function status(){return{provider:'ga4',measurementId:id,configured:true,consent:allowed()?'allowed':choice?'declined':'unset',enabled:canSend(),reason:!STREAM_PRIVACY_VERIFIED?'stream_privacy_unverified':!production()?'nonproduction':!allowed()?'consent_required':transportReady?'ready':loadFailed?'load_failed':'loading'};}
 function notify(){root.dispatchEvent(new CustomEvent('kd:analytics-consent'));}
 // Consent updates must still reach an initialized tag after the event gate
 // closes. This private path accepts no measurement events.
 function analyticsConsent(action,state){
  function command(){root.dataLayer.push(arguments);}
  command('consent',action,{analytics_storage:state,ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 }
 function apply(value,explicit=false){
  const wasEnabled=root.__gaLoaded&&!root['ga-disable-'+id];
  choice=value;const enabled=STREAM_PRIVACY_VERIFIED&&production()&&allowed();root['ga-disable-'+id]=!enabled;
  if(!enabled){
   transportReady=false;pending=[];
   if(wasEnabled)analyticsConsent('update','denied');
   return;
  }
  if(root.__gaLoaded){
   transportReady=loaded;
   if(!wasEnabled)analyticsConsent('update','granted');
   // A failed load can be retried only by an explicit Allow action. Keep
   // the one existing configuration and use the same URL and permissions.
   if(!loadFailed||!explicit)return;
  }else{
   root.__gaLoaded=true;root.dataLayer=root.dataLayer||[];root.gtag=function(){if(allowed()&&!root['ga-disable-'+id])root.dataLayer.push(arguments);};
   analyticsConsent('default','granted');root.gtag('js',new Date());root.gtag('config',id,{...context(),send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,url_passthrough:false});
  }
  loadFailed=false;
  const s=root.document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;s.referrerPolicy='no-referrer';s.onload=()=>{loaded=true;transportReady=allowed()&&!root['ga-disable-'+id];const batch=pending;pending=[];if(transportReady){for(const event of batch){if(!canSend())break;root.gtag('event',event.name,event.data);}notify();}};s.onerror=()=>{loadFailed=true;transportReady=false;pending=[];s.remove?.();};root.document.head.appendChild(s);
 }
 // Google supplies the revocation link on eligible pages. An excluded page
 // has no AdSense runtime; leave that document before consulting the CMP.
 // https://developers.google.com/funding-choices/fc-api-docs
 const adChoices={
  ko:['광고 개인정보 설정으로 이동','광고 개인정보 설정','이 브라우저에서 Google의 유럽 규정 메시지를 사용할 수 있는지 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.','이 브라우저에는 Google의 유럽 규정 메시지가 적용되지 않습니다.','Google 메시지에서 기존 선택을 변경하거나 동의를 철회할 수 있습니다. 아래 버튼을 누르면 기존 동의 기록을 지우고 메시지를 다시 요청합니다.','개인정보 및 쿠키 설정','다시 확인'],
  en:['Go to ad privacy settings','Ad privacy settings','We can’t confirm whether Google’s European regulations message is available in this browser. Try again in a moment.','Google’s European regulations message does not apply in this browser.','Use Google’s message to change your choices or withdraw consent. Pressing the button clears your previous consent record and requests the message again.','Privacy and cookie settings','Check again'],
  ja:['広告のプライバシー設定へ','広告のプライバシー設定','このブラウザで Google の欧州規制に関するメッセージを利用できるか確認できません。しばらくしてから再度お試しください。','このブラウザでは Google の欧州規制に関するメッセージは適用されません。','Google のメッセージで選択の変更や同意の撤回ができます。ボタンを押すと以前の同意記録を消去し、メッセージの再表示をリクエストします。','プライバシーと Cookie の設定','再確認'],
  'zh-tw':['前往廣告隱私設定','廣告隱私設定','無法確認此瀏覽器是否可使用 Google 的歐洲法規訊息。請稍後再試。','此瀏覽器不適用 Google 的歐洲法規訊息。','您可以在 Google 訊息中變更選擇或撤回同意。按下按鈕會清除先前的同意紀錄並要求再次顯示訊息。','隱私權與 Cookie 設定','重新確認']
 };
 function googleSettings(){
  const doc=root.document;
  if(!doc.documentElement)return;
  const language=()=>root.location.pathname.match(/^\/(en|ja|zh-tw)(?:\/|$)/i)?.[1]?.toLowerCase()||'ko';
  if(!doc.head.querySelector('script[src^="https://pagead2.googlesyndication.com/pagead/js/"]')){
   const link=doc.createElement('a');
   link.setAttribute('data-kd-google-settings','');link.setAttribute('data-router-ignore','true');
   link.style.cssText='display:inline-flex;align-items:center;min-height:44px;margin:4px 10px;text-decoration:underline';
   function localize(){
    const lang=language();
    link.textContent=adChoices[lang][0];link.href=(lang==='ko'?'/':'/'+lang+'/')+'?privacy=google';
   }
   localize();root.addEventListener('kd:page-ready',localize);
   (doc.querySelector('footer')||doc.body).appendChild(link);
   return;
  }
  // A link or reload alone must never reset a visitor’s consent.
  if(!/^\/(?:(?:en|ja|zh-tw)\/)?$/.test(root.location.pathname)||new URLSearchParams(root.location.search).get('privacy')!=='google')return;
  const copy=adChoices[language()],box=doc.createElement('section'),title=doc.createElement('strong'),note=doc.createElement('p'),review=doc.createElement('button'),retry=doc.createElement('button');
  box.className='kd-privacy-banner';box.setAttribute('aria-label',copy[1]);title.textContent=copy[1];
  note.setAttribute('role','status');review.type=retry.type='button';review.textContent=copy[5];retry.textContent=copy[6];
  review.setAttribute('data-kd-google-review','');retry.onclick=()=>root.location.reload();
  box.append(title,note,review,retry);panel.before(box);
  function display(state){note.textContent=copy[state];review.hidden=state!==4;retry.hidden=state!==2;}
  display(2);
  let requested=false;
  review.onclick=()=>{
   if(requested||review.hidden)return;
   try{review.hidden=true;root.googlefc.showRevocationMessage();requested=true;box.hidden=true;}catch(_){display(2);}
  };
  root.addEventListener('kd:page-ready',()=>{
   box.hidden=requested||!/^\/(?:(?:en|ja|zh-tw)\/)?$/.test(root.location.pathname)||new URLSearchParams(root.location.search).get('privacy')!=='google';
  });
  const fc=root.googlefc=root.googlefc||{};fc.callbackQueue=fc.callbackQueue||[];
  try{
   fc.callbackQueue.push({CONSENT_API_READY:()=>{
    if(typeof root.__tcfapi!=='function')return;
    try{root.__tcfapi('addEventListener',0,(data,ok)=>{
     if(!ok||!data)return display(2);
     if(data.gdprApplies===false)return display(3);
     display(data.gdprApplies===true&&typeof root.googlefc?.showRevocationMessage==='function'&&data.eventStatus!=='cmpuishown'?4:2);
    });}catch(_){display(2);}
   }});
  }catch(_){display(2);}
 }

 function start(){
  const doc=root.document,style=doc.createElement('style');style.setAttribute('data-kd-privacy-style','');style.textContent='.kd-privacy-banner{position:static;box-sizing:border-box;width:calc(100% - 24px);max-width:760px;margin:12px auto;overflow-wrap:anywhere;background:#fff;color:#172a3a;padding:18px;border:1px solid #a5b6bf;border-radius:14px;box-shadow:0 8px 32px #0003;font:15px/1.6 system-ui}.kd-privacy-banner[hidden]{display:none}.kd-privacy-banner button,.kd-privacy-settings{font:inherit;background:#f1f5f9;color:#173d4a;border:1px solid #9caeb6;border-radius:8px;min-height:44px;padding:8px 16px;margin:4px;cursor:pointer}.kd-privacy-note{font-size:13px;color:#4b5d67}';doc.head.appendChild(style);
  panel=doc.createElement('section');panel.className='kd-privacy-banner';panel.innerHTML='<p data-privacy-description></p>'+(!STREAM_PRIVACY_VERIFIED?'<p class="kd-privacy-note"></p>':'')+'<button type="button" data-allow></button><button type="button" data-decline></button>';const main=doc.querySelector('main');
  if(main?.before)main.before(panel);else doc.body.appendChild(panel);
  setting=doc.createElement('button');setting.type='button';setting.className='kd-privacy-settings';(doc.querySelector('footer')||doc.body).appendChild(setting);refreshLocale();setting.onclick=()=>{refreshLocale();setting.before?.(panel);panel.hidden=false;panel.querySelector('button').focus();};
  function choose(allow){const value={necessary:true,analytics:allow,ads:false};try{root.localStorage.setItem(key,JSON.stringify(value));}catch(_){}apply(value,true);panel.hidden=true;setting.focus({preventScroll:true});notify();}
  panel.querySelector('[data-allow]').onclick=()=>choose(true);panel.querySelector('[data-decline]').onclick=()=>choose(false);const saved=read();panel.hidden=!!saved;apply(saved);googleSettings();
 }
 root.KD_PRIVACY={canRecord,canSend,send,status,refreshLocale,version:'ks-ui12-20261012'};
 root['ga-disable-'+id]=true;
 root.addEventListener('storage',e=>{if(e.key===key){apply(read());notify();}});
 root.addEventListener('kd:page-ready',refreshLocale);root.addEventListener('i18n:changed',refreshLocale);
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window);
