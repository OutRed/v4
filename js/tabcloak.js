/* ═══════════════════════════════════════════════════════════════
   OutRed — tabcloak.js
   Loaded in <head> — runs synchronously before paint.
   Applies theme + tab cloak before the browser renders anything.
═══════════════════════════════════════════════════════════════ */
(function () {
  try {
    // ── Theme — plain string, no JSON encoding ─────────────────
    // Stored as: localStorage.setItem('outred_theme', 'midnight')
    var theme = localStorage.getItem('outred_theme');
    if (theme) {
      document.documentElement.setAttribute('data-theme', theme);
    }

    // ── Tab cloak title ────────────────────────────────────────
    var rawTitle = localStorage.getItem('or_cloak_title');
    if (rawTitle) {
      var title = rawTitle;
      try { title = JSON.parse(rawTitle); } catch (e) {}
      if (title) document.title = title;
    }

    // ── Tab cloak favicon ──────────────────────────────────────
    var rawFav = localStorage.getItem('or_cloak_favicon');
    if (rawFav) {
      var fav = rawFav;
      try { fav = JSON.parse(rawFav); } catch (e) {}
      if (fav) {
        document.addEventListener('DOMContentLoaded', function () {
          var el = document.getElementById('favicon') ||
                   document.querySelector("link[rel*='icon']");
          if (!el) {
            el = document.createElement('link');
            el.rel = 'shortcut icon';
            el.id  = 'favicon';
            document.head.appendChild(el);
          }
          // Cache-bust so browser actually loads the new favicon
          el.href = fav + '?v=' + Date.now();
        });
      }
    }
  } catch (e) {}
})();

/* ═══════════════════════════════════════════════════════════════
   Google Analytics
   Lives here because every page loads this file. Only runs on
   outred.org, so mirrors and forks don't mix into the numbers.
═══════════════════════════════════════════════════════════════ */
(function () {
  var GA_ID = 'G-B5MYT5J8LH';
  if (!/^(www\.)?outred\.org$/.test(location.hostname)) return;

  document.addEventListener('DOMContentLoaded', function () {
    try {
      // Older pages (e.g. /g/load.html) already include the tag — don't count twice
      if (document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) return;

      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', GA_ID);

      // Which game is being played (the player page is the same URL for all games)
      if (/^\/g\/(index\.html)?$/.test(location.pathname)) {
        var game = localStorage.getItem('currenttitle');
        if (game) window.gtag('event', 'game_open', { game_title: game });
      }

      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      document.head.appendChild(s);
    } catch (e) {}
  });
})();
