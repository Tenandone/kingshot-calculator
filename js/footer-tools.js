/* footer-tools.js (FINAL SAFE+LOCK — KO: gift+Kakao / EN-JA-TW: gift+Discord / NO ADS) */
;(() => {
  'use strict';

  if (window.__KD_FOOTER_TOOLS_LOADED__) return;
  window.__KD_FOOTER_TOOLS_LOADED__ = true;

  function t(key, fallback) {
    try {
      return (window.I18N && typeof I18N.t === 'function')
        ? I18N.t(key, fallback)
        : (fallback || key);
    } catch (_e) {
      return fallback || key;
    }
  }

  function getLangSafe() {
    var raw =
      document.documentElement.getAttribute('lang') ||
      (window.I18N && I18N.current) ||
      localStorage.getItem('lang') ||
      'en';

    var low = String(raw).trim().toLowerCase();
    if (low === 'zh-tw' || low === 'tw' || low === 'zh_tw') return 'zh-TW';
    if (low.indexOf('zh') === 0) return 'zh-TW';
    if (low.indexOf('ko') === 0) return 'ko';
    if (low.indexOf('ja') === 0) return 'ja';
    return 'en';
  }

  function isForever(val) {
    if (val == null) return false;

    var v = String(val).trim().toLowerCase();
    if (!v) return false;

    return [
      'permanent',
      'infinite',
      '∞',
      'forever',
      'no-expiry',
      'noexp',
      'nolimit'
    ].indexOf(v) !== -1;
  }

  function foreverText() {
    var lang = getLangSafe();
    if (lang === 'ko') return '무기한';
    if (lang === 'ja') return '無期限';
    if (lang === 'zh-TW') return '永久';
    return 'Permanent';
  }

  function fmtDate(yyyy_mm_dd) {
    if (isForever(yyyy_mm_dd)) return foreverText();

    try {
      var s = String(yyyy_mm_dd).trim();
      var d = new Date(s + 'T00:00:00Z');
      if (isNaN(d)) return s;

      var lang = getLangSafe();
      return new Intl.DateTimeFormat(lang, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        timeZone: 'UTC'
      }).format(d);
    } catch (_e) {
      return String(yyyy_mm_dd);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function iconGift() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12v8a2 2 0 0 1-2 2h-5v-10h7zM11 22H6a2 2 0 0 1-2-2v-8h7v10zM21 8h-3.17A3 3 0 1 0 12 6a3 3 0 1 0-5.83 2H3a1 1 0 0 0 0 2h18a1 1 0 1 0 0-2Z"/></svg>';
  }

  function iconDiscord() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.3 4.37A19.8 19.8 0 0 0 15.4 3a13.7 13.7 0 0 0-.63 1.3 18.4 18.4 0 0 0-5.54 0A13.7 13.7 0 0 0 8.6 3a19.8 19.8 0 0 0-4.9 1.37C.58 9.08-.26 13.67.16 18.2A19.9 19.9 0 0 0 6.2 21a14.7 14.7 0 0 0 1.3-2.12 12.9 12.9 0 0 1-2.04-.98c.17-.13.33-.27.49-.41a14.2 14.2 0 0 0 12.1 0c.16.14.32.28.49.41-.65.39-1.34.72-2.04.98.38.73.81 1.43 1.3 2.12a19.9 19.9 0 0 0 6.04-2.8c.5-5.24-.86-9.8-3.54-13.83ZM8.68 15.47c-1.18 0-2.15-1.08-2.15-2.4s.95-2.4 2.15-2.4c1.21 0 2.17 1.09 2.15 2.4 0 1.32-.95 2.4-2.15 2.4Zm6.64 0c-1.18 0-2.15-1.08-2.15-2.4s.95-2.4 2.15-2.4c1.21 0 2.17 1.09 2.15 2.4 0 1.32-.94 2.4-2.15 2.4Z"/></svg>';
  }

  function iconKakao() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4c-4.97 0-9 3.13-9 7 0 2.19 1.29 4.15 3.31 5.44l-.73 3.45c-.09.43.38.77.77.57l4.02-2.18c.53.07 1.07.11 1.63.11 4.97 0 9-3.13 9-7s-4.03-7-9-7z"/></svg>';
  }

  function parseExpiryMs(c) { return window.KD_COUPON_STATE.expiry(c).ms; }
  function isActiveCoupon(c, nowMs) { return window.KD_COUPON_STATE.isActive(c, nowMs); }
  function isExpiredCoupon(c, nowMs) { return window.KD_COUPON_STATE.isExpired(c, nowMs); }

  function getStatusIcon(c, nowMs) {
    return isActiveCoupon(c, nowMs) ? '🟢' : '⚫';
  }

  function getCouponDisplayDate(c) {
    var end = window.KD_COUPON_STATE.expiry(c);
    if (end.kind === 'permanent') return '♾️';
    if (end.ms == null) return '';
    try { return new Intl.DateTimeFormat(getLangSafe(), {year:'numeric',month:'short',day:'2-digit',timeZone:'UTC'}).format(new Date(end.ms)); }
    catch (_) { return ''; }
  }
  function sortActiveCoupons(a, b) { return window.KD_COUPON_STATE.sortActive(a, b); }

  function sortExpiredCoupons(a, b) {
    var aMs = parseExpiryMs(a);
    var bMs = parseExpiryMs(b);

    if (aMs == null && bMs == null) return 0;
    if (aMs == null) return 1;
    if (bMs == null) return -1;

    return bMs - aMs;
  }

  async function fetchCoupons(url) {
    try {
      var res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw 0;

      var data = await res.json();
      var list = Array.isArray(data && data.coupons) ? data.coupons : [];
      var nowMs = Date.now();

      var active = list
        .filter(function (c) {
          return isActiveCoupon(c, nowMs);
        })
        .sort(sortActiveCoupons);

      var expired = list
        .filter(function (c) {
          return isExpiredCoupon(c, nowMs);
        })
        .sort(sortExpiredCoupons);

      return active.concat(expired).slice(0, 3);
    } catch (_e) {
      return [];
    }
  }

  function getGiftLabel(lang) {
    if (lang === 'ko') return '기프트코드';
    if (lang === 'ja') return 'ギフトコード';
    if (/^zh/i.test(lang)) return '禮包碼';
    return 'Gift Code';
  }

  function getCommunityLabel(lang) {
    if (lang === 'ko') return '카카오톡';
    return 'Discord';
  }

  function getCommunityIcon(lang) {
    return lang === 'ko' ? iconKakao() : iconDiscord();
  }

  function getGiftGuideHref(lang) {
    if (lang === 'ko') return '/ko/guides/kingshot-giftcode.html';
    if (lang === 'ja') return '/ja/guides/kingshot-giftcode.html';
    if (lang === 'zh-TW') return '/zh-tw/guides/kingshot-giftcode.html';
    return '/en/guides/kingshot-giftcode.html';
  }

  function getCommunityHref(lang) {
    if (lang === 'ko') return 'https://open.kakao.com/o/gHPnO4uh';
    return '/' + lang.toLowerCase() + '/contact/';
  }

  async function renderInto(container, opts) {
    opts = opts || {};
    if (!container) return;

    if (!opts.force) {
      if (container.dataset.footerToolsRendered === '1') return;
      container.dataset.footerToolsRendered = '1';
    }

    container.innerHTML = '';

    var lang = getLangSafe();

    var couponWrap = document.createElement('div');
    couponWrap.className = 'footer-coupons';

    var coupons = await fetchCoupons('/data/coupons.json?v=' + Date.now());
    var nowMs = Date.now();

    if (!coupons.length) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = t('footer.coupons.empty', 'No coupons');
      couponWrap.appendChild(empty);
    } else {
      coupons.forEach(function (c) {
        var statusIcon = getStatusIcon(c, nowMs);
        var dateText = getCouponDisplayDate(c);
        var isActive = isActiveCoupon(c, nowMs);
        if (!isActive) dateText = ({ko:'만료',en:'Expired',ja:'期限切れ','zh-TW':'已過期'})[lang] + (dateText ? ' · '+dateText : '');

        var d = document.createElement('div');
        d.className = 'footer-coupon' + (isActive ? ' is-active' : ' is-expired');

        d.innerHTML =
          '<span class="code">' +
            escapeHtml(statusIcon + ' ' + c.code) +
          '</span>' +
          (dateText
            ? '<span class="until">' + escapeHtml(dateText) + '</span>'
            : '');

        couponWrap.appendChild(d);
      });
    }

    var ctas = document.createElement('div');
    ctas.className = 'footer-ctas';
    ctas.innerHTML =
      '<a class="footer-cta footer-cta-gift" href="' + getGiftGuideHref(lang) + '">' +
        iconGift() +
        '<strong>' + escapeHtml(getGiftLabel(lang)) + '</strong>' +
      '</a>' +
      '<a class="footer-cta footer-cta-community" ' + (lang === 'ko' ? '' : 'data-slg="footer-tool" data-router-ignore="true" ') + 'href="' + getCommunityHref(lang) + '" target="_blank" rel="noopener noreferrer">' +
        getCommunityIcon(lang) +
        '<strong>' + escapeHtml(getCommunityLabel(lang)) + '</strong>' +
      '</a>';

    container.appendChild(couponWrap);
    container.appendChild(ctas);
    window.KD_NAV?.refreshChrome();
    if (window.KINGSHOT_FEATURES && window.KINGSHOT_FEATURES.LOOTBAR_ENABLED === true) {
      var lootbar = document.createElement('div');
      lootbar.className = 'footer-image-banner';
      lootbar.innerHTML =
        '<a href="https://lootbar.gg/shop/ten/top-up/kingshot" target="_blank" rel="noopener noreferrer">' +
          '<img src="/img/lootbar.webp" alt="Top-up Guide Banner" loading="lazy" decoding="async" width="816" height="75">' +
        '</a>';
      container.appendChild(lootbar);
    }
  }

  async function renderFooterToolsAll(opts) {
    opts = opts || {};
    var containers = document.querySelectorAll('#footerTools');
    if (!containers || !containers.length) return;

    await Promise.all(Array.prototype.map.call(containers, function (c) {
      return renderInto(c, opts);
    }));
  }

  var _timer = null;
  var _token = 0;
  var _inflight = false;
  var _pendingForce = false;

  function scheduleRender(force) {
    if (force) _pendingForce = true;

    if (_timer) clearTimeout(_timer);
    _timer = setTimeout(async function () {
      var myToken = ++_token;
      var doForce = _pendingForce;
      _pendingForce = false;

      if (_inflight) {
        scheduleRender(doForce);
        return;
      }

      _inflight = true;
      try {
        await renderFooterToolsAll({ force: doForce });
      } finally {
        _inflight = false;
      }

      if (myToken !== _token) {
        scheduleRender(true);
      }
    }, 150);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      scheduleRender(false);
    }, { once: true });
  } else {
    scheduleRender(false);
  }

  document.addEventListener('i18n:changed', function () {
    scheduleRender(true);
  });
})();
