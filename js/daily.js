/* OutRed: daily.js. Daily challenge: today's game, the streak and sharing.
   Runs on /daily/, the home page and the page of any game in build/daily.txt.
   The day changes at midnight on the player's own clock. Progress stays in this browser. */
'use strict';

(() => {
  const DAY = 864e5, START = Date.UTC(2026, 11, 30), KEY = 'outred_daily';
  const $ = (id) => document.getElementById(id);
  const today = () => { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - START) / DAY) + 1; };
  const pick = (n, len) => (((n - 1) % len) + len) % len;
  const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

  /* Saved as { day number: 1 for played, 2 for challenge beaten } */
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const mark = (n, v) => {
    const log = load();
    if ((log[n] || 0) >= v) return;
    log[n] = v;
    try { localStorage.setItem(KEY, JSON.stringify(log)); } catch {}
  };
  const streak = () => {
    const log = load();
    let n = today(), c = 0;
    if (!log[n]) n--; // today can still be played, so the streak is not lost yet
    while (log[n]) { c++; n--; }
    return c;
  };
  const best = () => {
    let top = 0, run = 0, prev = null;
    Object.keys(load()).map(Number).sort((a, b) => a - b).forEach((n) => { run = n - 1 === prev ? run + 1 : 1; prev = n; top = Math.max(top, run); });
    return top;
  };

  const track = (name, title) => { if (window.gtag) window.gtag('event', name, { game_title: title, streak: streak() }); };
  const share = async (n, title, btn) => {
    const log = load();
    const text = [`OutRed Daily ${n}: ${title}`, log[n] === 2 ? 'I beat the challenge.' : log[n] ? 'I played today. Can you beat the challenge?' : 'Can you beat the challenge?',
      streak() > 1 ? `Streak: ${days(streak())}` : ''].filter(Boolean).join('\n');
    const url = location.origin + '/daily/';
    track('daily_share', title);
    if (navigator.share) {
      try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const label = btn.querySelector('span');
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      label.textContent = 'Copied';
      setTimeout(() => { label.textContent = 'Share'; }, 1800);
    } catch { window.prompt('Copy this', `${text} ${url}`); }
  };

  /* Page of a game: show the challenge when this is today's game */
  const box = $('daily-box');
  if (box) {
    const n = today();
    if (pick(n, +box.dataset.len) !== +box.dataset.i) return;
    const title = $('player-wrap').dataset.title;
    const show = () => {
      const s = load()[n] || 0;
      $('daily-state').textContent = !s ? 'Press play to add today to your streak.' : `${s === 2 ? 'Challenge beaten.' : 'Today counts.'} Streak: ${days(streak())}.`;
      $('daily-done').hidden = s !== 1;
      $('daily-share').hidden = !s;
    };
    $('daily-num').textContent = `Daily challenge ${n}`;
    box.hidden = false;
    show();
    const played = () => {
      if (today() !== n) return; // left open past midnight: a new game is up
      const first = !load()[n];
      mark(n, 1);
      if (first) track('daily_play', title);
      show();
    };
    ['play-btn', 'fs-btn', 'tab-btn'].forEach((id) => $(id).addEventListener('click', played));
    $('daily-done').addEventListener('click', () => { mark(n, 2); track('daily_done', title); show(); });
    $('daily-share').addEventListener('click', (e) => share(n, title, e.currentTarget));
    return;
  }

  /* Daily page and home page */
  const card = $('daily-card');
  if (!card) return;
  const full = document.body.dataset.daily === 'page';
  fetch('/assets/json/daily.json').then((r) => { if (!r.ok) throw 0; return r.json(); }).then((list) => {
    let n = 0;
    const draw = () => {
      n = today();
      const g = list[pick(n, list.length)], log = load(), s = log[n] || 0;
      $('daily-num').textContent = `Daily challenge ${n}`;
      $('daily-title').textContent = g.title;
      $('daily-goal').textContent = g.goal;
      $('daily-img').src = `/assets/thumbs/${g.slug}.webp`;
      const go = $('daily-play');
      go.href = `/projects/${g.slug}/`;
      go.querySelector('span').textContent = s ? 'Play again' : `Play ${full ? 'today\u2019s game' : 'now'}`;
      $('daily-streak').textContent = streak();
      if (!full) return;
      $('daily-best').textContent = best();
      $('daily-beat').textContent = Object.values(log).filter((v) => v === 2).length;
      $('daily-state').textContent = s === 2 ? 'You beat this one. Come back tomorrow for a new game.' : s ? 'Today counts for your streak. Beat the challenge, then mark it on the game page.' : `${streak() ? 'Play today to keep your streak.' : 'Play today to start a streak.'}${g.keys ? ' Best on a computer.' : ''}`;
      const past = $('daily-past');
      past.textContent = '';
      for (let d = n - 1; d >= 1 && d > n - 8; d--) {
        const p = list[pick(d, list.length)], a = document.createElement('a'), b = document.createElement('span'), t = document.createElement('strong'), w = document.createElement('span');
        a.href = `/projects/${p.slug}/`; a.className = 'daily-row';
        b.className = 'daily-day'; b.textContent = d;
        t.textContent = p.title;
        w.textContent = log[d] === 2 ? 'Beaten' : log[d] ? 'Played' : 'Missed';
        if (log[d]) w.className = 'on';
        a.append(b, t, w);
        past.append(a);
      }
      $('daily-past-wrap').hidden = !past.children.length;
    };
    const clock = () => {
      if (today() !== n) draw();
      if (!full) return;
      const d = new Date(), m = Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4);
      $('daily-next').textContent = m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
    };
    clock();
    setInterval(clock, 2e4);
    addEventListener('pageshow', draw); // coming back from the game with the back button
    addEventListener('storage', draw);
    if (full) $('daily-share').addEventListener('click', (e) => share(n, list[pick(n, list.length)].title, e.currentTarget));
  }).catch(() => {}); // the plain text already on the page still makes sense
})();
