/* OutRed: games.js. Instant search on the games page. The cards are already in the HTML. */
'use strict';

(() => {
  const grid = document.getElementById('games-grid');
  const input = document.getElementById('page-search');
  if (!grid || !input) return;
  const cards = [...grid.querySelectorAll('.game-card')];
  const count = document.getElementById('results-count');
  const empty = document.getElementById('no-results');
  const wrap = document.getElementById('page-search-wrap');
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '');

  const filter = () => {
    const words = plain(input.value).split(' ').filter(Boolean);
    let shown = 0;
    cards.forEach((c) => {
      const text = c.dataset.s;
      const hit = words.every((w) => text.includes(w)) || text.replace(/ /g, '').includes(words.join(''));
      c.hidden = !hit;
      if (hit) shown++;
    });
    count.textContent = `${shown} ${shown === 1 ? 'game' : 'games'}`;
    empty.hidden = shown > 0;
    wrap.classList.toggle('has-value', !!input.value);
  };
  const clear = () => { input.value = ''; filter(); input.focus(); history.replaceState(null, '', location.pathname); };

  input.value = new URLSearchParams(location.search).get('q') || '';
  if (input.value) filter();
  input.addEventListener('input', filter);
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') clear(); });
  document.getElementById('search-clear').addEventListener('click', clear);
  document.getElementById('page-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim();
    history.replaceState(null, '', q ? '?q=' + encodeURIComponent(q) : location.pathname);
    input.blur();
  });
})();
