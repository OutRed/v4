/* OutRed: player.js. Starts the game and runs the buttons under it. */
'use strict';

(() => {
  const wrap = document.getElementById('player-wrap');
  const start = document.getElementById('play-btn');
  if (!wrap || !start) return;
  const { src, title } = wrap.dataset;
  let frame = null;

  const play = () => {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.id = 'game-iframe';
    frame.title = title;
    frame.allow = 'fullscreen; autoplay; encrypted-media; gamepad; clipboard-write';
    frame.allowFullscreen = true;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups allow-modals allow-downloads');
    frame.addEventListener('load', () => {
      frame.classList.add('loaded');
      try { window.ORCloak.watchPanic(frame.contentWindow); } catch {}
      frame.focus();
    });
    frame.src = src;
    wrap.classList.add('playing');
    wrap.appendChild(frame);
    start.remove();
    if (window.gtag) window.gtag('event', 'game_open', { game_title: title });
  };
  start.addEventListener('click', play);

  /* Full screen. iPhones have no full screen for page parts, so fill the window there. */
  const btn = document.getElementById('fs-btn');
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement) || wrap.classList.contains('fill');
  const fill = (on) => {
    wrap.classList.toggle('fill', on);
    document.body.classList.toggle('no-scroll', on);
    sync();
  };
  const sync = () => {
    const full = isFull();
    btn.setAttribute('aria-label', full ? 'Exit full screen' : 'Full screen');
    if (full && frame) frame.focus();
  };
  const toggle = () => {
    play();
    if (wrap.classList.contains('fill')) return fill(false);
    if (isFull()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    const go = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
    if (!go) return fill(true);
    try { Promise.resolve(go.call(wrap)).catch(() => fill(true)); } catch { fill(true); }
  };
  btn.addEventListener('click', toggle);
  document.getElementById('fill-exit').addEventListener('click', () => fill(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && wrap.classList.contains('fill')) fill(false); });
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);

  document.getElementById('tab-btn').addEventListener('click', () => window.open(src, '_blank', 'noopener'));

  const share = document.getElementById('share-btn');
  const label = share.querySelector('span');
  const say = (text) => { label.textContent = text; setTimeout(() => { label.textContent = 'Share'; }, 1800); };
  share.addEventListener('click', async () => {
    const url = location.origin + location.pathname;
    if (navigator.share) {
      try { await navigator.share({ title: `Play ${title}`, url }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); say('Copied'); }
    catch { window.prompt('Copy this link', url); }
  });
})();
