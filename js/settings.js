/* OutRed: settings.js */
'use strict';

const $ = (id) => document.getElementById(id);

function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
// Survives the page reload that Safari needs before it shows a new tab icon.
try {
  const later = sessionStorage.getItem('or_toast');
  if (later) { sessionStorage.removeItem('or_toast'); toast(later); }
} catch {}

const page = document.body.dataset.settingsPage;

if (page === 'general') {
  $('clear-all-btn').addEventListener('click', () => {
    if (!confirm('Reset all OutRed settings?')) return;
    Object.keys(localStorage)
      .filter((k) => k.startsWith('or_') || k === 'outred_theme')
      .forEach((k) => localStorage.removeItem(k));
    sessionStorage.setItem('or_toast', 'Settings reset.');
    location.reload();
  });
}

if (page === 'appearance') {
  const buttons = [...document.querySelectorAll('[data-theme-btn]')];
  const mark = (theme) => buttons.forEach((b) => {
    const on = b.dataset.themeBtn === theme;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  mark(localStorage.getItem('outred_theme') || 'dark');
  buttons.forEach((b) => b.addEventListener('click', () => {
    const theme = b.dataset.themeBtn;
    localStorage.setItem('outred_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    mark(theme);
    toast('Theme applied.');
  }));
  const snow = $('snow-toggle');
  snow.checked = OR.get('snow', false);
  snow.addEventListener('change', () => {
    OR.set('snow', snow.checked);
    if (snow.checked) OR_startSnow(); else OR_stopSnow();
  });
}

if (page === 'tabcloak') {
  const title = $('cloak-title'), icon = $('cloak-favicon');
  const isSafari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
  const save = (key, val) => { if (val) OR.set(key, val); else OR.del(key); };
  const apply = (msg) => {
    ORCloak.apply();
    if (isSafari) { // Safari only picks up a new icon while a page is loading
      sessionStorage.setItem('or_toast', msg);
      location.reload();
    } else toast(msg);
  };
  title.value = OR.get('cloak_title', '');
  icon.value = OR.get('cloak_favicon', '');

  document.querySelectorAll('[data-cloak-title]').forEach((b) => b.addEventListener('click', () => {
    title.value = b.dataset.cloakTitle;
    icon.value = b.dataset.cloakIcon;
    save('cloak_title', title.value);
    save('cloak_favicon', icon.value);
    apply(`Tab now looks like ${b.textContent.trim()}.`);
  }));
  title.addEventListener('input', () => { save('cloak_title', title.value.trim()); ORCloak.apply(); });
  icon.addEventListener('change', () => { save('cloak_favicon', icon.value.trim()); apply('Tab icon updated.'); });
  $('cloak-clear').addEventListener('click', () => {
    save('cloak_title'); save('cloak_favicon');
    title.value = icon.value = '';
    apply('Tab cloak removed.');
  });
}

if (page === 'blanktab') {
  const url = $('blank-url');
  const open = (address) => {
    const win = window.open('about:blank', '_blank');
    if (!win) { toast('Your browser blocked the new tab. Allow pop ups for this site and try again.'); return; }
    const own = new URL(address).origin === location.origin;
    const d = win.document;
    win.__orBlank = own; // tells our own pages to keep the title, icon and panic key working
    d.title = OR.get('cloak_title', '') || 'New tab';
    d.documentElement.style.height = '100%';
    d.body.style.cssText = 'margin:0;height:100%;overflow:hidden;background:#0b0b12';
    const frame = d.createElement('iframe');
    frame.style.cssText = 'display:block;border:0;width:100%;height:100%';
    frame.title = 'Page';
    frame.allow = 'fullscreen; autoplay; gamepad; clipboard-write; web-share';
    frame.allowFullscreen = true;
    frame.addEventListener('load', () => frame.focus());
    frame.src = address;
    d.body.appendChild(frame);
  };
  $('blank-open').addEventListener('click', () => open(location.origin + '/'));
  $('blank-form').addEventListener('submit', (e) => {
    e.preventDefault();
    let v = url.value.trim();
    if (!v) { url.focus(); return; }
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = 'https://' + v;
    try {
      const u = new URL(v);
      if (!/^https?:$/.test(u.protocol)) throw 0;
      open(u.href);
    } catch { toast('That does not look like a website address.'); }
  });
}

if (page === 'panickey') {
  const shown = $('key-display'), btn = $('capture-key-btn'), url = $('panic-url');
  const name = (k) => (k === ' ' ? 'Space' : k);
  const refresh = () => {
    const key = OR.get('panic_key', '');
    shown.textContent = key ? name(key) : 'None';
    btn.textContent = key ? 'Change key' : 'Set key';
  };
  refresh();
  url.value = OR.get('panic_url', '');

  btn.addEventListener('click', () => {
    window.OR_capturing = true;
    btn.textContent = 'Press any key';
    btn.blur();
  });
  document.addEventListener('keydown', (e) => {
    if (!window.OR_capturing || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    e.preventDefault();
    OR.set('panic_key', e.key);
    refresh();
    toast(`Panic key set to ${name(e.key)}.`);
    setTimeout(() => { window.OR_capturing = false; }, 0);
  });

  const saveUrl = () => { const v = url.value.trim(); if (v) OR.set('panic_url', v); else OR.del('panic_url'); };
  url.addEventListener('input', saveUrl);
  document.querySelectorAll('[data-url]').forEach((b) => b.addEventListener('click', () => {
    url.value = b.dataset.url; saveUrl(); toast('Redirect saved.');
  }));
  $('panic-clear').addEventListener('click', () => {
    OR.del('panic_key'); OR.del('panic_url');
    url.value = ''; refresh(); toast('Panic key removed.');
  });
}
