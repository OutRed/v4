/* OutRed: tabcloak.js
   Runs in <head> before the page is drawn: theme, tab cloak, panic key, analytics.
   Games load it too (through /js/main.js) so the panic key works while playing. */
(function () {
  'use strict';
  var inGame = location.pathname.indexOf('/g/assets/') === 0;
  var realTitle = document.title;
  // True when this page fills a tab opened from Settings > Blank Tab.
  var inBlank = false;
  try { inBlank = window !== window.top && window.parent === window.top && window.top.__orBlank === true; } catch (e) {}

  function read(key) {
    try {
      var raw = localStorage.getItem('or_' + key);
      if (raw === null) return '';
      try { raw = JSON.parse(raw); } catch (e) {}
      return typeof raw === 'string' ? raw : '';
    } catch (e) { return ''; }
  }

  /* Theme */
  if (!inGame) {
    try {
      var theme = localStorage.getItem('outred_theme');
      if (theme) document.documentElement.setAttribute('data-theme', theme);
    } catch (e) {}
  }

  /* Tab cloak. Older visits saved icon addresses on other sites, some of which
     no longer work, so those are swapped for our own copies. */
  var MOVED = {
    'https://ssl.gstatic.com/classroom/favicon.png': 'classroom',
    'https://ssl.gstatic.com/docs/documents/images/kix-favicon7.ico': 'docs',
    'https://cdn.kastatic.org/images/favicon.ico': 'khan',
    'https://quizlet.com/favicon.ico': 'quizlet',
    'https://d35aaqx5ub95lt.cloudfront.net/favicon.ico': 'duolingo',
    'https://www.wikipedia.org/static/favicon/wikipedia.ico': 'wikipedia'
  };
  var REAL_ICON = '/assets/img/icon-32.png';

  // Safari ignores edits to an existing icon link, so always swap in a new one.
  function setIcon(url) {
    var document = inBlank ? window.top.document : window.document;
    url = new URL(url, location.href).href;
    var old = document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]');
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    var link = document.createElement('link');
    link.id = 'favicon';
    link.rel = 'icon';
    link.href = url;
    document.head.appendChild(link);
  }
  function cloakIcon() {
    var icon = read('cloak_favicon');
    return MOVED[icon] ? '/assets/cloak/' + MOVED[icon] + '.png' : icon;
  }
  function applyCloak(live) {
    var title = read('cloak_title'), icon = cloakIcon();
    if (inBlank) { // the outer tab is the one people see
      window.top.document.title = title || realTitle;
      setIcon(icon || REAL_ICON);
      return;
    }
    if (title) document.title = title; else if (live) document.title = realTitle;
    if (icon) setIcon(icon); else if (live) setIcon(REAL_ICON);
  }
  if (inBlank) {
    applyCloak(true);
    window.top.ORCloak = { go: function (url) { setTimeout(function () { window.top.location.replace(url); }, 0); } };
  }
  if (window === window.top) {
    applyCloak(false);
    // A game opened in its own tab may set its own title and icon while loading.
    if (inGame) window.addEventListener('load', function () { applyCloak(false); });
  }

  /* Panic key */
  function safeUrl(url) {
    url = (url || '').trim();
    if (!url) return 'https://www.google.com';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
    return /^https?:/i.test(url) ? url : 'https://www.google.com';
  }
  function go(url) { setTimeout(function () { location.replace(url); }, 0); }
  function onKey(e) {
    var key = read('panic_key');
    if (!key || e.key !== key || window.OR_capturing) return;
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
    if (typing && key.length === 1) return; // let people type that letter in a search box
    e.preventDefault();
    e.stopImmediatePropagation();
    var url = safeUrl(read('panic_url'));
    // The game frame may not move the whole tab, so ask the outer page to do it.
    try { window.top.ORCloak.go(url); } catch (err) { go(url); }
  }
  function watchPanic(win) {
    try {
      if (win.__orPanic) return;
      win.__orPanic = true;
      win.addEventListener('keydown', onKey, true);
    } catch (e) {} // game hosted on another site
  }
  watchPanic(window);

  window.ORCloak = { apply: function () { applyCloak(true); }, watchPanic: watchPanic, safeUrl: safeUrl, go: go };

  /* Google Analytics: outred.org and our own mirrors. Our server marks its pages with a
     Server-Timing header (see .htaccess). Copies of the site hosted by other people
     do not have it, so they stay out of the numbers. */
  function ourMirror() {
    try {
      return location.protocol === 'https:' &&
        performance.getEntriesByType('navigation')[0].serverTiming.some(function (t) { return t.name === 'outred'; });
    } catch (e) { return false; }
  }
  if (inGame || (window !== window.top && !inBlank)) return;
  var main = location.hostname === 'outred.org';
  if (main) startCount();
  window.addEventListener('load', function () {
    if (!main) {
      if (!ourMirror()) return;
      startCount();
    }
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=G-B5MYT5J8LH';
    document.head.appendChild(s);
  });
  function startCount() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', 'G-B5MYT5J8LH', { page_title: realTitle });
  }
})();
