/* OutRed: core.js. Settings store, menu, snow. The menu and footer themselves are plain HTML. */
'use strict';

window.OR = {
  get(key, fallback = null) {
    try {
      const v = JSON.parse(localStorage.getItem('or_' + key));
      return v === null ? fallback : v;
    } catch { return fallback; }
  },
  set(key, val) {
    try { localStorage.setItem('or_' + key, JSON.stringify(val)); } catch {}
  },
  del(key) {
    try { localStorage.removeItem('or_' + key); } catch {}
  }
};

/* Menu on phones */
(() => {
  const toggle = document.getElementById('nav-menu-toggle');
  const drawer = document.getElementById('nav-drawer');
  if (!toggle || !drawer) return;
  const show = (open) => {
    drawer.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => show(drawer.hidden));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.navbar')) show(false); });
})();

/* Snow */
window.OR_stopSnow = () => document.getElementById('snow-container')?.remove();
window.OR_startSnow = () => {
  if (document.getElementById('snow-container')) return;
  const box = document.createElement('div');
  box.id = 'snow-container';
  box.setAttribute('aria-hidden', 'true');
  const rnd = (min, max) => (Math.random() * (max - min) + min).toFixed(2);
  for (let i = 0; i < 60; i++) {
    const f = document.createElement('div');
    f.className = 'flake';
    const size = rnd(2, 6);
    f.style.cssText = `width:${size}px;height:${size}px;left:${rnd(0, 100)}%;top:-10px;` +
      `animation:snowfall ${rnd(7, 15)}s ${rnd(0, 12)}s linear infinite backwards;--drift:${rnd(-30, 30)}px;`;
    box.appendChild(f);
  }
  document.body.appendChild(box);
};
if (OR.get('snow', false)) OR_startSnow();

/* An old version of the site installed a service worker. Remove it so nobody sees stale pages. */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations?.()
    .then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
}

/* Browsers may still hold pages saved from the old site, because the server used to
   send no caching rules. New pages load this file with ?v=, old ones without it. */
(() => {
  const src = document.currentScript?.src || '';
  const once = (store, key) => {
    try { if (store.getItem(key)) return false; store.setItem(key, '1'); return true; } catch { return false; }
  };
  if (!src.includes('?v=')) { // an old saved page: load the current one, once per tab and address
    if (once(sessionStorage, 'fresh ' + location.pathname)) location.reload();
    return;
  }
  addEventListener('load', () => setTimeout(() => {
    let done; try { done = localStorage.getItem('outred_fresh'); } catch { return; }
    if (done) return;
    const old = ['/', '/index.html', '/games.html', '/apps.html', '/chatroom.html', '/settings/', '/settings/index.html',
      '/settings/appearance.html', '/settings/tabcloak.html', '/settings/panickey.html', '/settings/language.html'];
    Promise.all(old.map((u) => fetch(u, { cache: 'reload' })))
      .then(() => localStorage.setItem('outred_fresh', '1')).catch(() => {});
  }, 1500));
})();
