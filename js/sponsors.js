/* First-party sponsor slots. No remote scripts, cookies or purchase tracking. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && !root.KD_SPONSORS) api.boot(root);
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  const VERSION = 'buffhub-20261211-v3';
  const CONFIG_URL = '/data/sponsors/buffhub.json';
  const LOCALES = ['ko', 'en', 'ja', 'zh-tw'];
  const PLACEMENTS = ['guide_after_intro', 'guide_content', 'content_after_intro', 'content_end', 'calculator_result', 'home_hero', 'home_giftcode', 'header_topup', 'mobile_menu_topup'];
  const SURFACES = ['home_hero', 'home_giftcode', 'calculator_result', 'header_topup', 'mobile_menu_topup'];
  const DESTINATIONS = {ko: '/ko/top-up/kingshot.html', en: '/top-up/kingshot.html', ja: '/ja/top-up/kingshot.html', 'zh-tw': '/zh-Hant/top-up/kingshot.html'};
  const LABELS = {ko: '광고', en: 'Sponsored', ja: '広告', 'zh-tw': '廣告'};
  const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' && value.length > 0 && value.length <= 240 && !/[<>\u0000-\u001f]/.test(value);
  function normalizePath(value) {
    if (typeof value !== 'string' || value.length > 240 || !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]*$/.test(value)) return null;
    if (value.includes('//') || value.split('/').some(part => part === '.' || part === '..')) return null;
    return value.replace(/\/index\.html$/, '/');
  }
  function localeFor(pathname) { return pathname.match(/^\/(ko|en|ja|zh-tw)(?:\/|$)/)?.[1] || 'ko'; }
  function validateConfig(config) {
    const errors = [];
    if (!isObject(config)) return ['Campaign must be an object'];
    if (config.schemaVersion !== 1 || config.id !== 'buffhub-kingshot') errors.push('Unknown campaign or schema');
    if (typeof config.enabled !== 'boolean') errors.push('enabled must be boolean');
    if (config.guidesEnabled !== undefined && typeof config.guidesEnabled !== 'boolean') errors.push('guidesEnabled must be boolean');
    if (config.surfacePlacements !== undefined) {
      if (!isObject(config.surfacePlacements)) errors.push('surfacePlacements must be an object');
      else for (const [id, rule] of Object.entries(config.surfacePlacements)) {
        if (!SURFACES.includes(id) || !isObject(rule) || typeof rule.enabled !== 'boolean' || !Array.isArray(rule.paths) || rule.paths.some(p => typeof p !== 'string' || normalizePath(p) !== p) || new Set(rule.paths).size !== rule.paths.length) { errors.push('Invalid exact surface paths: ' + id); continue; }
        if (id === 'calculator_result' && (!isObject(rule.calculators) || Object.keys(rule.calculators).length !== rule.paths.length || rule.paths.some(p => !['charm','gear','pet','building','hero-gear'].includes(rule.calculators[p]) || !new RegExp('^/(?:en/|ja/|zh-tw/)?calc-' + rule.calculators[p] + '/$').test(p)))) errors.push('Invalid calculator result contract');
      }
      for (const locale of LOCALES) for (const id of ['home_hero','home_giftcode','calculator_result','navigation']) {
        const message = config.messages?.[locale]?.[id];
        if (!isObject(message) || (id === 'navigation' ? ['action'] : ['title','description','action']).some(key => !text(message[key]))) errors.push('Missing localized surface copy: ' + locale + '/' + id);
      }
    }
    if (!Array.isArray(config.approvedPaths) || config.approvedPaths.length > 10000 || config.approvedPaths.some(p => typeof p !== 'string' || normalizePath(p) !== p) || new Set(config.approvedPaths).size !== config.approvedPaths.length) errors.push('approvedPaths must contain unique exact static paths');
    if (!Array.isArray(config.placements) || !config.placements.length || config.placements.some(p => !PLACEMENTS.includes(p)) || new Set(config.placements).size !== config.placements.length) errors.push('Unknown placement');
    if (!isObject(config.pathOverrides)) errors.push('pathOverrides must be an object');
    else for (const [path, override] of Object.entries(config.pathOverrides)) {
      if (!Array.isArray(config.approvedPaths) || !config.approvedPaths.includes(path) || !isObject(override) || !Array.isArray(config.placements) || !config.placements.includes(override.placement)) errors.push('Override must target an approved path and enabled placement');
      if (!isObject(override)) continue;
      if (override.selector !== undefined && (typeof override.selector !== 'string' || override.selector.length > 160 || !/^[A-Za-z0-9_#.\- >\[\]="']+$/.test(override.selector))) errors.push('Unsafe placement selector');
    }
    if (config.events?.impression !== 'sponsor_impression' || config.events?.click !== 'sponsor_click') errors.push('Unsupported measurement event');
    if (!isObject(config.viewability) || !Number.isFinite(config.viewability.ratio) || config.viewability.ratio < 0.5 || config.viewability.ratio > 1 || !Number.isInteger(config.viewability.milliseconds) || config.viewability.milliseconds < 1000 || config.viewability.milliseconds > 60000) errors.push('Invalid viewability threshold');
    for (const locale of LOCALES) {
      const creative = config.creatives?.[locale];
      if (!isObject(creative)) { errors.push('Missing creative: ' + locale); continue; }
      if (typeof creative.id !== 'string' || !new RegExp('^buffhub-' + locale + '-[a-z0-9_-]{1,40}$').test(creative.id)) errors.push('Invalid creative ID: ' + locale);
      if (creative.image !== '/img/sponsors/buffhub/buffhub-' + locale + '-728.webp' || creative.image2x !== '/img/sponsors/buffhub/buffhub-' + locale + '-1456.webp') errors.push('Invalid local image: ' + locale);
      try {
        if (typeof creative.href !== 'string') throw Error();
        const url = new URL(creative.href);
        if (url.origin !== 'https://buffhub.com' || url.pathname !== DESTINATIONS[locale] || url.username || url.password || url.hash || url.searchParams.getAll('aff_short').length !== 1 || url.searchParams.get('aff_short') !== 'kingshot' || [...url.searchParams.keys()].some(k => k !== 'aff_short')) throw Error();
      } catch (_) { errors.push('Invalid referral URL: ' + locale); }
      if (creative.label !== LABELS[locale] || ['alt','mobileText','action','newWindow'].some(k => !text(creative[k]))) errors.push('Missing localized disclosure or accessible text: ' + locale);
    }
    return errors;
  }
  function selectCampaign(config, pathname) {
    if (validateConfig(config).length || !config.enabled || config.guidesEnabled === false) return null;
    const path = normalizePath(pathname);
    if (!path || !config.approvedPaths.includes(path)) return null;
    const locale = localeFor(path), override = config.pathOverrides[path];
    return {path, locale, placement: override?.placement || config.placements[0], selector: override?.selector || null, creative: config.creatives[locale]};
  }
  function selectCampaigns(config, pathname) {
    if (validateConfig(config).length || !config.enabled) return [];
    const path = normalizePath(pathname);
    if (!path) return [];
    const locale = localeFor(path), guide = selectCampaign(config, path), selected = guide ? [guide] : [];
    for (const [placement, rule] of Object.entries(config.surfacePlacements || {})) {
      if (!rule.enabled || !rule.paths.includes(path)) continue;
      const message = config.messages[locale][placement.endsWith('topup') ? 'navigation' : placement];
      selected.push({path, locale, placement, calculator: rule.calculators?.[path], message, creative: {...config.creatives[locale], id: 'buffhub-' + locale + '-text-v1'}});
    }
    return selected;
  }
  function findPlacement(doc, selection) {
    if (!selection) return null;
    if (selection.message) {
      const selector = selection.placement === 'calculator_result' ? '[data-kd-calculator-result="' + selection.calculator + '"][data-kd-calculator-valid="true"]' : '[data-kd-sponsor-anchor="' + selection.placement + '"]';
      const anchors = [...doc.querySelectorAll(selector)].filter(node => !node.closest('[hidden]'));
      if (anchors.length !== 1) return null;
      if (selection.placement === 'calculator_result' && anchors[0].dataset.kdCalculatorShortage === 'false') return null;
      return {anchor: anchors[0], mode: selection.placement === 'calculator_result' ? 'after' : 'append'};
    }
    const guide = /^\/(?:ko|en|ja|zh-tw)\/guides\/[^/]+\.html$/.test(selection.path);
    const reader = doc.querySelector('#ks-guide-content');
    const main = reader ? reader.querySelector('main') : doc.querySelector('main') || doc.querySelector('section[aria-label="Truegold Chart"]');
    if (!main || main.closest('[hidden]')) return null;
    if (selection.placement === 'guide_after_intro' && !guide) return null;
    if (selection.selector) {
      let found;
      try { found = main.querySelectorAll(selection.selector); } catch (_) { return null; }
      const anchor = found.length === 1 ? found[0] : null;
      return anchor && !anchor.closest('[hidden],nav,aside,footer,[data-kd-sponsor]') ? {anchor, mode: 'after'} : null;
    }
    if (selection.placement === 'calculator_result') {
      // Results need an explicit stable selector approved per page; never guess a calculator's validity.
      return null;
    }
    if (selection.placement === 'content_end') return {anchor: main, mode: 'append'};
    const hero = main.querySelector('.hero, [data-sponsor-intro], #introduction, #intro');
    if (hero && !hero.closest('[hidden],nav,aside,[data-kd-sponsor]')) return {anchor: hero, mode: 'after'};
    const heading = main.querySelector('h1');
    let anchor = heading?.nextElementSibling, last = null;
    while (anchor?.tagName === 'P' && !anchor.matches('[data-kd-personal]')) { last = anchor; anchor = anchor.nextElementSibling; }
    return last && !last.closest('[hidden],nav,aside,footer,[data-kd-sponsor]') ? {anchor: last, mode: 'after'} : null;
  }
  function boot(root) {
    if (root.KD_SPONSORS) return root.KD_SPONSORS;
    const doc = root.document, records = new Map(), measured = new Set(), removers = [], failedImages = new Set();
    let config = null, frame = null, observer = null, fetchSequence = 0, refreshTimer = null, stylesheetReady = null;
    let visitPath = normalizePath(root.location.pathname), visit = 1, stopped = false, stylesLoaded = false, finishReady;
    const ready = new Promise(resolve => { finishReady = resolve; });
    const listen = (target, name, fn, options) => { target.addEventListener(name, fn, options); removers.push(() => target.removeEventListener(name, fn, options)); };
    const currentSelections = () => selectCampaigns(config, root.location.pathname);
    const signature = selection => JSON.stringify({creative: selection.creative, message: selection.message, viewability: config.viewability});
    function clearImpression(record) { root.clearTimeout(record.timer); record.timer = null; }
    function removeRecord(id) {
      const record = records.get(id);
      if (!record) return;
      clearImpression(record); record.observer?.disconnect(); record.element.remove(); records.delete(id);
    }
    function removeSlots() { for (const id of [...records.keys()]) removeRecord(id); }
    function canonicalMatches(selection) {
      const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
      try { const u = new URL(canonical); return u.origin === 'https://kingshotdata.kr' && normalizePath(u.pathname) === selection.path; } catch (_) { return false; }
    }
    function activeSelection(record) {
      const selected = currentSelections().find(s => s.placement === record.placement);
      if (!selected || !canonicalMatches(selected) || selected.path !== record.path || selected.creative.id !== record.creativeId || signature(selected) !== record.signature) return null;
      const target = findPlacement(doc, selected);
      return target?.anchor === record.anchor ? selected : null;
    }
    function measurementContext(placement) {
      const record = records.get(placement);
      if (!record?.loaded || !record.element.isConnected) return null;
      const selected = activeSelection(record);
      if (!selected) return null;
      return Object.freeze({campaign_id: config.id, creative_id: selected.creative.id, placement_id: placement, page_path: selected.path, language: selected.locale});
    }
    function impression(record) {
      clearImpression(record);
      if (!record.visible || !record.loaded || doc.visibilityState === 'hidden') return;
      const key = visit + '|' + record.path + '|' + record.placement;
      if (measured.has(key) || !root.KD_PRIVACY?.canRecord()) return;
      record.timer = root.setTimeout(() => {
        record.timer = null;
        if (records.get(record.placement) !== record || !record.visible || doc.visibilityState === 'hidden' || !root.KD_PRIVACY?.canRecord()) return;
        const context = measurementContext(record.placement);
        if (context && root.KD_METRICS?.emit(config.events.impression, context)) measured.add(key);
      }, config.viewability.milliseconds);
    }
    function impressions() { records.forEach(impression); }
    function readyStyles() {
      if (stylesheetReady) return stylesheetReady;
      stylesheetReady = new Promise(resolve => {
        const link = doc.createElement('link');
        link.rel = 'stylesheet'; link.href = '/css/buffhub-sponsor.css?v=' + VERSION; link.dataset.kdSponsorStyle = '';
        const timer = root.setTimeout(() => { link.remove(); stylesheetReady = null; stylesLoaded = false; resolve(false); }, 8000);
        link.onload = () => { root.clearTimeout(timer); stylesLoaded = true; resolve(true); };
        link.onerror = () => { root.clearTimeout(timer); link.remove(); stylesheetReady = null; stylesLoaded = false; resolve(false); };
        doc.head.appendChild(link);
      });
      return stylesheetReady;
    }
    function mount(selection, placement) {
      const c = selection.creative, aside = doc.createElement('aside'), label = doc.createElement('span'), a = doc.createElement('a');
      aside.className = 'kd-sponsor'; aside.dataset.kdSponsor = config.id; aside.dataset.sponsorPlacement = selection.placement; aside.dataset.sponsorPath = selection.path;
      aside.lang = selection.locale === 'zh-tw' ? 'zh-Hant' : selection.locale; aside.setAttribute('aria-label', c.label + ' · BUFFHUB');
      label.className = 'kd-sponsor__label'; label.textContent = c.label;
      a.href = c.href; a.target = '_blank'; a.rel = 'sponsored nofollow noopener noreferrer'; a.referrerPolicy = 'no-referrer';
      let img = null;
      if (selection.message) {
        const message = selection.message;
        aside.classList.add('kd-sponsor--compact', 'kd-sponsor--' + selection.placement);
        label.textContent = c.label + ' · BUFFHUB';
        a.className = 'kd-sponsor__cta'; a.textContent = message.action + ' ↗'; a.setAttribute('aria-label', message.action + ' — BUFFHUB (' + c.newWindow + ')');
        aside.append(label);
        if (message.title) {
          const body = doc.createElement('div'), title = doc.createElement('strong'), description = doc.createElement('p');
          body.className = 'kd-sponsor__body'; title.className = 'kd-sponsor__title'; title.textContent = message.title;
          description.className = 'kd-sponsor__description'; description.textContent = message.description; body.append(title, description); aside.append(body);
        }
        aside.append(a);
      } else {
        const art = doc.createElement('span'), mobile = doc.createElement('span'), title = doc.createElement('strong'), action = doc.createElement('span'), newWindow = doc.createElement('span');
        img = doc.createElement('img');
        a.className = 'kd-sponsor__link'; a.setAttribute('aria-label', c.mobileText + ' — ' + c.action + ' (' + c.newWindow + ')');
        art.className = 'kd-sponsor__art'; img.className = 'kd-sponsor__image'; img.width = 728; img.height = 90; img.alt = c.alt; img.decoding = 'async'; img.loading = 'eager'; img.fetchPriority = 'low';
        mobile.className = 'kd-sponsor__mobile'; mobile.setAttribute('aria-hidden','true'); title.textContent = c.mobileText; action.className = 'kd-sponsor__action'; action.textContent = c.action + ' ↗'; mobile.append(title, action);
        newWindow.className = 'kd-sponsor__sr'; newWindow.textContent = c.newWindow;
        art.append(img); a.append(art, mobile, newWindow); aside.append(label, a);
      }
      const record = {element: aside, image: img, path: selection.path, creativeId: c.id, placement: selection.placement, signature: signature(selection), anchor: placement.anchor, mode: placement.mode, loaded: !img, visible: false, observer: null, timer: null};
      records.set(selection.placement, record);
      function allowClick(event) {
        const active = activeSelection(record);
        if (records.get(record.placement) !== record || !aside.isConnected || !active || a.href !== new URL(active.creative.href).href) { event.preventDefault(); removeRecord(record.placement); return false; }
        return true;
      }
      function click(event) {
        if (event.defaultPrevented || (event.type === 'auxclick' ? event.button !== 1 : typeof event.button === 'number' && event.button !== 0)) return;
        if (!allowClick(event) || event.isTrusted !== true) return;
        const context = measurementContext(record.placement);
        if (context && root.KD_PRIVACY?.canRecord()) root.KD_METRICS?.emit(config.events.click, context);
      }
      a.addEventListener('click', click); a.addEventListener('auxclick', click);
      if (img) {
        img.onload = () => { if (records.get(record.placement) === record && img.naturalWidth > 0) { record.loaded = true; aside.dataset.sponsorLoaded = 'true'; impression(record); } };
        img.onerror = () => { if (records.get(record.placement) === record) { failedImages.add(c.image); removeRecord(record.placement); } };
        img.srcset = c.image + ' 728w, ' + c.image2x + ' 1456w'; img.sizes = '(max-width: 760px) calc(100vw - 32px), 728px'; img.src = c.image;
      } else aside.dataset.sponsorLoaded = 'true';
      if (placement.mode === 'append') placement.anchor.append(aside); else placement.anchor.after(aside);
      if (typeof root.IntersectionObserver === 'function') {
        record.observer = new root.IntersectionObserver(entries => {
          if (records.get(record.placement) !== record) return;
          const entry = entries.find(e => e.target === aside); if (!entry) return;
          const visible = entry.isIntersecting && entry.intersectionRatio >= config.viewability.ratio;
          // Threshold changes while already viewable must not restart the continuous second.
          if (visible !== record.visible) { record.visible = visible; impression(record); }
        }, {threshold: [0, config.viewability.ratio, 1]});
        record.observer.observe(aside);
      }
      if (img?.complete && img.naturalWidth > 0) img.onload();
    }
    function mountSync() {
      if (stopped) return false;
      const path = normalizePath(root.location.pathname);
      if (path !== visitPath) { visitPath = path; visit++; measured.clear(); removeSlots(); }
      const selections = currentSelections(), wanted = new Set();
      for (const selected of selections) {
        if (!canonicalMatches(selected) || (!selected.message && failedImages.has(selected.creative.image))) continue;
        if (root.KD_GUIDE_READER && /^\/(ko|en|ja|zh-tw)\/guides\//.test(path) && !doc.querySelector('#ks-guide-content')) continue;
        const placement = findPlacement(doc, selected);
        if (!placement) continue;
        wanted.add(selected.placement);
        const record = records.get(selected.placement);
        if (record?.element.isConnected && record.path === selected.path && record.anchor === placement.anchor && record.signature === signature(selected)) continue;
        removeRecord(selected.placement);
        if (stylesLoaded) mount(selected, placement);
      }
      for (const id of [...records.keys()]) if (!wanted.has(id)) removeRecord(id);
      return records.size > 0;
    }
    async function reconcile() {
      frame = null;
      if (stopped || mountSync()) return;
      if (!currentSelections().length || !await readyStyles() || stopped) return;
      mountSync();
    }
    function schedule() { if (!stopped && frame === null) frame = root.requestAnimationFrame(() => { reconcile().catch(removeSlots); }); }
    async function reload() {
      const turn = ++fetchSequence;
      try {
        const response = await root.fetch(CONFIG_URL, {credentials: 'same-origin', cache: 'no-store'});
        if (!response.ok) throw Error('Campaign unavailable');
        const next = await response.json();
        if (validateConfig(next).length) throw Error('Campaign invalid');
        if (turn !== fetchSequence || stopped) return false;
        config = next;
      } catch (_) { if (turn !== fetchSequence || stopped) return false; config = null; removeSlots(); }
      root.clearTimeout(refreshTimer);
      // A disabled configuration can be re-enabled without requiring a page reload.
      if (!stopped) refreshTimer = root.setTimeout(reload, 60000);
      if (config?.enabled && !observer && typeof root.MutationObserver === 'function') {
        observer = new root.MutationObserver(changes => {
          if (changes.some(change => change.type === 'attributes' || (!change.target.closest?.('[data-kd-sponsor]') && [...change.addedNodes, ...change.removedNodes].some(node => node.nodeType === 1 && !node.matches?.('[data-kd-sponsor]'))))) schedule();
        });
        observer.observe(doc.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-kd-calculator-valid','data-kd-calculator-shortage','hidden']});
      } else if (!config?.enabled && observer) { observer.disconnect(); observer = null; }
      schedule(); return !!config;
    }
    function destroy() { stopped = true; fetchSequence++; root.clearTimeout(refreshTimer); if (frame !== null) root.cancelAnimationFrame(frame); observer?.disconnect(); removeSlots(); removers.forEach(fn => fn()); }
    const prepare = pathname => selectCampaigns(config, pathname).length ? readyStyles() : Promise.resolve(false);
    const api = Object.freeze({version: VERSION, ready, prepare, reload, refresh: schedule, mountSync, measurementContext, destroy, status: () => Object.freeze({configured: !!config, enabled: !!config?.enabled, eligible: !!currentSelections().length, mounted: records.size > 0, placements: [...records.keys()], path: normalizePath(root.location.pathname)})});
    root.KD_SPONSORS = api;
    ['kd:page-ready','kd:calculator-result','popstate','pageshow'].forEach(name => listen(root, name, schedule));
    ['i18n:changed','i18n:ready'].forEach(name => listen(doc, name, schedule));
    listen(root, 'kd:analytics-consent', impressions);
    listen(doc, 'visibilitychange', () => { impressions(); schedule(); });
    const start = () => reload().then(() => currentSelections().length ? readyStyles() : false).then(finishReady, () => finishReady(false));
    if (doc.readyState === 'loading') listen(doc, 'DOMContentLoaded', start, {once: true}); else start();
    return api;
  }
  return {VERSION, LOCALES, PLACEMENTS, normalizePath, localeFor, validateConfig, selectCampaign, selectCampaigns, findPlacement, boot};
});
