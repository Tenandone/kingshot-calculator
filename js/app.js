// /public/js/app.js — SPA Router (History API) for KingshotData.kr
// v2026-03-26 (pet detail served in SPA + preserve .pet-page wrapper)
(function () {
  'use strict';

  function $(sel) { return document.querySelector(sel); }

  var ASSET_VER = window.__NAV_VER || window.__V || 'now';
  function v(url) {
    if (!url) return url;
    if (/^(data:|blob:|#)/i.test(url)) return url;
    try {
      var u = new URL(url, location.origin);
      if (u.searchParams && typeof u.searchParams.set === 'function') {
        u.searchParams.set('v', ASSET_VER);
        return u.pathname + u.search + u.hash;
      }
      return u.pathname + (u.search ? u.search + '&v=' + ASSET_VER : '?v=' + ASSET_VER) + u.hash;
    } catch (_e) {
      return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + ASSET_VER;
    }
  }
  if (!window.v) window.v = v;

  var CALC_CSS_HREF = '/css/calculator.css';

  function finishInitialHydration() {
    document.documentElement.classList.remove('kd-hydrating');
    if (window.__KD_HYDRATION_TIMER__) {
      clearTimeout(window.__KD_HYDRATION_TIMER__);
      window.__KD_HYDRATION_TIMER__ = null;
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var canon = canonicalize(location.href);
    Promise.all([
      ensureI18N(),
      selectAndBuildRoutesFor(canon.pathname)
    ])
      .then(function(results){
        var builtRoutes = results[1];
        startRouter(builtRoutes || {});
        return dispatch();
      })
      .then(finishInitialHydration)
      .catch(function(err){
        console.error('[app bootstrap] failed:', err);
        finishInitialHydration();
      });
  });

  var yearEl = $('#y');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var nav    = $('#primaryNav');
  var toggle = $('#menuToggle');
  if (nav && toggle) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  var inFlightScripts = new Map();

  function normalizeScriptKey(src) {
    try {
      var u = new URL(src, location.origin);
      if (u.searchParams && typeof u.searchParams.delete === 'function') {
        u.searchParams.delete('v');
      }
      return u.origin + u.pathname;
    } catch (_e) {
      return (src || '').split('?')[0];
    }
  }

  function loadScriptOnce(src, opts) {
    if (!src) return Promise.resolve();
    var key = normalizeScriptKey(src);
    if (inFlightScripts.has(key)) return inFlightScripts.get(key);
    var existingScript = Array.from(document.scripts).find(function(s){ return s.src && normalizeScriptKey(s.src) === key; });
    if (existingScript && existingScript.__ksLoadPromise) return existingScript.__ksLoadPromise;
    if (document.readyState !== 'loading' && existingScript) return Promise.resolve();

    var p = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = v(src);
      s.async = true;
      if (opts && opts.type) s.type = opts.type;
      if (opts && opts.integrity) {
        s.integrity = opts.integrity;
        s.crossOrigin = (opts.crossOrigin || 'anonymous');
      }
      s.onload  = function(){ resolve(); };
      s.onerror = function(){ s.remove(); reject(new Error('Failed to load ' + src)); };
      document.head.appendChild(s);
    });

    inFlightScripts.set(key, p);
    var loadingNode = Array.from(document.scripts).find(function(s){return s.src && normalizeScriptKey(s.src) === key;});
    if(loadingNode)loadingNode.__ksLoadPromise=p;
    return p.then(function (r) { return r; }, function (e) {
      inFlightScripts.delete(key);
      throw e;
    });
  }

  function ensureCSS(id, href) {
    return new Promise(function (resolve) {
      var had = document.getElementById(id);
      if (had) return resolve(had);
      var link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = v(href);
      link.onload = function () { resolve(link); };
      link.onerror = function () { resolve(link); };
      document.head.appendChild(link);
    });
  }
  if (!window.ensureCSS) window.ensureCSS = ensureCSS;

  function removeCSS(id) {
    var node = document.getElementById(id);
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  var HTML_CACHE_MAX = 32;
  var htmlCache = new Map();
  function setHtmlCache(key, val) {
    htmlCache.set(key, val);
    if (htmlCache.size > HTML_CACHE_MAX) {
      var firstKey = htmlCache.keys().next().value;
      htmlCache.delete(firstKey);
    }
  }
  function loadHTML(candidates) {
    return (function loop(i){
      if (i >= candidates.length) return Promise.resolve(null);
      var rawPath = candidates[i];
      var cacheKey = rawPath + '|v=' + ASSET_VER;
      if (htmlCache.has(cacheKey)) return Promise.resolve(htmlCache.get(cacheKey));

      var path = v(rawPath);
      return fetch(path, { cache: 'no-store' }).then(function(r){
        if (r.ok) return r.text().then(function(text){
          setHtmlCache(cacheKey, text);
          return text;
        });
        return loop(i+1);
      }).catch(function(){ return loop(i+1); });
    })(0);
  }

  function escapeAttr(s) {
    return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
  function iconImg(alt, src) {
    return '<img src="' + v(src) + '" alt="' + escapeAttr(alt) + '" class="cat-icon__img" loading="lazy" decoding="async" width="256" height="256">';
  }

  function getCurrentContentLang() {
    try {
      var pathLang = detectLangFromPath(location.pathname);
      if (pathLang === 'ko') return 'ko';
      if (pathLang === 'ja') return 'ja';
      if (pathLang === 'zh-TW') return 'zh-tw';
      if (pathLang === 'en') return 'en';
    } catch (_) {}

    try {
      var htmlLang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
      if (htmlLang === 'ko' || htmlLang.indexOf('ko-') === 0) return 'ko';
      if (htmlLang === 'ja' || htmlLang.indexOf('ja-') === 0) return 'ja';
      if (htmlLang === 'zh-tw' || htmlLang === 'zh-hant' || htmlLang === 'tw') return 'zh-tw';
      if (htmlLang === 'en' || htmlLang.indexOf('en-') === 0) return 'en';
    } catch (_) {}

    try {
      var dataLang = (document.documentElement.getAttribute('data-lang') || '').toLowerCase();
      if (dataLang === 'ko' || dataLang.indexOf('ko-') === 0) return 'ko';
      if (dataLang === 'ja' || dataLang.indexOf('ja-') === 0) return 'ja';
      if (dataLang === 'zh-tw' || dataLang === 'zh-hant' || dataLang === 'tw') return 'zh-tw';
      if (dataLang === 'en' || dataLang.indexOf('en-') === 0) return 'en';
    } catch (_) {}

    try {
      var cur = (window.I18N && (window.I18N.current || window.I18N.lang)) || '';
      cur = String(cur).toLowerCase();
      if (cur === 'ko') return 'ko';
      if (cur === 'ja') return 'ja';
      if (cur === 'zh-tw' || cur === 'zh-hant' || cur === 'tw') return 'zh-tw';
      if (cur === 'en') return 'en';
    } catch (_) {}

    try {
      var saved = localStorage.getItem('lang') || '';
      saved = String(saved).toLowerCase();
      if (saved === 'ko') return 'ko';
      if (saved === 'ja') return 'ja';
      if (saved === 'zh-tw' || saved === 'zh-hant' || saved === 'tw') return 'zh-tw';
      if (saved === 'en') return 'en';
    } catch (_) {}

    return 'en';
  }

  function getLocalizedHtmlCandidates(section, slug) {
    var lang = getCurrentContentLang();
    var out = [];
    out.push('/' + lang + '/' + section + '/' + slug + '.html');
    if (lang !== 'en') out.push('/en/' + section + '/' + slug + '.html');
    return out;
  }

  function removeMountedAssetsByKey(assetKey) {
    if (!assetKey) return;
    var nodes = document.querySelectorAll('[data-page-asset-key="' + assetKey + '"]');
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i] && nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
    }
  }

  function absolutizeHref(href) {
    try {
      var u = new URL(href, location.origin);
      if (u.origin === location.origin) return u.pathname + u.search + u.hash;
      return u.href;
    } catch (_) {
      return href;
    }
  }

  function injectHtmlHeadAssets(doc, assetKey) {
    if (!doc || !doc.head) return;
    removeMountedAssetsByKey(assetKey);

    var links = doc.head.querySelectorAll('link[rel="stylesheet"][href]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href');
      if (!href) continue;
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = v(absolutizeHref(href));
      link.setAttribute('data-page-asset-key', assetKey);
      document.head.appendChild(link);
    }

    var styles = doc.head.querySelectorAll('style');
    for (var j = 0; j < styles.length; j++) {
      var cssText = styles[j].textContent || '';
      if (!cssText.trim()) continue;
      var st = document.createElement('style');
      st.textContent = cssText;
      st.setAttribute('data-page-asset-key', assetKey);
      document.head.appendChild(st);
    }
  }

  function stripMountedPageChrome(scope, extraSelectors) {
    var selectors = [
      'header.top',
      'nav.lang',
      'nav.section-tabs',
      '.crumbs'
    ].concat(extraSelectors || []);

    var i, j, nodes;
    for (i = 0; i < selectors.length; i++) {
      nodes = scope.querySelectorAll(selectors[i]);
      for (j = 0; j < nodes.length; j++) {
        if (nodes[j] && nodes[j].parentNode) nodes[j].parentNode.removeChild(nodes[j]);
      }
    }
  }

  function getGuideHrefByLang(slug) {
    var lang = 'en';

    try {
      var pathLang = detectLangFromPath(location.pathname);
      if (pathLang) lang = normalizeLanguage(pathLang);
    } catch (_) {}

    try {
      var i18nLang = (window.I18N && (window.I18N.current || window.I18N.lang)) || '';
      if (i18nLang) lang = normalizeLanguage(i18nLang);
    } catch (_) {}

    try {
      var dataLang = document.documentElement.getAttribute('data-lang') || '';
      if (dataLang) lang = normalizeLanguage(dataLang);
    } catch (_) {}

    try {
      var htmlLang = document.documentElement.getAttribute('lang') || '';
      if (htmlLang) lang = normalizeLanguage(htmlLang);
    } catch (_) {}

    try {
      var savedLang = localStorage.getItem('lang') || '';
      if (savedLang) lang = normalizeLanguage(savedLang);
    } catch (_) {}

    if (lang === 'zh-TW') return '/zh-tw/guides/' + slug + '.html';
    return '/' + lang + '/guides/' + slug + '.html';
  }

  function getPetHrefByLang(slug) {
    var lang = 'en';

    try {
      var pathLang = detectLangFromPath(location.pathname);
      if (pathLang) lang = normalizeLanguage(pathLang);
    } catch (_) {}

    try {
      var i18nLang = (window.I18N && (window.I18N.current || window.I18N.lang)) || '';
      if (i18nLang) lang = normalizeLanguage(i18nLang);
    } catch (_) {}

    try {
      var dataLang = document.documentElement.getAttribute('data-lang') || '';
      if (dataLang) lang = normalizeLanguage(dataLang);
    } catch (_) {}

    try {
      var htmlLang = document.documentElement.getAttribute('lang') || '';
      if (htmlLang) lang = normalizeLanguage(htmlLang);
    } catch (_) {}

    try {
      var savedLang = localStorage.getItem('lang') || '';
      if (savedLang) lang = normalizeLanguage(savedLang);
    } catch (_) {}

    if (lang === 'zh-TW') return '/zh-tw/pet/' + slug;
    return '/' + lang + '/pet/' + slug;
  }

  function isPetDetailPath(pathname) {
    var p = String(pathname || '');
    return (
      /^\/pet\/[^\/?#]+(?:\.html)?$/i.test(p) ||
      /^\/(ko|en|ja|zh-tw|zh-TW)\/pet\/[^\/?#]+(?:\.html)?$/i.test(p)
    );
  }

  function isMastersDetailPath(pathname) {
    var p = String(pathname || '');
    return (
      /^\/masters\/[^\/?#]+(?:\.html)?$/i.test(p) ||
      /^\/(ko|en|ja|zh-tw|zh-TW)\/masters\/[^\/?#]+(?:\.html)?$/i.test(p)
    );
  }

  function renderPetDetail(el, slug, lang, token) {
    var safeSlug = stripHtmlExt(String(slug || '').replace(/^\/+|\/+$/g, ''));
    var langFolder = normalizeLangFolder(lang || getCurrentContentLang());

    if (!safeSlug) {
      el.innerHTML = '<div class="placeholder"><h2>Pet</h2><p class="muted">잘못된 펫 경로입니다.</p></div>';
      return Promise.resolve();
    }

    return window.KD_ROUTE_MOUNT_LOCALIZED_HTML(el, {
      token: token,
      candidates: [
        '/' + langFolder + '/pet/' + safeSlug + '.html',
        '/en/pet/' + safeSlug + '.html'
      ],
      pageURL: '/' + langFolder + '/pet/' + safeSlug,
      assetKey: 'pet-' + langFolder + '-' + safeSlug,
      routeType: 'pet',
      slug: safeSlug,
      runScripts: true,
      titleFallback: 'Pet',
      removeSelectors: []
    });
  }

  function rewriteMountedInternalLinks(root, options) {
    options = options || {};

    var links = root.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      (function(a){
        var href = a.getAttribute('href') || '';
        if (!href) return;
        if (/^(https?:|mailto:|tel:|#)/i.test(href)) return;
        if (a.__kdMountedLinkBound) return;
        a.__kdMountedLinkBound = true;

        a.addEventListener('click', function(e){
          if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.hasAttribute('download')) return;
          if (window.KD_NAV && !window.KD_NAV.claim(e)) return;
          try {
            var u = new URL(a.getAttribute('href'), location.href);
            var segs = u.pathname.split('/').filter(Boolean);

            if (segs.length >= 3) {
              var sec = segs[1];
              var targetSlug = String(segs[2] || '').replace(/\.html$/i, '');

              e.preventDefault();

              if (sec === 'database') {
                return window.navigate(u.pathname + u.search + u.hash);
              }
              if (sec === 'guides') {
                return window.location.assign(u.pathname + u.search + u.hash);
              }
              if (sec === 'heroes') {
                return window.navigate(u.pathname + u.search + u.hash);
              }
              if (sec === 'buildings' || sec === 'building') {
                return window.navigate(u.pathname + u.search + u.hash);
              }
              if (sec === 'pet') {
                return window.navigate(u.pathname + u.search + u.hash);
              }
              if (sec === 'masters') {
                return window.navigate(u.pathname + u.search + u.hash);
              }
            }
          } catch (_) {}

          if (/^\/(ko|en|ja|zh-tw|zh-TW)\/pet\/[^\/?#]+(?:\.html)?$/i.test(href) || /^\/pet\/[^\/?#]+(?:\.html)?$/i.test(href)) {
            e.preventDefault();
            if (window.navigate) window.navigate(href);
            return;
          }

          e.preventDefault();
          if (window.navigate) window.navigate(href);
        }, { passive: false, capture: true });
      })(links[i]);
    }
  }

  function runMountedInlineScripts(root, assetKey) {
    if (!root) return;

    var scripts = root.querySelectorAll('script');
    for (var i = 0; i < scripts.length; i++) {
      var old = scripts[i];
      var fresh = document.createElement('script');
      var src = old.getAttribute('src');

      if (src) {
        fresh.src = v(absolutizeHref(src));
      } else {
        fresh.text = old.textContent || '';
      }

      if (old.type) fresh.type = old.type;
      fresh.async = false;
      fresh.setAttribute('data-page-asset-key', assetKey);

      if (old.parentNode) old.parentNode.replaceChild(fresh, old);
    }
  }

  function pickMountScope(doc, options) {
    options = options || {};

    if (options.scopeSelector) {
      var forced = doc.querySelector(options.scopeSelector);
      if (forced) return forced.cloneNode(true);
    }

    if (options.routeType === 'pet') {
      var petWrapper = doc.querySelector('.pet-page');
      if (petWrapper) return petWrapper.cloneNode(true);
    }

    var main = doc.querySelector('main');
    if (main) return main.cloneNode(true);

    if (doc.body) return doc.body.cloneNode(true);

    return null;
  }

  function mountLocalizedHtmlPage(el, html, options) {
    options = options || {};
    var parser = new DOMParser();
    var doc = parser.parseFromString(html, 'text/html');
    var assetKey = options.assetKey || ('html-page-' + Date.now());
    var scope = pickMountScope(doc, options);

    if (!scope) {
      el.innerHTML = '<div class="placeholder"><h2>불러오기 실패</h2><p class="muted">문서 내용을 표시할 수 없습니다.</p></div>';
      return Promise.resolve();
    }

    injectHtmlHeadAssets(doc, assetKey);
    stripMountedPageChrome(scope, options.removeSelectors || []);

    el.innerHTML = '';
    el.appendChild(scope);

    if (options.runScripts !== false) {
      runMountedInlineScripts(el, assetKey);
    }
    rewriteMountedInternalLinks(el, options);

    if (typeof options.afterMount === 'function') {
      try { options.afterMount(el, doc); } catch (e) { console.error(e); }
    }

    return Promise.resolve();
  }

  window.KD_ROUTE_MOUNT_LOCALIZED_HTML = function (el, options) {
    options = options || {};

    var token = options.token;
    var candidates = options.candidates || [];
    var pageURL = options.pageURL || '';
    var assetKey = options.assetKey || (String(options.routeType || 'html') + '-' + String(options.slug || 'page'));
    var removeSelectors = options.removeSelectors || [];
    var runScripts = options.runScripts !== false;
    var titleFallback = options.titleFallback || 'Not Found';

    function isTokenStale() {
      return typeof options.isStale === 'function' ? options.isStale() : token != null && token !== navVer;
    }

    el.innerHTML = '<div class="loading" data-i18n="common.loading">Loading…</div>';

    return loadHTML(candidates).then(function (html) {
      if (isTokenStale()) return;

      if (!html) {
        el.innerHTML =
          '<div class="placeholder">' +
            '<h2>Not Found</h2>' +
            '<p class="muted">Missing: ' + candidates.join(' , ') + '</p>' +
          '</div>';
        return;
      }

      return mountLocalizedHtmlPage(el, html, {
        assetKey: assetKey,
        runScripts: runScripts,
        removeSelectors: removeSelectors,
        pageURL: pageURL,
        routeType: options.routeType,
        scopeSelector: options.scopeSelector,
        afterMount: function (mountRoot, doc) {
          try {
            var title = (doc.querySelector('title') && doc.querySelector('title').textContent) || '';
            if (title) document.title = title;
            else document.title = titleFallback;
          } catch (_) {}

          try {
            var desc = doc.querySelector('meta[name="description"]');
            if (desc && desc.content) {
              var meta = document.querySelector('meta[name="description"]');
              if (!meta) {
                meta = document.createElement('meta');
                meta.setAttribute('name', 'description');
                document.head.appendChild(meta);
              }
              meta.setAttribute('content', desc.content);
            }
          } catch (_) {}

          try {
            var can = doc.querySelector('link[rel="canonical"]');
            if (can && can.href) {
              var link = document.querySelector('link[rel="canonical"]');
              if (!link) {
                link = document.createElement('link');
                link.rel = 'canonical';
                document.head.appendChild(link);
              }
              link.href = can.href;
            } else if (pageURL) {
              var link2 = document.querySelector('link[rel="canonical"]');
              if (!link2) {
                link2 = document.createElement('link');
                link2.rel = 'canonical';
                document.head.appendChild(link2);
              }
              link2.href = location.origin + pageURL;
            }
          } catch (_) {}

          if (typeof options.afterMount === 'function') {
            try { options.afterMount(mountRoot, doc); } catch (e) { console.error(e); }
          }
        }
      }).then(function () {
        if (isTokenStale()) return;
        try {
          if (window.I18N && typeof window.I18N.applyTo === 'function') {
            window.I18N.applyTo(el);
          }
        } catch (_) {}
        try { window.scrollTo({ top: 0 }); } catch (_) {}
      });
    });
  };

  function rewriteRelativeUrls(doc, base) {
    function isAbs(u){ return /^https?:\/\//i.test(u) || /^(data:|blob:|#)/i.test(u) || u.indexOf('/') === 0; }
    function joinBase(u){ return base + u.replace(/^\.?\//,''); }
    function fixUrl(u){ return isAbs(u) ? u : joinBase(u); }

    var imgs = doc.querySelectorAll('img[src]');
    for (var i=0;i<imgs.length;i++){
      var el = imgs[i];
      var cur = el.getAttribute('src'); if (!cur) continue;
      el.setAttribute('src', v(fixUrl(cur)));
      if (!el.hasAttribute('loading')) el.setAttribute('loading', 'lazy');
      if (!el.hasAttribute('decoding')) el.setAttribute('decoding', 'async');
    }
    var srcsets = doc.querySelectorAll('img[srcset], source[srcset]');
    for (var j=0;j<srcsets.length;j++){
      var el2 = srcsets[j];
      var cur2 = el2.getAttribute('srcset'); if (!cur2) continue;
      var out = cur2.split(',').map(function(part){
        var bits = part.trim().split(/\s+/, 2);
        var u = bits[0], d = bits[1];
        if (!u) return part;
        var fixed = v(fixUrl(u));
        return d ? (fixed + ' ' + d) : fixed;
      }).join(', ');
      el2.setAttribute('srcset', out);
    }

    var links = doc.querySelectorAll('link[href]');
    for (var k=0;k<links.length;k++){
      var el3 = links[k];
      var cur3 = el3.getAttribute('href'); if (!cur3) continue;
      if (!isAbs(cur3)) el3.setAttribute('href', joinBase(cur3));
    }
    var scripts = doc.querySelectorAll('script[src]');
    for (var m=0;m<scripts.length;m++){ if (scripts[m].parentNode) scripts[m].parentNode.removeChild(scripts[m]); }

    var anchors = doc.querySelectorAll('a[href]');
    for (var n=0;n<anchors.length;n++){
      var a = anchors[n];
      var href = a.getAttribute('href'); if (!href) continue;
      if (/^(https?:|mailto:|tel:|#)/i.test(href) || href.indexOf('/') === 0) continue;
      a.setAttribute('data-db-internal', href.replace(/^\.?\//,''));
      a.setAttribute('href', '#');
    }
    return doc;
  }

  function renderDbDetail(el, folder, file) {
    var mappedFolder = (folder === 'hero-exclusive-gear' ? 'widgets' : folder);
    var base = 'pages/database/' + encodeURIComponent(mappedFolder) + '/';
    var htmlCandidates = getLocalizedHtmlCandidates('database', mappedFolder);
    var fallbackCandidates = file
      ? [ base + file ]
      : [ base + 'index.html', base + 'main.html', base + 'guide.html', base + 'list.html', base + 'README.html' ];

    return loadHTML(htmlCandidates).then(function(html){
      if (html) {
        return mountLocalizedHtmlPage(el, html, {
          assetKey: 'db-' + mappedFolder,
          section: 'database',
          slug: mappedFolder,
          runScripts: true
        });
      }

      return loadHTML(fallbackCandidates).then(function(fallbackHtml){
        if (!fallbackHtml) {
          el.innerHTML = '<div class="placeholder"><h2>데이터베이스</h2><p class="muted">해당 문서를 찾을 수 없습니다.</p></div>';
          return;
        }

        var parser = new DOMParser();
        var doc = parser.parseFromString(fallbackHtml, 'text/html');
        var fixed = rewriteRelativeUrls(doc, base);

        var mt = fixed.querySelector('meta[name="db-title"]');
        var tt = fixed.querySelector('title');
        var h1 = fixed.querySelector('h1');
        var metaTitle = (mt && mt.content) || (tt && tt.textContent) || (h1 && h1.textContent) || '데이터베이스';

        var bodyNode = fixed.body ? fixed.body.cloneNode(true) : null;
        if (bodyNode) {
          var firstH1 = bodyNode.querySelector('h1');
          if (firstH1 && firstH1.parentNode) firstH1.parentNode.removeChild(firstH1);
        }
        var bodyHTML = bodyNode ? bodyNode.innerHTML : (fixed.body ? fixed.body.innerHTML : fallbackHtml);

        el.innerHTML = ''
          + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">'
          + '  <h1 id="page-title" data-i18n="db.title" style="margin:0;font-size:20px;">' + metaTitle + '</h1>'
          + '</div>'
          + '<div class="db-detail">' + bodyHTML + '</div>';

        var internals = el.querySelectorAll('[data-db-internal]');
        for (var ii=0;ii<internals.length;ii++){
          (function(a){
            a.addEventListener('click', function(e){
              if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              var next = a.getAttribute('data-db-internal') || '';
              var nextPath = next.replace(/^\.?\//, '');
              var safeNext = nextPath.split('/').map(encodeURIComponent).join('/');
              if (window.navigate) {
                window.navigate('/db/' + encodeURIComponent(mappedFolder) + '/' + safeNext);
              }
            }, { passive: false });
          })(internals[ii]);
        }
      });
    }).then(function(result){
      try {
        if (window.KD_SEO_SYNC && typeof window.KD_SEO_SYNC === 'function') {
          window.KD_SEO_SYNC();
        }
      } catch (_seoError) {}
      return result;
    });
  }

  function normalizeLanguage(input) {
    var raw = String(input || '').replace('_','-').toLowerCase();
    if (!raw) return 'ko';
    if (raw.indexOf('ko') === 0) return 'ko';
    if (raw.indexOf('en') === 0) return 'en';
    if (raw.indexOf('ja') === 0) return 'ja';
    if (raw.indexOf('zh') === 0) {
      return (/-((tw|hk|mo))/.test(raw) ? 'zh-TW' : 'en');
    }
    return 'en';
  }

  function normalizeLangFolder(code) {
    if (!code) return code;
    if (code === 'zh-TW') return 'zh-tw';
    return code;
  }

  function detectLangFromPath(pathname) {
    var p = String(pathname || location.pathname || '').toLowerCase();

    if (p.indexOf('/zh-tw/') === 0) return 'zh-TW';
    if (p.indexOf('/ja/') === 0) return 'ja';
    if (p.indexOf('/en/') === 0) return 'en';
    if (p.indexOf('/ko/') === 0) return 'ko';

    return null;
  }

  function ensureI18N() {
    if (!window.I18N) return Promise.resolve();
    try {
      var pathLang = detectLangFromPath(location.pathname);
      var saved   = (function(){ try { return localStorage.getItem('lang'); } catch(_){ return null; } })();
      var urlLang = new URLSearchParams(location.search).get('lang');
      var fallback= (navigator.language || 'en');
      var lang    = normalizeLanguage(pathLang || window.__STATIC_LANG || urlLang || saved || fallback);

      if (window.I18N.current === lang && typeof window.I18N.t === 'function') return Promise.resolve();

      return window.I18N.init({ lang: lang, namespaces: ['common', 'calc'] }).catch(function(e){
        console.warn('[i18n] init failed:', e);
      });
    } catch (e) {
      console.warn('[i18n] init failed:', e);
      return Promise.resolve();
    }
  }

  function applyI18NOutsideCalc(root) {
    if (!root) return;
    if (!window.I18N || !window.I18N.t) return;

    var SKIP_SEL = '#calc-ui, #gear-calc, #charm-calc, #training-calc';

    var targets = root.querySelectorAll('[data-i18n]');
    for (var i=0;i<targets.length;i++){
      var node = targets[i];
      if (node.closest && node.closest(SKIP_SEL)) continue;
      var key = node.getAttribute('data-i18n');
      var val = window.I18N.t(key, node.textContent || key);
      if (typeof val !== 'undefined') node.textContent = val;
    }

    var attrTargets = root.querySelectorAll('[data-i18n-attr]');
    for (var j=0;j<attrTargets.length;j++){
      var n = attrTargets[j];
      if (n.closest && n.closest(SKIP_SEL)) continue;
      var pairs = (n.getAttribute('data-i18n-attr') || '').split(';');
      for (var k=0;k<pairs.length;k++){
        var pair = (pairs[k] || '').trim(); if (!pair) continue;
        var sp = pair.split(':');
        var attr = (sp[0] || '').trim();
        var key2 = (sp[1] || '').trim();
        if (!attr || !key2) continue;
        var cur = n.getAttribute(attr) || key2;
        var val2 = window.I18N.t(key2, cur);
        if (typeof val2 !== 'undefined') n.setAttribute(attr, val2);
      }
    }

    var phTargets = root.querySelectorAll('[data-i18n-placeholder]');
    for (var a=0;a<phTargets.length;a++){
      var ph = phTargets[a];
      if (ph.closest && ph.closest(SKIP_SEL)) continue;
      var keyp = ph.getAttribute('data-i18n-placeholder');
      ph.setAttribute('placeholder', window.I18N.t(keyp, ph.getAttribute('placeholder') || keyp));
    }
    var ariaTargets = root.querySelectorAll('[data-i18n-aria-label]');
    for (var b=0;b<ariaTargets.length;b++){
      var ar = ariaTargets[b];
      if (ar.closest && ar.closest(SKIP_SEL)) continue;
      var keya = ar.getAttribute('data-i18n-aria-label');
      ar.setAttribute('aria-label', window.I18N.t(keya, ar.getAttribute('aria-label') || keya));
    }
  }

  function applyCalcI18NIfAvailable(root) {
    try {
      if (typeof window.localI18nApply === 'function') {
        window.localI18nApply(root || (document.getElementById('content') || document.body), { includeCalc: true });
        return true;
      }
    } catch (_e) {}
    return false;
  }

  function setActiveByPath(currentPath) {
    try {
      var segs = currentPath.split('/').filter(Boolean);
      var firstSeg = '/' + (segs[0] || '');

      var anchors = document.querySelectorAll('#primaryNav a[href^="/"]');
      for (var i=0;i<anchors.length;i++){
        var a = anchors[i];
        var href = a.getAttribute('href') || '';
        var hrefSegs = href.split('/').filter(Boolean);
        var seg = '/' + (hrefSegs[0] || '');

        if (currentPath === '/' && href === '/') {
          a.classList.add('is-active');
        } else {
          a.classList.toggle('is-active', seg === firstSeg && !(href === '/'));
        }
      }
    } catch(_){}
  }

  function normalize(pathname) {
    var p = pathname.replace(/\/index\.html$/i, '');
    if (p.length > 1 && p.lastIndexOf('/') === p.length - 1) p = p.slice(0, -1);
    return p || '/';
  }

  function isStaticSpaRoute(pathname) {
    return pathname === '/' || pathname === '/growth-planner' ||
      /^\/(?:heroes|events|research|items|calculator|calc-building|calc-hero-gear|calc-gear|calc-charm|calc-training|calc-pet|waracademy|about|privacy|contact|terms)(?:\/|$)/i.test(pathname) ||
      /^\/hero\/[^/?#]+\/?$/i.test(pathname);
  }

  function localizeStaticSpaUrl(url) {
    var u = new URL(url, location.origin);
    var p = normalize(u.pathname);
    var prefixed = p.match(/^\/(ko|en|ja|zh-tw)(\/.*|$)/i);
    var routePath = prefixed ? (prefixed[2] || '/') : p;
    if (!isStaticSpaRoute(routePath)) return u;
    var lang = prefixed
      ? normalizeLanguage(prefixed[1])
      : normalizeLanguage((window.I18N && window.I18N.current) || window.__STATIC_LANG || 'ko');
    var folder = normalizeLangFolder(lang);
    u.pathname = (lang === 'ko' ? '' : '/' + folder) + routePath + '/';
    if (routePath === '/') u.pathname = lang === 'ko' ? '/' : '/' + folder + '/';
    u.searchParams.delete('lang');
    return u;
  }


  // UI7 owns only existing catalog routes. Other locales and page families retain their lifecycle.
  var UI7_CATALOG_ROUTES = {"/ko/pet/graywolf":{"locale":"ko","canonical":"/ko/pet/graywolf.html"},"/ko/pet/lynx":{"locale":"ko","canonical":"/ko/pet/lynx.html"},"/ko/pet/bison":{"locale":"ko","canonical":"/ko/pet/bison.html"},"/ko/pet/cheetah":{"locale":"ko","canonical":"/ko/pet/cheetah.html"},"/ko/pet/moose":{"locale":"ko","canonical":"/ko/pet/moose.html"},"/ko/pet/lion":{"locale":"ko","canonical":"/ko/pet/lion.html"},"/ko/pet/grizzly-bear":{"locale":"ko","canonical":"/ko/pet/grizzly-bear.html"},"/ko/pet/giant-rhino":{"locale":"ko","canonical":"/ko/pet/giant-rhino.html"},"/ko/pet/mighty-bison":{"locale":"ko","canonical":"/ko/pet/mighty-bison.html"},"/ko/pet/great-moose":{"locale":"ko","canonical":"/ko/pet/great-moose.html"},"/ko/pet/alpha-black-panther":{"locale":"ko","canonical":"/ko/pet/alpha-black-panther.html"},"/ko/pet/regal-white-lion":{"locale":"ko","canonical":"/ko/pet/regal-white-lion.html"},"/ko/pet/ironclad-war-elephant":{"locale":"ko","canonical":"/ko/pet/ironclad-war-elephant.html"},"/ko/pet/unknown":{"locale":"ko","canonical":"/ko/pet/unknown.html"},"/ko/database/governor-gear":{"locale":"ko","canonical":"/ko/database/governor-gear.html"},"/ko/database/governor-charm":{"locale":"ko","canonical":"/ko/database/governor-charm.html"},"/ko/database/mastery-forging":{"locale":"ko","canonical":"/ko/database/mastery-forging.html"},"/ko/database/widgets":{"locale":"ko","canonical":"/ko/database/widgets.html"},"/ko/database/hero-shards":{"locale":"ko","canonical":"/ko/database/hero-shards.html"},"/items/truegold":{"locale":"ko","canonical":"/items/truegold/"},"/items/truegold-dust":{"locale":"ko","canonical":"/items/truegold-dust/"},"/items/mythic-general-hero-shard":{"locale":"ko","canonical":"/items/mythic-general-hero-shard/"},"/items/forgehammers":{"locale":"ko","canonical":"/items/forgehammers/"},"/items/transfer-passes":{"locale":"ko","canonical":"/items/transfer-passes/"},"/ko/database":{"locale":"ko","canonical":"/ko/database/"},"/ko/pet":{"locale":"ko","canonical":"/ko/pet/"},"/items":{"locale":"ko","canonical":"/items/"},"/en/pet/graywolf":{"locale":"en","canonical":"/en/pet/graywolf.html"},"/en/pet/lynx":{"locale":"en","canonical":"/en/pet/lynx.html"},"/en/pet/bison":{"locale":"en","canonical":"/en/pet/bison.html"},"/en/pet/cheetah":{"locale":"en","canonical":"/en/pet/cheetah.html"},"/en/pet/moose":{"locale":"en","canonical":"/en/pet/moose.html"},"/en/pet/lion":{"locale":"en","canonical":"/en/pet/lion.html"},"/en/pet/grizzly-bear":{"locale":"en","canonical":"/en/pet/grizzly-bear.html"},"/en/pet/giant-rhino":{"locale":"en","canonical":"/en/pet/giant-rhino.html"},"/en/pet/mighty-bison":{"locale":"en","canonical":"/en/pet/mighty-bison.html"},"/en/pet/great-moose":{"locale":"en","canonical":"/en/pet/great-moose.html"},"/en/pet/alpha-black-panther":{"locale":"en","canonical":"/en/pet/alpha-black-panther.html"},"/en/pet/regal-white-lion":{"locale":"en","canonical":"/en/pet/regal-white-lion.html"},"/en/pet/ironclad-war-elephant":{"locale":"en","canonical":"/en/pet/ironclad-war-elephant.html"},"/en/pet/unknown":{"locale":"en","canonical":"/en/pet/unknown.html"},"/en/database/governor-gear":{"locale":"en","canonical":"/en/database/governor-gear.html"},"/en/database/governor-charm":{"locale":"en","canonical":"/en/database/governor-charm.html"},"/en/database/mastery-forging":{"locale":"en","canonical":"/en/database/mastery-forging.html"},"/en/database/widgets":{"locale":"en","canonical":"/en/database/widgets.html"},"/en/database/hero-shards":{"locale":"en","canonical":"/en/database/hero-shards.html"},"/en/items/truegold":{"locale":"en","canonical":"/en/items/truegold/"},"/en/items/truegold-dust":{"locale":"en","canonical":"/en/items/truegold-dust/"},"/en/items/mythic-general-hero-shard":{"locale":"en","canonical":"/en/items/mythic-general-hero-shard/"},"/en/items/forgehammers":{"locale":"en","canonical":"/en/items/forgehammers/"},"/en/items/transfer-passes":{"locale":"en","canonical":"/en/items/transfer-passes/"},"/en/database":{"locale":"en","canonical":"/en/database/"},"/en/pet":{"locale":"en","canonical":"/en/pet/"},"/en/items":{"locale":"en","canonical":"/en/items/"},"/ja/pet/graywolf":{"locale":"ja","canonical":"/ja/pet/graywolf.html"},"/ja/pet/lynx":{"locale":"ja","canonical":"/ja/pet/lynx.html"},"/ja/pet/bison":{"locale":"ja","canonical":"/ja/pet/bison.html"},"/ja/pet/cheetah":{"locale":"ja","canonical":"/ja/pet/cheetah.html"},"/ja/pet/moose":{"locale":"ja","canonical":"/ja/pet/moose.html"},"/ja/pet/lion":{"locale":"ja","canonical":"/ja/pet/lion.html"},"/ja/pet/grizzly-bear":{"locale":"ja","canonical":"/ja/pet/grizzly-bear.html"},"/ja/pet/giant-rhino":{"locale":"ja","canonical":"/ja/pet/giant-rhino.html"},"/ja/pet/mighty-bison":{"locale":"ja","canonical":"/ja/pet/mighty-bison.html"},"/ja/pet/great-moose":{"locale":"ja","canonical":"/ja/pet/great-moose.html"},"/ja/pet/alpha-black-panther":{"locale":"ja","canonical":"/ja/pet/alpha-black-panther.html"},"/ja/pet/regal-white-lion":{"locale":"ja","canonical":"/ja/pet/regal-white-lion.html"},"/ja/pet/ironclad-war-elephant":{"locale":"ja","canonical":"/ja/pet/ironclad-war-elephant.html"},"/ja/pet/unknown":{"locale":"ja","canonical":"/ja/pet/unknown.html"},"/ja/database/governor-gear":{"locale":"ja","canonical":"/ja/database/governor-gear.html"},"/ja/database/governor-charm":{"locale":"ja","canonical":"/ja/database/governor-charm.html"},"/ja/database/mastery-forging":{"locale":"ja","canonical":"/ja/database/mastery-forging.html"},"/ja/database/widgets":{"locale":"ja","canonical":"/ja/database/widgets.html"},"/ja/database/hero-shards":{"locale":"ja","canonical":"/ja/database/hero-shards.html"},"/ja/items/truegold":{"locale":"ja","canonical":"/ja/items/truegold/"},"/ja/items/truegold-dust":{"locale":"ja","canonical":"/ja/items/truegold-dust/"},"/ja/items/mythic-general-hero-shard":{"locale":"ja","canonical":"/ja/items/mythic-general-hero-shard/"},"/ja/items/forgehammers":{"locale":"ja","canonical":"/ja/items/forgehammers/"},"/ja/items/transfer-passes":{"locale":"ja","canonical":"/ja/items/transfer-passes/"},"/ja/database":{"locale":"ja","canonical":"/ja/database/"},"/ja/pet":{"locale":"ja","canonical":"/ja/pet/"},"/ja/items":{"locale":"ja","canonical":"/ja/items/"}};
  Object.keys(UI7_CATALOG_ROUTES).filter(key=>key.startsWith('/ja/')).forEach(function(key){var row=UI7_CATALOG_ROUTES[key];UI7_CATALOG_ROUTES[key.replace('/ja/','/zh-tw/')]={locale:'zh-tw',canonical:row.canonical.replace('/ja/','/zh-tw/')};});
  function ui7CatalogInfo(pathname) {
    var key=String(pathname).replace(/\/index\.html$/i,'').replace(/\.html$/i,'').replace(/\/$/,'');
    var material=key.match(/^\/(?:(en|ja|zh-tw)\/)?items\/(pet-food|pet-notebook|pet-supplement|pet-promotion-medal)$/);
    if(material)return{locale:material[1]||'ko',canonical:key+'/'};
    if(UI7_CATALOG_ROUTES[key])return UI7_CATALOG_ROUTES[key];
    var lang=normalizeLangFolder(getCurrentContentLang());
    if(!/^(ko|en|ja|zh-tw)$/.test(lang))return null;
    if(/^\/(?:db|database)\//.test(key))return UI7_CATALOG_ROUTES['/'+lang+'/database/'+key.replace(/^\/(?:db|database)\//,'')]||null;
    if(key==='/pet'||key==='/database')return UI7_CATALOG_ROUTES['/'+lang+key]||null;
    return null;
  }

  function canonicalize(input) {
    var u = new URL(typeof input === 'string' ? input : String(input), location.origin);
    var p = u.pathname.replace(/\/index\.html$/i, '');
    if (p.length > 1 && p.lastIndexOf('/') === p.length - 1) p = p.slice(0, -1);

    var catalogRoute=ui7CatalogInfo(p);
    if(catalogRoute){u.pathname=catalogRoute.canonical;return u;}
    if (p === '/home') p = '/';

    if (p.indexOf('/calc-') === 0 || p === '/calculator') {
      u.pathname = p;
      return u;
    }

    var segs = p.split('/').filter(Boolean);

    if (segs[0] === 'en' || segs[0] === 'ko' || segs[0] === 'ja' || segs[0] === 'zh-tw' || segs[0] === 'zh-TW') {
      if (segs.length === 2 && /^(buildings|guides|database|pet)$/.test(segs[1])) {
        u.pathname = '/' + segs[0].toLowerCase() + '/' + segs[1] + '/';
        return u;
      }
      if ((segs[1] === 'buildings' || segs[1] === 'building') && segs[2]) {
        u.pathname = '/' + segs[0] + '/' + segs[1] + '/' + segs.slice(2).join('/');
        return u;
      }

      if (segs[1] === 'pet' && segs[2]) {
        u.pathname = '/' + segs[0] + '/pet/' + segs.slice(2).join('/').replace(/\.html$/i, '');
        return u;
      }

      if (segs[1] === 'masters' && segs[2]) {
        u.pathname = '/' + segs[0] + '/masters/' + segs.slice(2).join('/').replace(/\.html$/i, '');
        return u;
      }

      if (segs[1] === 'database' && segs[2]) {
        u.pathname = '/db/' + segs.slice(2).join('/').replace(/\.html$/i, '');
        return u;
      }

      if (segs[1] === 'heroes' && segs[2]) {
        u.pathname = '/hero/' + segs.slice(2).join('/').replace(/\.html$/i, '');
        return u;
      }

      if (segs[1] === 'guides' && segs[2]) {
        u.pathname = '/' + segs[0] + '/guides/' + segs.slice(2).join('/');
        return u;
      }

      u.pathname = p || '/';
      return u;
    }

    if (segs[0] === 'heroes' && segs[1]) {
      u.pathname = '/hero/' + segs.slice(1).join('/');
      return u;
    }

    if (segs[0] === 'pet' && segs[1]) {
      u.pathname = '/' + normalizeLangFolder(getCurrentContentLang()) + '/pet/' + segs.slice(1).join('/').replace(/\.html$/i, '');
      return u;
    }

    if (segs[0] === 'masters' && segs[1]) {
      u.pathname = '/masters/' + segs.slice(1).join('/').replace(/\.html$/i, '');
      return u;
    }

    if (segs[0] === 'database' && segs[1]) {
      u.pathname = '/db/' + segs.slice(1).join('/');
      return u;
    }

    if (segs[0] === 'building') {
      u.pathname = '/buildings' + (segs[1] ? '/' + segs.slice(1).join('/') : '');
      return u;
    }

    u.pathname = p || '/';
    return u;
  }

  var routes = null;
  var __routeBundle = '';

  function isCalcPathname(p) {
    return (p.indexOf('/calc-') === 0) || (p === '/calculator');
  }

  function setTitle(i18nKey, fallback) {
    var title = fallback || '';
    try {
      if (window.I18N && typeof window.I18N.t === 'function') {
        title = window.I18N.t(i18nKey, title || i18nKey);
      }
    } catch (_e) {}
    if (title) { document.title = title; }
  }

  function loadRoutesForType(type) {
    if (type === 'calc') {
      return loadScriptOnce('/public/js/routes.calculators.js').then(function(){
        if (typeof window.buildCalculatorRoutes !== 'function') throw new Error('buildCalculatorRoutes not found');
        routes = window.buildCalculatorRoutes({
          loadHTML: loadHTML,
          loadScriptOnce: loadScriptOnce,
          ensureI18NReady: ensureI18N,
          setTitle: setTitle,
          renderDbDetail: renderDbDetail,
          iconImg: iconImg,
          TIER_KEY_MAP_KO: window.TIER_KEY_MAP_KO
        });
        __routeBundle = 'calc';
        return routes;
      }).catch(function(e){
        try { console.error('[router] calculators bundle failed:', e); } catch (_ee) {}
        try { location.reload(); } catch (_er) {}
        return Promise.reject(e);
      });
    } else {
      return loadScriptOnce('/js/routes.js').then(function(){
        if (typeof window.buildRoutes !== 'function') throw new Error('buildRoutes not found');
        routes = window.buildRoutes({
          loadHTML: loadHTML,
          loadScriptOnce: loadScriptOnce,
          setTitle: setTitle,
          renderDbDetail: renderDbDetail,
          iconImg: iconImg
        });
        __routeBundle = 'main';
        return routes;
      });
    }
  }

  function selectAndBuildRoutesFor(pathname) {
    var want = isCalcPathname(pathname) ? 'calc' : 'main';
    if (__routeBundle === want && routes) return Promise.resolve(routes);
    return loadRoutesForType(want);
  }

  function startRouter(initialRoutes) {
    routes = initialRoutes;
  }

  var proxyRoutes = (function(){
    var map = {};
    var keys = ['/calculator','/calc-building','/calc-hero-gear','/calc-gear','/calc-charm','/calc-training','/calc-pet'];

    function makeProxyRoute(key) {
      return {
        title: '로딩 중...',
        render: function(el, rest) {
          el.innerHTML = ''
            + '<div class="placeholder">'
            + '  <h2>로딩 중…</h2>'
            + '  <p class="muted">콘텐츠를 불러오는 중입니다.</p>'
            + '</div>';

          return selectAndBuildRoutesFor(key).then(function(){
            var real = routes && routes[key];
            if (real && typeof real.render === 'function') {
              if (real.title) { try { document.title = real.title; } catch(_e){} }
              return real.render(el, rest);
            } else {
              el.innerHTML = '<div class="placeholder"><h2>로딩 실패</h2><p class="muted">라우트를 찾지 못했습니다.</p></div>';
            }
          });
        }
      };
    }

    for (var i=0;i<keys.length;i++){
      map[keys[i]] = makeProxyRoute(keys[i]);
    }
    return map;
  })();

  function getRoute(key) {
    if (key === '/growth-planner') return {
      title: 'Growth planner | KingshotData',
      render: function(el) {
        var pathname = location.pathname;
        var locale = (/^\/(en|ja|zh-tw)\//.exec(pathname) || [])[1] || 'ko';
        el.innerHTML = '<div id="planner-root" aria-live="polite"></div>';
        var host = el.firstElementChild;
        return ensureCSS('growth-planner-css', '/css/growth-planner.css').then(function(){
          return window.KD_PLANNER_CORE ? null : loadScriptOnce('/js/ui/planner-core.js');
        }).then(function(){
          return window.KD_PLANNER_VIEW ? null : loadScriptOnce('/js/ui/planner-view.js');
        }).then(function(){
          return window.KD_GROWTH_PLANNER ? null : loadScriptOnce('/js/ui/planner-client.js');
        }).then(function(){
          if (host.isConnected && pathname === location.pathname) return window.KD_GROWTH_PLANNER.mount(host, locale);
        });
      }
    };
    if (routes && routes[key]) return routes[key];
    if (proxyRoutes && proxyRoutes[key]) return proxyRoutes[key];
    if (routes && routes['/']) return routes['/'];
    return {
      title: '로딩 실패',
      render: function(el) {
        el.innerHTML = '<div class="placeholder"><h2>라우트 없음</h2><p class="muted">요청한 페이지를 찾을 수 없습니다.</p></div>';
      }
    };
  }

  var navVer = 0;

  function correctOnPopstate() {
    try {
      var p = normalize(location.pathname);
      if (p.indexOf('/calc-') === 0 || p === '/calculator') {
        try { sessionStorage.setItem('lastCalcPath', p); } catch (_e2) {}
      }
    } catch (_e) {}
    return false;
  }

  function removeBuildingScopedStyleIfAny() {
    var b = document.getElementById('bld-scoped-style');
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }

  function removePetScopedStyleIfAny() {
    var p = document.getElementById('pet-index-style');
    if (p && p.parentNode) p.parentNode.removeChild(p);
  }

  function stripHtmlExt(s) {
    var x = String(s || '');
    return x.replace(/\.html$/i, '');
  }

  // A loaded third-party script cannot be unloaded by removing its element.
  // Start a new document only when crossing this boundary. Tests compare the
  // route classification against all published documents, including aliases.
  function adContentPath(pathname) {
    var route = pathname.toLowerCase().replace(/\/index\.html$/, '/').replace(/^\/(?:(?:ko|en|ja|zh-tw)(?:\/|$))?/, '').replace(/\/$/, '');
    if (/^(?:events\/calendar|guides\/(?:truegold|ssr-hero-vs)(?:\.html)?)$/.test(route)) return false;
    if (/^buildings?(?:\/|$)/.test(route)) return /^buildings?(?:\/(?:truegold-crucible|war-academy)(?:\.html)?)?$/.test(route);
    return !route || /^(?:heroes|hero|events|items|research|database|db|pet|guides|masters|alliance)(?:\/|$)/.test(route);
  }
  var originalAdScope = adContentPath(location.pathname);
  function adBoundaryTarget(u) {
    if (adContentPath(u.pathname) === originalAdScope) return '';
    var target = u.pathname;
    var building = target.match(/^\/(?:(ko|en|ja|zh-tw)\/)?buildings?(?:\/([^/]+))?\/?$/i);
    if (building) {
      target = '/' + (building[1] || normalizeLangFolder(getCurrentContentLang())) + '/buildings/' +
        (building[2] ? stripHtmlExt(building[2]) + '.html' : '');
    }
    return target + u.search + u.hash;
  }

  function dispatch() {
    var myVer = ++navVer;
    window.__KD_ROUTE_EPOCH = (window.__KD_ROUTE_EPOCH || 0) + 1;
    var canon = null;

    return ensureI18N().then(function(){
      if (myVer !== navVer) return;

      canon = localizeStaticSpaUrl(canonicalize(location.href));
      var boundary = adBoundaryTarget(canon);
      if (boundary) {
        ++navVer;
        location.replace(boundary);
        return;
      }
      var wantUrl = canon.pathname + canon.search + canon.hash;
      var haveUrl = location.pathname + location.search + location.hash;
      if (wantUrl !== haveUrl) {
        history.replaceState(null, '', wantUrl);
      }

      return selectAndBuildRoutesFor(canon.pathname);
    }).then(function(){
      if (myVer !== navVer) return;

      var pathNorm = normalize(canon.pathname);
      var segs = pathNorm.split('/').filter(Boolean);
      var el = document.getElementById('content') || document.body;

      var catalogInfo=ui7CatalogInfo(pathNorm);
      if(catalogInfo){
        removeCSS('calc-css');removeBuildingScopedStyleIfAny();removePetScopedStyleIfAny();
        el.innerHTML='<div id="kcat-root"></div>';var catalogHost=el.firstElementChild,catalogPath=location.pathname;
        return ensureCSS('catalog-ui7-css','/css/equipment-pets-items.css').then(function(){return window.KD_CATALOG_VIEW?null:loadScriptOnce('/js/ui/equipment-pets-items-view.js');}).then(function(){return window.KD_CATALOG_UI?null:loadScriptOnce('/js/ui/equipment-pets-items-client.js');}).then(function(){
          if(myVer===navVer&&catalogHost.isConnected&&catalogPath===location.pathname)return window.KD_CATALOG_UI.mount(catalogHost,catalogInfo.locale);
        }).then(function(){if(myVer!==navVer)return;setActiveByPath(pathNorm);if(nav&&toggle){nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');}window.scrollTo({top:0});});
      }
      document.body.classList.remove('kcat-shell');
      if (pathNorm.indexOf('/buildings/') === 0 && segs.length >= 2) {
        removeCSS('calc-css');
        var slug1 = stripHtmlExt(segs.slice(1).join('/'));
        if (routes && routes['/building-static'] && typeof routes['/building-static'].render === 'function') {
          return Promise.resolve(routes['/building-static'].render(el, slug1));
        }
      }

      if (pathNorm.indexOf('/building/') === 0 && segs.length >= 2) {
        removeCSS('calc-css');
        var slug1b = stripHtmlExt(segs.slice(1).join('/'));
        if (routes && routes['/building-static'] && typeof routes['/building-static'].render === 'function') {
          return Promise.resolve(routes['/building-static'].render(el, slug1b));
        }
      }

      if (segs.length >= 3 && (segs[1] === 'buildings' || segs[1] === 'building')) {
        var lang = normalizeLangFolder(segs[0]);
        if (lang === 'en' || lang === 'ko' || lang === 'ja' || lang === 'zh-tw') {
          removeCSS('calc-css');
          var slug2 = stripHtmlExt(segs.slice(2).join('/'));
          if (routes && routes['/building-static'] && typeof routes['/building-static'].render === 'function') {
            return Promise.resolve(routes['/building-static'].render(el, slug2, lang));
          }
        }
      }

      if (isPetDetailPath(pathNorm)) {
        removeCSS('calc-css');

        var petLang = 'en';
        var petSlug = '';

        if (segs.length >= 3 && (segs[0] === 'ko' || segs[0] === 'en' || segs[0] === 'ja' || segs[0] === 'zh-tw' || segs[0] === 'zh-TW') && segs[1] === 'pet') {
          petLang = normalizeLangFolder(segs[0]);
          petSlug = stripHtmlExt(segs.slice(2).join('/'));
        } else if (segs.length >= 2 && segs[0] === 'pet') {
          petLang = normalizeLangFolder(getCurrentContentLang());
          petSlug = stripHtmlExt(segs.slice(1).join('/'));
        }

        return Promise.resolve(renderPetDetail(el, petSlug, petLang, myVer)).then(function(){
          if (myVer !== navVer) return;

          setActiveByPath(pathNorm);

          if (nav && toggle) {
            nav.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
          }

          try {
            if (window.I18N && typeof window.I18N.applyTo === 'function') {
              window.I18N.applyTo(document.body);
            }
          } catch (_) {}
        });
      }

      if (pathNorm === '/masters') {
        removeCSS('calc-css');
        if (routes && routes['/masters'] && typeof routes['/masters'].render === 'function') {
          return Promise.resolve(routes['/masters'].render(el));
        }
      }

      if (segs.length === 2 && (segs[0] === 'ko' || segs[0] === 'en' || segs[0] === 'ja' || segs[0] === 'zh-tw' || segs[0] === 'zh-TW') && segs[1] === 'masters') {
        removeCSS('calc-css');
        var mastersListLang = normalizeLangFolder(segs[0]);
        if (routes && routes['/masters'] && typeof routes['/masters'].render === 'function') {
          return Promise.resolve(routes['/masters'].render(el, mastersListLang));
        }
      }

      if (isMastersDetailPath(pathNorm)) {
        removeCSS('calc-css');

        var masterLang = normalizeLangFolder(getCurrentContentLang());
        var masterSlug = '';

        if (segs.length >= 3 && (segs[0] === 'ko' || segs[0] === 'en' || segs[0] === 'ja' || segs[0] === 'zh-tw' || segs[0] === 'zh-TW') && segs[1] === 'masters') {
          masterLang = normalizeLangFolder(segs[0]);
          masterSlug = stripHtmlExt(segs.slice(2).join('/'));
        } else if (segs.length >= 2 && segs[0] === 'masters') {
          masterSlug = stripHtmlExt(segs.slice(1).join('/'));
        }

        if (routes && routes['/master-static'] && typeof routes['/master-static'].render === 'function') {
          return Promise.resolve(routes['/master-static'].render(el, masterSlug, masterLang));
        }
      }

      if (pathNorm.indexOf('/db/') === 0 && segs.length >= 2) {
        removeCSS('calc-css');
        return Promise.resolve(renderDbDetail(el, stripHtmlExt(segs[1]), segs.length >= 3 ? segs.slice(2).join('/') : ''));
      }

      removeBuildingScopedStyleIfAny();
      removePetScopedStyleIfAny();

      var routeSegs = segs;
      if (segs.length && (segs[0] === 'ko' || segs[0] === 'en' || segs[0] === 'ja' || segs[0] === 'zh-tw' || segs[0] === 'zh-TW')) {
        routeSegs = segs.slice(1);
      }

      var key  = '/' + (routeSegs[0] || '');
      if (key === '//') key = '/';
      if (pathNorm === '/' || routeSegs.length === 0) key = '/';

      var rest = '/' + routeSegs.slice(1).join('/');
      var route = getRoute(key);

      var isCalcRoute = (key === '/calculator') || (key.indexOf('/calc-') === 0);
      var cssPromise = isCalcRoute ? ensureCSS('calc-css', CALC_CSS_HREF) : (removeCSS('calc-css'), Promise.resolve());

      if (isCalcRoute) {
        try { sessionStorage.setItem('lastCalcPath', pathNorm); } catch (_e3) {}
      }

      return cssPromise.then(function(){
        if (myVer !== navVer) return;

        if (route && route.title) document.title = route.title;

        var p;
        try {
          if (!route || typeof route.render !== 'function') throw new Error('route not found: ' + key);
          p = route.render(el, rest);
        } catch (e) {
          console.error('[router] route render error:', e);
          el.innerHTML = '<div class="placeholder"><h2>로딩 실패</h2><p class="muted">' + ((e && e.message) || '알 수 없는 오류') + '</p></div>';
          p = Promise.resolve();
        }

        return Promise.resolve(p).then(function(){
          if (myVer !== navVer) return;

          if (isCalcRoute && window.KSD && window.KSD.buildingUI && typeof window.KSD.buildingUI.reset === 'function') {
            try { window.KSD.buildingUI.reset(); } catch (eReset) { console.warn('[router] calc reset failed', eReset); }
          }

          try {
            var applied = applyCalcI18NIfAvailable(el);
            if (!applied) {
              if (isCalcRoute) {
                applyI18NOutsideCalc(el);
              } else if (window.I18N && typeof window.I18N.applyTo === 'function') {
                window.I18N.applyTo(el);
              }
            }
          } catch (_eApply) {}

          setActiveByPath(pathNorm);

          if (nav && toggle) {
            nav.classList.remove('open');
            toggle.setAttribute('aria-expanded', 'false');
          }

          try { window.scrollTo({ top: 0 }); } catch(_){}

          if (window.I18N && typeof window.I18N.applyTo === 'function') {
            try { window.I18N.applyTo(document.body); } catch(_e2) {}
          }

          try { applyCalcI18NIfAvailable(document.getElementById('content') || document.body); } catch (_e4) {}
        });
      });
    }).then(function(result){
      var headingHost=document.getElementById('content');
      if(myVer!==navVer)return;
      if(headingHost&&!headingHost.querySelector('h1')){var oldHeading=headingHost.querySelector('h2');if(oldHeading){var mainHeading=document.createElement('h1');Array.from(oldHeading.attributes).forEach(function(a){mainHeading.setAttribute(a.name,a.value);});while(oldHeading.firstChild)mainHeading.appendChild(oldHeading.firstChild);oldHeading.replaceWith(mainHeading);}}
      window.dispatchEvent(new CustomEvent('kd:page-ready'));
      try {
        if (window.KD_SEO_SYNC && typeof window.KD_SEO_SYNC === 'function') {
          window.KD_SEO_SYNC();
        }
      } catch (_seoError) {}
      try { if (window.KD_GROWTH_PLANNER) window.KD_GROWTH_PLANNER.syncSeo(); } catch (_plannerSeoError) {}
      try { if (window.KD_CATALOG_UI && window.KD_CATALOG_UI.syncSeo) window.KD_CATALOG_UI.syncSeo(); } catch (_catalogSeoError) {}
      return result;
    });
  }

  var navigationIntent = 0;
  // These static data documents own their full tables; the legacy fragment router
  // has no matching renderer. Preserve the locale, query and anchor in one visit.
  function externalDataDocument(to) {
    try {
      var u = new URL(to, location.href);
      if (u.origin !== location.origin && u.origin !== 'https://kingshotdata.kr') return null;
      var m = u.pathname.match(/^\/(?:(ko|en|ja|zh-tw)\/)?(alliance\/tech|events\/calendar|masters(?:\/(?:pan|roman|valora|cassia|guinevere|wilson|isnor|aena))?)\/?$/);
      if (!m) return null;
      var l = m[1] || (window.KD_NAV && window.KD_NAV.locale()) || 'ko';
      if (!/^(ko|en|ja|zh-tw)$/.test(l)) return null;
      return '/' + l + '/' + m[2] + '/' + u.search + u.hash;
    } catch (_) { return null; }
  }
  window.navigate = function (to, opts) {
    var intent = ++navigationIntent;
    opts = opts || {};
    var documentPath = externalDataDocument(to);
    if (documentPath) {
      if (window.KD_NAV) window.KD_NAV.capture();
      if (opts.replace) window.location.replace(documentPath);
      else window.location.assign(documentPath);
      return Promise.resolve();
    }
    var u = localizeStaticSpaUrl(canonicalize(to));
    var url = u.pathname + u.search + u.hash;
    if (window.KD_NAV) window.KD_NAV.capture();
    var boundary = adBoundaryTarget(u);
    if (boundary) {
      ++navVer;
      if (opts.replace) location.replace(boundary);
      else location.assign(boundary);
      return Promise.resolve();
    }
    if (opts.replace || url === location.pathname + location.search + location.hash) history.replaceState(history.state, '', url);
    else history.pushState({}, '', url);
    return dispatch().catch(function(error){ if(intent!==navigationIntent || url!==location.pathname+location.search+location.hash)return; console.warn('[navigation] using document fallback',error); location.replace(url); });
  };

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    if (e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    var a = e.target;
    while (a && a.tagName !== 'A') a = a.parentElement;
    if (!a) return;

    var href = a.getAttribute('href');
    if (!href) return;
    var documentPath = externalDataDocument(href);
    if (documentPath && !a.hasAttribute('download')) {
      e.preventDefault(); e.stopImmediatePropagation(); a.removeAttribute('target');
      if (window.KD_NAV) window.KD_NAV.capture();
      window.location.assign(documentPath);
      return;
    }
    // Enter the canonical guide reader in this tab, including list/search links.
    // Once inside, guide-reader owns content/history; the global SPA never remounts it.
    try {
      var readerUrl = new URL(href, location.href);
      var readerMatch = readerUrl.pathname.match(/^\/(?:(ko|en|ja|zh-tw)\/)?guides(?:\/([^/?#]+))?\/?$/i);
      if (readerMatch && (readerUrl.origin === location.origin || readerUrl.origin === 'https://kingshotdata.kr')) {
        var readerLang = (readerMatch[1] || getGuideHrefByLang('x').split('/')[1]).toLowerCase();
        if (!a.hasAttribute('hreflang') && !a.closest('.ks-nav-languages') && a.closest('.site-header,#mobileDrawer,[data-ks-site-nav]') && window.KD_NAV) readerLang = window.KD_NAV.locale();
        if (a.closest && a.closest('.g-block[data-slug]')) readerLang = getGuideHrefByLang('x').split('/')[1];
        var readerSlug = (readerMatch[2] || '').replace(/\.html$/i, '');
        var readerPath = '/' + readerLang + '/guides/' + (readerSlug && readerSlug !== 'index' ? readerSlug + '.html' : '');
        e.preventDefault(); e.stopImmediatePropagation(); a.removeAttribute('target');
        window.location.assign(readerPath + readerUrl.search + readerUrl.hash);
        return;
      }
    } catch (_readerError) {}
    if (a.__kdMountedLinkBound) return;

    if (
      /^\/guides\/(?!$)(?!index(?:\.html)?$)[^\/?#]+(?:\.html)?(?:[?#].*)?$/i.test(href) ||
      /^\/(ko|en|ja|zh-tw|zh-TW)\/guides\/(?!$)(?!index(?:\.html)?$)[^\/?#]+(?:\.html)?(?:[?#].*)?$/i.test(href)
    ) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

      try {
        var slug = '';
        var dataSlug = a.getAttribute('data-guide-slug');
        if (dataSlug) slug = String(dataSlug).replace(/\.html$/i, '').replace(/\/+$/,'').trim();

        if (!slug) {
          var block = a.closest && a.closest('.g-block[data-slug]');
          if (block) slug = String(block.getAttribute('data-slug') || '').replace(/\.html$/i, '').replace(/\/+$/,'').trim();
        }

        if (!slug) {
          var uGuide = new URL(href, location.origin);
          var parts = uGuide.pathname.split('/').filter(Boolean);

          if (parts.length >= 3 && parts[1] === 'guides') {
            slug = String(parts[2] || '').replace(/\.html$/i, '').replace(/\/+$/,'').trim();
          } else if (parts.length >= 2 && parts[0] === 'guides') {
            slug = String(parts[1] || '').replace(/\.html$/i, '').replace(/\/+$/,'').trim();
          }
        }

        if (slug) {
          window.location.assign(getGuideHrefByLang(slug));
          return;
        }
      } catch (_) {}

      return;
    }

    if (isPetDetailPath(href)) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

      var uPet = canonicalize(href);
      return window.navigate(uPet.pathname + uPet.search + uPet.hash);
    }

    var target = (a.getAttribute('target') || '').toLowerCase();
    var rel    = (a.getAttribute('rel') || '').toLowerCase();
    if (target && target !== '_self') return;
    if (rel.indexOf('noopener') !== -1 || rel.indexOf('noreferrer') !== -1 || rel.indexOf('external') !== -1) return;

    var routerIgnore = a.getAttribute('data-router-ignore');
    if (a.hasAttribute('download') || (routerIgnore && routerIgnore === 'true')) return;

    if (/^(mailto:|tel:|data:|blob:|javascript:)/i.test(href)) return;
    if (/^(https?:)?\/\//i.test(href)) return;

    if (href.charAt(0) === '#') return;

    var hashIdx = href.indexOf('#/');
    if (hashIdx === 0) {
      e.preventDefault();
      var pathHash = href.slice(1);
      var uHash = canonicalize(pathHash);
      return window.navigate(uHash.pathname + uHash.search + uHash.hash);
    } else if (hashIdx > 0) {
      e.preventDefault();
      var pathMix = '/' + href.slice(hashIdx + 2);
      var uMix = canonicalize(pathMix);
      return window.navigate(uMix.pathname + uMix.search + uMix.hash);
    }

    if (href.charAt(0) === '/') {
      if (window.KD_NAV && !window.KD_NAV.claim(e)) return;
      e.preventDefault();
      var uAbs = canonicalize(href);
      return window.navigate(uAbs.pathname + uAbs.search + uAbs.hash);
    }

  }, { passive: false, capture: true });

  try { history.scrollRestoration = 'manual'; } catch (_e){}
  window.addEventListener('popstate', function(){
    if (correctOnPopstate()) return;
    dispatch();
  });

  document.addEventListener('i18n:changed', function(){
    try {
      var content = document.getElementById('content') || document.body;

      if (!applyCalcI18NIfAvailable(content)) {
        applyI18NOutsideCalc(content);
      }
      if (window.I18N && typeof window.I18N.applyTo === 'function') {
        window.I18N.applyTo(document.body);
      }
      applyCalcI18NIfAvailable(content);

      if (window.__KS_BLD_LANG_LOCK__) return;
      window.__KS_BLD_LANG_LOCK__ = true;
      setTimeout(function(){ window.__KS_BLD_LANG_LOCK__ = false; }, 50);

      var p = location.pathname || '';
      var m1 = p.match(/^\/buildings\/[^\/?#]+(\.html)?$/i) || p.match(/^\/building\/[^\/?#]+(\.html)?$/i);
      var m2 = p.match(/^\/(en|ko|ja|zh-tw|zh-TW)\/buildings\/[^\/?#]+(\.html)?$/i) || p.match(/^\/(en|ko|ja|zh-tw|zh-TW)\/building\/[^\/?#]+(\.html)?$/i);
      var m3 = p.match(/^\/db\/[^\/?#]+(\/.*)?$/i);
      var m4 = p.match(/^\/pet\/[^\/?#]+(\.html)?$/i);
      var m5 = p.match(/^\/(en|ko|ja|zh-tw|zh-TW)\/pet\/[^\/?#]+(\.html)?$/i);
      var m6 = p.match(/^\/masters(\/[^\/?#]+)?(\.html)?$/i);
      var m7 = p.match(/^\/(en|ko|ja|zh-tw|zh-TW)\/masters(\/[^\/?#]+)?(\.html)?$/i);

      if (m1 || m2 || m3 || m4 || m5 || m6 || m7) {
        dispatch();
      }
    } catch (_e) {}
  }, false);

})();
