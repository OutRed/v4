// Builds every page of outred.org.   Run: node build/build.mjs   (add --thumbs to remake pictures)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const SITE = 'https://outred.org';
const V = '9';                       // raise this whenever css or js changes
const EMAIL = 'outredgames@gmail.com'; // public contact address
const TODAY = '2026-12-30';          // date of the last content change, used in the sitemap
const DISCORD = 'https://discord.gg/QrsXnzbVKb';
const KEY = fs.readFileSync(path.join(HERE, 'indexnow-key.txt'), 'utf8').trim();

const rd = (f) => fs.readFileSync(path.join(HERE, f), 'utf8');
const rows = (f) => rd(f).split('\n').filter((l) => l.trim() && l[0] !== '#').map((l) => l.split('|').map((s) => s.trim()));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f']/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const written = new Set();
const out = (p, text) => {
  if (p.endsWith('.html') && /[\u2013\u2014]|&[mn]dash;/.test(text)) throw new Error('dash found in ' + p);
  const f = path.join(ROOT, p);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
  written.add(p);
};

/* Data */
const catInfo = JSON.parse(rd('categories.json'));
const removed = new Set(rows('removed.txt').map((r) => r[0]));
const old = Object.fromEntries(JSON.parse(rd('catalog.json')).map((g) => [g.root, g]));
const games = [...rows('games-a.txt'), ...rows('games-b.txt')].filter((r) => !removed.has(r[0])).map(([root, title, cats, controls, about, tip]) => {
  if (!old[root]) throw new Error('unknown game folder ' + root);
  const all = cats.split(',');
  const list = all.filter((c) => c !== 'noindex');
  list.forEach((c) => { if (!catInfo[c]) throw new Error(`unknown category ${c} for ${root}`); });
  const slug = slugify(title);
  return { root, title, slug, cats: list, noindex: all.includes('noindex'), controls, about, tip,
    src: `/g/assets/${root}/${old[root].file}`, img: old[root].img, url: `/projects/${slug}/`, thumb: `/assets/thumbs/${slug}.webp`, oldTitle: old[root].title };
}).sort((a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }));
{
  const seen = new Set();
  games.forEach((g) => { if (seen.has(g.slug)) throw new Error('duplicate address ' + g.slug); seen.add(g.slug); });
}
const byRoot = Object.fromEntries(games.map((g) => [g.root, g]));
const ranked = rows('popular.txt').map((r) => byRoot[r[0]]).filter(Boolean); // best first
const rank = new Map(ranked.map((g, i) => [g, i]));
const popular = ranked.slice(0, 24);
const best = (list) => [...list].sort((a, b) => (rank.get(a) ?? 999) - (rank.get(b) ?? 999));
const cats = Object.entries(catInfo).map(([id, c]) => ({ id, ...c, url: `/category/${id}/`, games: games.filter((g) => g.cats.includes(id)) }));
const catBy = Object.fromEntries(cats.map((c) => [c.id, c]));
const N = games.length;
const needsKeys = (g) => !/tap|swipe|touch|finger|phone/i.test(g.controls);
const daily = rows('daily.txt').map(([slug, goal]) => {
  const g = games.find((x) => x.slug === slug);
  if (!g || g.noindex || !goal) throw new Error('daily.txt: check ' + slug);
  return { g, goal };
});
const dailyAt = new Map(daily.map((d, i) => [d.g, i]));
if (dailyAt.size !== daily.length) throw new Error('daily.txt: a game is listed twice');

/* Pictures */
if (process.argv.includes('--thumbs')) {
  const { createRequire } = await import('node:module');
  const sharp = createRequire(process.env.SHARP_FROM + '/')('sharp');
  const W = 480, H = 300;
  for (const g of games) {
    const dst = path.join(ROOT, g.thumb);
    const custom = path.join(process.env.SHOTS || '', g.slug + '.jpg');
    const files = [custom, ...[g.img, decodeURIComponent(g.img)].map((i) => path.join(process.env.GAMES, decodeURIComponent(g.root), i))];
    const srcFile = files.find((f) => fs.existsSync(f));
    if (!srcFile) { console.log('no picture', g.title); continue; }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    let m; try { m = await sharp(srcFile).metadata(); } catch { console.log('picture will not open', g.title, g.root, g.img); continue; }
    const wide = m.width / m.height;
    if (wide > 1.25 && wide < 2.1 && m.width >= 240) {
      await sharp(srcFile).flatten({ background: '#181824' }).resize(W, H, { fit: 'cover' }).webp({ quality: 74 }).toFile(dst);
    } else {
      const back = await sharp(srcFile).flatten({ background: '#181824' }).resize(W, H, { fit: 'cover' }).blur(22).modulate({ brightness: 0.6 }).toBuffer();
      const front = await sharp(srcFile).resize(W - 40, H - 36, { fit: 'inside', withoutEnlargement: m.width > 120 }).toBuffer();
      await sharp(back).composite([{ input: front, gravity: 'centre' }]).webp({ quality: 74 }).toFile(dst);
    }
  }
}

/* Shared pieces */
const ic = (d, s = 16, w = 2) => `<svg width="${s}" height="${s}" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="${w}" aria-hidden="true">${d}</svg>`;
const I = {
  search: ic('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>', 16, 2.2),
  gear: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1z"/>', 18, 1.8),
  play: '<svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 9-14 9z"/></svg>',
  full: ic('<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>'),
  tab: ic('<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>'),
  share: ic('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
  x: ic('<path d="M18 6 6 18M6 6l12 12"/>', 16, 2.5),
  sliders: ic('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>', 18),
  palette: ic('<path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2z"/><circle cx="13.5" cy="6.5" r=".8"/><circle cx="17.5" cy="10.5" r=".8"/><circle cx="8.5" cy="7.5" r=".8"/><circle cx="6.5" cy="12.5" r=".8"/>', 18),
  window: ic('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M10 4v5"/>', 18),
  blank: ic('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 15l6-6M10 9h5v5"/>', 18),
  bolt: ic('<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>', 18),
  chat: ic('<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>', 18),
};
const searchBox = (id) => `<form class="nav-search" action="/projects/" role="search"${id === 'nav-search' ? ' toolname="show_search_results" tooldescription="Show the OutRed games that match a search, on the page." toolautosubmit' : ''}><button type="submit" aria-label="Search">${I.search}</button><input type="search" name="q" id="${id}" autocomplete="off" placeholder="Search ${N} games" aria-label="Search games"${id === 'nav-search' ? ' toolparamdescription="Game name or topic, such as retro bowl or racing"' : ''}></form>`;
const nav = (active) => `<a class="skip" href="#main">Skip to content</a>
<header class="navbar"><div class="nav-inner">
<a href="/" class="nav-logo" aria-label="OutRed home"><span class="out">Out</span><span class="red">Red</span></a>
<nav class="nav-links" aria-label="Main">${[['/projects/', 'All Games'], ['/daily/', 'Daily'], ['/category/2-player/', '2 Player'], ['/category/driving/', 'Driving'], ['/category/shooting/', 'Shooting']].map(([u, t]) => `<a href="${u}"${active === u ? ' class="active" aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
${searchBox('nav-search')}
<div class="nav-actions"><a href="/settings/" class="nav-btn" aria-label="Settings">${I.gear}</a><button class="nav-btn nav-hamburger" id="nav-menu-toggle" aria-label="Menu" aria-expanded="false" aria-controls="nav-drawer"><span></span><span></span><span></span></button></div>
</div>
<div class="nav-drawer" id="nav-drawer" hidden>${searchBox('mobile-search')}<a href="/projects/">All Games</a><a href="/daily/">Daily Challenge</a>${cats.slice(0, 6).map((c) => `<a href="${c.url}">${c.name}</a>`).join('')}<a href="/settings/">Settings</a></div>
</header>`;
const footer = `<footer class="footer"><div class="container"><div class="footer-grid">
<div class="footer-brand"><a href="/" class="nav-logo"><span class="out">Out</span><span class="red">Red</span></a><p>${N} free games that run in your browser. Nothing to download and no account to make.</p></div>
<div class="footer-col"><h2>Categories</h2>${cats.slice(0, 8).map((c) => `<a href="${c.url}">${c.name} Games</a>`).join('')}</div>
<div class="footer-col"><h2>Popular</h2>${popular.slice(0, 8).map((g) => `<a href="${g.url}">${esc(g.title)}</a>`).join('')}</div>
<div class="footer-col"><h2>OutRed</h2><a href="/projects/">All Games</a><a href="/daily/">Daily Challenge</a><a href="/settings/">Settings</a><a href="/settings/tabcloak.html">Tab Cloak</a><a href="/settings/panickey.html">Panic Key</a><a href="/settings/blanktab.html">Blank Tab</a><a href="/about.html">About</a><a href="/contact.html">Contact</a><a href="mailto:${EMAIL}">Email</a><a href="/terms.html">Terms</a><a href="/privacy.html">Privacy</a><a href="https://github.com/OutRed/v4" target="_blank" rel="noopener">GitHub</a></div>
</div><div class="footer-bottom"><p>&copy; 2026 outred.org. Games belong to their creators.</p></div></div></footer>`;

/* Plain Markdown copy of a page, for AI agents that ask for text/markdown */
function markdown(html, title, desc, url) {
  const abs = (u) => (u[0] === '/' ? SITE + u : u);
  let t = html.replace(/\n/g, ' ')
    .replace(/<(svg|form|button|script)\b.*?<\/\1>/g, '').replace(/<nav class="(crumbs|settings-nav)".*?<\/nav>/g, '')
    .replace(/<div class="settings-row".*?<div class="settings-row-info">/g, '')
    .replace(/<a class="game-card" href="([^"]+)"[^>]*>.*?game-card-title">(.*?)<\/h\d>.*?<\/a>/g, (m, u, x) => `\n* [${x}](${abs(u)})`)
    .replace(/<a class="top-game-item" href="([^"]+)"[^>]*>.*?top-game-title">(.*?)<\/span><\/a>/g, (m, u, x) => `\n* [${x}](${abs(u)})`)
    .replace(/<a class="cat-chip[^"]*"[^>]*?href="([^"]+)"[^>]*>(.*?)<span class="cat-count">(\d+)<\/span><\/a>/g, (m, u, x, n) => `\n* [${x}](${abs(u)}) (${n} games)`)
    .replace(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g, '\n* $1: $2')
    .replace(/<a [^>]*?href="([^"]+)"[^>]*>(.*?)<\/a>/g, (m, u, x) => ` [${x.replace(/<[^>]+>/g, ' ').trim()}](${abs(u)}) `)
    .replace(/<strong>(.*?)<\/strong>/g, '**$1**')
    .replace(/<h([1-3])[^>]*>(.*?)<\/h\1>/g, (m, n, x) => `\n\n${'#'.repeat(n)} ${x}\n\n`).replace(/<\/(p|section|div|dl|aside)>/g, '\n\n')
    .replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  t = t.split('\n').map((l) => l.replace(/\s+/g, ' ').replace(/ ([.,)])(?=\s|$)/g, '$1').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return `${desc ? `> ${desc}\n\n` : ''}${t}\n\nPage: ${url}\nMore about this site: ${SITE}/llms.txt\n`;
}

function page(p, { title, desc, body, active, noindex, ld, img, scripts = [], bodyAttr = '', preload = '' }) {
  const url = SITE + '/' + p.replace(/index\.html$/, '');
  if (title.length > 65) console.log('long title', title.length, title);
  if (desc && (desc.length > 165 || desc.length < 70)) console.log('description length', desc.length, p);
  const md = p === '404.html' ? '' : '/' + p.replace(/\.html$/, '.md');
  if (md) out(md.slice(1), markdown(body, title, desc, url));
  const og = SITE + (img || '/assets/og.jpg');
  out(p, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">\n` : ''}${noindex ? '<meta name="robots" content="noindex, follow">\n' : `<meta name="robots" content="max-image-preview:large">\n<link rel="canonical" href="${url}">\n`}<link rel="icon" id="favicon" href="/assets/img/icon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/assets/img/icon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="/assets/img/icon-192.png">
<script src="/js/tabcloak.js?v=${V}"></script>
${md ? `<link rel="alternate" type="text/markdown" href="${md}">\n` : ''}<link rel="manifest" href="/assets/json/manifest.json">
<meta name="theme-color" content="#0b0b12">
<link rel="preload" href="/assets/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
${preload}<link rel="stylesheet" href="/css/style.css?v=${V}">
<meta property="og:site_name" content="OutRed">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
${desc ? `<meta property="og:description" content="${esc(desc)}">\n` : ''}<meta property="og:url" content="${url}">
<meta property="og:image" content="${og}">
<meta name="twitter:card" content="summary_large_image">
${ld ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body${bodyAttr}>
${nav(active)}
<main class="page" id="main">
${body}
</main>
${footer}
<script src="/js/core.js?v=${V}" defer></script>
<script src="/js/webmcp.js?v=${V}" defer></script>
${scripts.map((s) => `<script src="/js/${s}?v=${V}" defer></script>\n`).join('')}</body>
</html>
`);
  return url;
}

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '');
const alias = (g) => plain(`${g.title} ${g.oldTitle} ${g.root.replace(/%20|-/g, ' ')} ${g.cats.map((c) => catInfo[c].name).join(' ')}`).split(' ').filter((w, i, a) => w && a.indexOf(w) === i).join(' ');
const card = (g, { eager = false, search = false, h = 'h3' } = {}) => `<a class="game-card" href="${g.url}"${search ? ` data-s="${alias(g)}"` : ''}><div class="game-card-thumb"><img src="${g.thumb}" alt="" width="480" height="300"${eager ? '' : ' loading="lazy" decoding="async"'}></div><div class="game-card-info"><${h} class="game-card-title">${esc(g.title)}</${h}></div></a>`;
const grid = (list, o = {}, cls = '') => `<div class="games-grid ${cls}">${list.map((g, i) => card(g, { ...o, eager: i < (o.eager || 0) })).join('')}</div>`;
const chips = (current) => `<nav class="cat-row" aria-label="Categories"><a class="cat-chip${current ? '' : ' active'}" href="/projects/">All<span class="cat-count">${N}</span></a>${cats.map((c) => `<a class="cat-chip${c.id === current ? ' active" aria-current="page' : ''}" href="${c.url}">${c.name}<span class="cat-count">${c.games.length}</span></a>`).join('')}</nav>`;
const crumbs = (list) => `<nav class="crumbs" aria-label="Breadcrumb">${list.map(([t, u]) => (u ? `<a href="${u}">${esc(t)}</a><span aria-hidden="true">/</span>` : esc(t))).join('')}</nav>`;
const crumbLd = (list) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([t, u], i) => ({ '@type': 'ListItem', position: i + 1, name: t, ...(u ? { item: SITE + u } : {}) })) });
const listLd = (list) => ({ '@type': 'ItemList', numberOfItems: list.length, itemListElement: list.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + g.url, name: g.title })) });
const cut = (s, n) => {
  if (s.length <= n) return s;
  const parts = s.match(/[^.!?]+[.!?]+(\s|$)/g) || [s];
  let r = '';
  for (const q of parts) { if ((r + q).trim().length > n) break; r += q; }
  return r.trim() || s.slice(0, s.lastIndexOf(' ', n - 3)) + '...';
};
const urls = [];

const EMAIL_LINK = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;
const ORG = { '@type': 'Organization', '@id': SITE + '/#org', name: 'OutRed', alternateName: 'outred.org', url: SITE + '/', description: 'OutRed is a free website for playing games in the browser, with no download and no account.', logo: { '@type': 'ImageObject', url: SITE + '/assets/img/icon-512.png', width: 512, height: 512 }, sameAs: ['https://github.com/OutRed', DISCORD], email: EMAIL, contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: EMAIL, url: SITE + '/contact.html', availableLanguage: 'en' } };

/* Home */
const sections = ['2-player', 'driving', 'puzzle', 'platform', 'shooting', 'idle'];
const used = new Set(popular.slice(0, 18));
const faq = [
  ['Is OutRed free?', 'Yes. Every game is free and there is no account to create.'],
  ['Do I need to download anything?', 'No. Games open in your browser. Flash games work too, because the page includes a Flash player that needs no install.'],
  ['Does it work on a Chromebook or phone?', 'Any modern browser will do. Games that use the keyboard need a laptop or Chromebook. Tap and swipe games such as 2048 and Crossy Road are fine on a phone. Large 3D games take longer to load.'],
  ['What if a game will not load?', `Give big games a minute the first time, then refresh the page. If it still does not start, tell us on <a href="${DISCORD}" target="_blank" rel="noopener">Discord</a> and we will look at it.`],
  ['Will my progress be saved?', 'Most idle and strategy games save in your browser. Clearing your browsing data or using a private window will erase it.'],
];
urls.push([page('index.html', {
  title: 'OutRed: Free Online Games to Play in Your Browser',
  desc: `Play ${N} free games right in your browser. Slope, Retro Bowl, Drive Mad, 2 player games and more. No download and no sign up.`,
  active: '/', scripts: ['daily.js'],
  ld: [
    { '@type': 'WebSite', '@id': SITE + '/#site', name: 'OutRed', alternateName: 'outred.org', url: SITE + '/', description: `${N} free games that run in the browser.`, inLanguage: 'en', publisher: { '@id': SITE + '/#org' }, potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: SITE + '/projects/?q={search_term_string}' }, 'query-input': 'required name=search_term_string' } },
    ORG,
    { '@type': 'FAQPage', '@id': SITE + '/#faq', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } })) },
    { ...listLd(popular.slice(0, 18)), name: 'Popular games' }],
  body: `<section class="hero"><div class="hero-bg"></div><div class="hero-grid"></div><div class="container"><div class="hero-content">
<h1>Free games, ready to play</h1>
<p class="hero-sub">${N} free games that open right in your browser. Pick one and you are in.</p>
<div class="hero-cta"><a href="/projects/" class="btn btn-primary">${I.play} Browse all games</a><a href="/category/2-player/" class="btn btn-secondary">2 player games</a></div>
</div></div></section>
<div class="container">
<div class="ad-slot ad-leaderboard" id="ad-home-top"></div>
<section class="section" style="padding:0 0 44px" aria-label="Daily challenge"><div class="daily-card" id="daily-card"><img id="daily-img" src="/assets/og.jpg" alt="" width="480" height="300"><div><a href="/daily/" class="daily-num" id="daily-num">Daily challenge</a><h2 id="daily-title">A new game every day</h2><p id="daily-goal">Play the game of the day, beat its challenge and build a streak.</p></div><div class="daily-side"><div class="daily-count"><strong id="daily-streak">0</strong><span>day streak</span></div><a href="/daily/" class="btn btn-primary btn-sm" id="daily-play">${I.play} <span>Play now</span></a></div></div></section>
<section class="section" style="padding-top:0"><div class="section-header"><h2 class="section-title">Popular games</h2><a href="/projects/" class="section-link">View all ${N}</a></div>${grid(popular.slice(0, 18), { eager: 6 })}</section>
${sections.map((id) => {
    const c = catBy[id];
    const pick = best(c.games.filter((g) => !used.has(g))).slice(0, 6);
    pick.forEach((g) => used.add(g));
    return `<section class="section" style="padding-top:0"><div class="section-header"><h2 class="section-title">${c.name} games</h2><a href="${c.url}" class="section-link">All ${c.games.length} ${c.name.toLowerCase()} games</a></div>${grid(pick)}</section>`;
  }).join('\n')}
<section class="section" style="padding-top:0"><div class="section-header"><h2 class="section-title">All categories</h2></div>${chips('home').replace(' active', '')}</section>
<section class="game-text" style="padding-bottom:64px"><h2>What is OutRed?</h2>
<p>OutRed is a collection of browser games for breaks, bus rides and slow afternoons. It has old Flash favorites that would otherwise be gone, small contest games you have probably never heard of, and the big names everybody plays. Each game has its own page with the controls, so you are not stuck guessing which key jumps.</p>
<p>There is also a <a href="/settings/tabcloak.html">tab cloak</a> that changes the name and icon of your tab, a <a href="/settings/panickey.html">panic key</a> that jumps to another site, and ten color <a href="/settings/appearance.html">themes</a>.</p>
${faq.map(([q, a]) => `<h2>${q}</h2><p>${a}</p>`).join('\n')}</section>
</div>` }), 1]);

/* Daily challenge */
{
  const trail = [['Home', '/'], ['Daily Challenge']];
  const stat = (id, word) => `<div class="daily-count"><strong id="${id}">0</strong><span>${word}</span></div>`;
  out('assets/json/daily.json', JSON.stringify(daily.map(({ g, goal }) => ({ slug: g.slug, title: g.title, goal, ...(needsKeys(g) ? { keys: 1 } : {}) }))));
  urls.push([page('daily/index.html', {
    title: 'Daily Challenge: A New Free Game Every Day | OutRed', active: '/daily/', scripts: ['daily.js'], bodyAttr: ' data-daily="page"',
    desc: 'Play the game of the day on OutRed, beat its challenge and keep your streak going. A new free browser game every day at midnight, with no sign up.',
    ld: [crumbLd(trail)],
    body: `<div class="container daily-page">${crumbs(trail)}<div class="page-head"><h1>Daily challenge</h1><p>One game and one goal, new every day at midnight.</p></div>
<div class="daily-card" id="daily-card"><img id="daily-img" src="/assets/og.jpg" alt="" width="480" height="300"><div><span class="daily-num" id="daily-num">Today</span><h2 id="daily-title">The game of the day</h2><p class="daily-goal" id="daily-goal">Turn on JavaScript to see today\u2019s game, or pick one from the list below.</p><p id="daily-state" style="margin-top:8px;font-size:.9rem"></p><div class="daily-btns"><a href="/projects/" class="btn btn-primary" id="daily-play">${I.play} <span>Play</span></a><button type="button" class="btn btn-secondary" id="daily-share">${I.share} <span>Share</span></button></div></div></div>
<div class="daily-stats">${stat('daily-streak', 'day streak')}${stat('daily-best', 'best streak')}${stat('daily-beat', 'challenges beaten')}<div class="daily-count"><strong id="daily-next">Midnight</strong><span>until the next game</span></div></div>
<section id="daily-past-wrap" hidden><div class="section-header"><h2 class="section-title">Last 7 days</h2></div><div id="daily-past" style="margin-bottom:36px"></div></section>
<div class="game-text"><h2>How it works</h2><p>Everybody gets the same game each day. Press play on its page and the day is added to your streak. Reach the goal and press the button that says you beat it. Nobody checks, so be honest.</p><h2>How do I keep my streak?</h2><p>Play the game of the day at least once before midnight on your own clock. Miss a day and the count goes back to zero, but your best streak stays.</p><h2>Where is my streak saved?</h2><p>In this browser only, so there is no account. Clearing your browsing data or using a private window will erase it, and another device starts from zero.</p></div>
<section class="section" style="padding-top:44px"><div class="section-header"><h2 class="section-title">Games in the daily challenge</h2><a href="/projects/" class="section-link">All ${N} games</a></div>${grid(best(daily.map((d) => d.g)).slice(0, 18))}</section></div>` }), 0.9]);
}

/* All games */
urls.push([page('projects/index.html', {
  title: `All ${N} Free Games | OutRed`,
  desc: `The full list of ${N} free games on OutRed, from 2048 to WORLDLE+. Search by name or pick a category and play in your browser.`.replace('WORLDLE', 'WORDLE'),
  active: '/projects/', scripts: ['games.js'], ld: [crumbLd([['Home', '/'], ['All Games']]), listLd(games)],
  body: `<div class="container">${crumbs([['Home', '/'], ['All Games']])}
<div class="page-head"><h1>All games</h1><p>The whole collection from A to Z. Type a name, or choose a category to narrow it down.</p></div>
<form class="page-search" id="page-search-form" action="/projects/" role="search"><div id="page-search-wrap" class="page-search" style="margin:0"><span class="ps-icon">${I.search}</span><input type="search" name="q" id="page-search" autocomplete="off" placeholder="Search games" aria-label="Search games"><button type="button" class="ps-clear" id="search-clear" aria-label="Clear search">${I.x}</button></div></form>
${chips()}
<p class="results-count" id="results-count" aria-live="polite" style="margin-bottom:18px">${N} games</p>
<div class="games-grid" id="games-grid">${games.map((g, i) => card(g, { search: true, eager: i < 6, h: 'h2' })).join('')}</div>
<div class="empty-state" id="no-results" hidden><h2>No games found</h2><p>Check the spelling or try a shorter word.</p></div>
<div style="height:64px"></div></div>` }), 0.9]);

/* Categories */
for (const c of cats) {
  const list = best(c.games);
  const trail = [['Home', '/'], ['All Games', '/projects/'], [`${c.name} Games`]];
  urls.push([page(`category/${c.id}/index.html`, {
    title: `${c.title} | ${c.games.length} Free Games`, active: c.url,
    desc: cut(`${c.games.length} free ${c.name.toLowerCase()} games to play in your browser, including ${list.slice(0, 3).map((g) => g.title).join(', ')}. No download and no sign up needed.`, 164),
    ld: [crumbLd(trail), listLd(list)],
    body: `<div class="container">${crumbs(trail)}<div class="page-head"><h1>${c.title}</h1><p>${c.text[0]}</p></div>${chips(c.id)}${grid(list, { eager: 6, h: 'h2' })}<div class="game-text" style="padding-bottom:64px"><h2>Where to start</h2><p>${c.text[1]}</p></div></div>` }), 0.8]);
}

/* Games */
const flash = new Set(rows('flash.txt').map((r) => r[0]));
const series = (g) => g.title.toLowerCase().replace(/[:(].*/, '').replace(/\b(\d+|ii|iii|idle|the)\b/g, '').trim().split(/\s+/).slice(0, 2).join(' ');
const related = (g) => games.filter((o) => o !== g && !(o.noindex && !g.noindex)).map((o) => {
  const same = o.cats.filter((c) => g.cats.includes(c)).length;
  let s = same * 3 + (o.cats[0] === g.cats[0] ? 2 : 0) + (rank.has(o) ? 1.5 : 0) + (series(o) === series(g) ? 20 : 0);
  let h = 0; for (const ch of g.slug + o.slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0; // spreads links evenly over the site
  return [s + (h % 1000) / 500, o];
}).sort((a, b) => b[0] - a[0]).slice(0, 12).map((x) => x[1]);
const andList = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

for (const g of games) {
  const main = catBy[g.cats[0]];
  const trail = [['Home', '/'], ['All Games', '/projects/'], [`${main.name} Games`, main.url], [g.title]];
  const rel = related(g);
  const touch = /tap|swipe|touch|finger|phone/i.test(g.controls);
  let title = `${g.title} | Play Free on OutRed`;
  if (title.length > 60) title = `${g.title} | Play on OutRed`;
  if (title.length > 65) title = `${g.title} | OutRed`;
  const u = page(`projects/${g.slug}/index.html`, {
    title, noindex: g.noindex, img: g.thumb, active: '', scripts: ['player.js', ...(dailyAt.has(g) ? ['daily.js'] : [])],
    desc: cut(`Play ${g.title} free in your browser. ${g.about}`, 160).length < 75 ? cut(`Play ${g.title} free in your browser, with controls and tips. No download, no sign up and nothing to install.`, 164) : cut(`Play ${g.title} free in your browser. ${g.about}`, 160),
    preload: `<link rel="preload" as="image" href="${g.thumb}" fetchpriority="high">\n`,
    ld: [crumbLd(trail), { '@type': ['VideoGame', 'WebApplication'], name: g.title, url: SITE + g.url, image: SITE + g.thumb, description: g.about, genre: g.cats.map((c) => catInfo[c].name), gamePlatform: 'Web browser', operatingSystem: 'Any', applicationCategory: 'GameApplication', playMode: g.cats.includes('2-player') || g.cats.includes('io') ? 'MultiPlayer' : 'SinglePlayer', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }],
    body: `<div class="container">${crumbs(trail)}
<div class="player-layout"><div class="player-main">${dailyAt.has(g) ? `
<div class="daily-box" id="daily-box" data-i="${dailyAt.get(g)}" data-len="${daily.length}" hidden><div><a href="/daily/" class="daily-num" id="daily-num">Daily challenge</a><div><strong>${esc(daily[dailyAt.get(g)].goal)}</strong></div><p id="daily-state" role="status"></p></div><div class="daily-btns"><button type="button" class="btn btn-primary btn-sm" id="daily-done" hidden>I beat it</button><button type="button" class="btn btn-secondary btn-sm" id="daily-share" hidden>${I.share} <span>Share</span></button></div></div>` : ''}
<div id="player-wrap" data-src="${esc(g.src)}" data-title="${esc(g.title)}"><button type="button" class="poster" id="play-btn" aria-label="Play ${esc(g.title)}"><img src="${g.thumb}" alt="" width="480" height="300"><span class="poster-mid"><img src="${g.thumb}" alt="${esc(g.title)} game" width="480" height="300"><span class="btn btn-primary">${I.play} Play now</span></span></button><button type="button" id="fill-exit">Close</button></div>
<div class="player-bar"><div class="player-title-wrap"><h1>${esc(g.title)}</h1></div><div class="player-btns"><button type="button" class="btn btn-secondary btn-sm" id="fs-btn" aria-label="Full screen">${I.full} Full screen</button><button type="button" class="btn btn-secondary btn-sm" id="tab-btn">${I.tab} New tab</button><button type="button" class="btn btn-secondary btn-sm" id="share-btn">${I.share} <span>Share</span></button></div></div>
<div class="ad-slot ad-full-banner" id="ad-game"></div>
<div class="game-text"><h2>About ${esc(g.title)}</h2><p>${esc(g.about)}</p>
<h2>How to play</h2><p><strong>Controls:</strong> ${esc(g.controls)}.</p><p><strong>Tip:</strong> ${esc(g.tip)}</p>
${flash.has(g.root) ? '<p>This was made in Flash. It runs here through a built in player, so there is nothing to install. If you see a round play button, click it once more to start.</p>' : ''}</div>
</div>
<aside class="player-sidebar"><div class="ad-slot ad-rectangle" id="ad-game-side"></div><div class="widget"><h2 class="widget-title">Game info</h2><dl class="facts"><dt>Type</dt><dd>${andList(g.cats.map((c) => `<a href="${catInfo[c] && catBy[c].url}">${catInfo[c].name}</a>`))}</dd><dt>Players</dt><dd>${g.cats.includes('2-player') ? 'Up to 2 or more on one device' : g.cats.includes('io') ? 'Online' : '1'}</dd><dt>Best on</dt><dd>${touch ? 'Computer or phone' : 'Computer'}</dd><dt>Price</dt><dd>Free</dd></dl></div>
<div class="widget"><h2 class="widget-title">Popular now</h2><div class="top-games-list">${popular.filter((p) => p !== g && !rel.slice(0, 12).includes(p)).slice(0, 6).map((p) => `<a class="top-game-item" href="${p.url}"><img class="top-game-thumb" src="${p.thumb}" alt="" width="46" height="34" loading="lazy"><span class="top-game-title">${esc(p.title)}</span></a>`).join('')}</div></div></aside></div>
<section class="section" style="padding-top:0"><div class="section-header"><h2 class="section-title">More like ${esc(g.title)}</h2><a href="${main.url}" class="section-link">All ${main.name.toLowerCase()} games</a></div>${grid(rel)}</section></div>`,
  });
  if (!g.noindex) urls.push([u, 0.7, g]);
}

/* Settings */
const setNav = (cur) => `<nav class="settings-nav" aria-label="Settings"><div class="settings-nav-label">Settings</div>${[['', 'General', I.sliders], ['appearance.html', 'Appearance', I.palette], ['tabcloak.html', 'Tab Cloak', I.window], ['panickey.html', 'Panic Key', I.bolt], ['blanktab.html', 'Blank Tab', I.blank]].map(([f, t, i]) => `<a href="/settings/${f}"${cur === t ? ' class="active" aria-current="page"' : ''}>${i}${t}</a>`).join('')}</nav>`;
const row = (t, d, c, col) => `<div class="settings-row"${col ? ' style="flex-direction:column;align-items:flex-start"' : ''}><div class="settings-row-info"><h2 style="font-size:.95rem">${t}</h2><p>${d}</p></div>${c}</div>`;
const setPage = (file, id, name, o) => urls.push([page(`settings/${file}`, { title: o.title, desc: o.desc, active: '', noindex: o.noindex, scripts: ['settings.js'], bodyAttr: ` data-settings-page="${id}"`, body: `<div class="container settings-page"><div class="settings-layout">${setNav(name)}<div><div class="settings-card"><div class="settings-card-header"><h1 style="font-size:1.3rem;letter-spacing:0">${name}</h1><p>${o.intro}</p></div><div class="settings-body">${o.body}</div></div>${o.after || ''}</div></div></div>` }), 0.4, null, o.noindex]);
const linkCard = (i, u, t, d) => `<a href="${u}" class="settings-card" style="padding:20px"${u[0] === 'h' ? ' target="_blank" rel="noopener"' : ''}><span class="settings-icon">${i}</span><strong>${t}</strong><p style="font-size:.84rem;color:var(--text-muted);margin-top:4px">${d}</p></a>`;
setPage('index.html', 'general', 'General', { title: 'Settings | OutRed', noindex: true, intro: 'Everything is saved in this browser only.', body: row('Reset everything', 'Clears your tab cloak, panic key, theme and snow. Game saves and your daily streak are not touched.', '<button type="button" class="btn btn-ghost btn-sm" id="clear-all-btn">Reset all</button>'), after: `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(max(200px,40%),1fr));gap:14px;margin-top:20px">${linkCard(I.window, '/settings/tabcloak.html', 'Tab Cloak', 'Change the name and icon of this tab.')}${linkCard(I.bolt, '/settings/panickey.html', 'Panic Key', 'One key that takes you to another site.')}${linkCard(I.blank, '/settings/blanktab.html', 'Blank Tab', 'Open OutRed in an about:blank tab.')}${linkCard(I.palette, '/settings/appearance.html', 'Appearance', 'Ten themes, and snow if you want it.')}${linkCard(I.chat, DISCORD, 'Discord', 'Join the community server.')}</div>` });
const themes = [['dark', 'Dark', '#0b0b12', '#e63946'], ['amoled', 'AMOLED Black', '#000', '#222'], ['midnight', 'Midnight', '#04040e', '#202055'], ['dim', 'Dim', '#1c1c2e', '#404075'], ['light', 'Light', '#fff', '#c8c8dc'], ['ocean', 'Ocean', '#020d1c', '#3b9eff'], ['forest', 'Forest', '#020e08', '#22c55e'], ['purple', 'Purple', '#07040f', '#a855f7'], ['sunset', 'Sunset', '#0f0600', '#f97316'], ['rose', 'Rose', '#0f0208', '#f43f8e']];
setPage('appearance.html', 'appearance', 'Appearance', { title: 'Themes and Appearance | OutRed Settings', noindex: true, intro: 'Choose how OutRed looks on this device.', body: row('Theme', 'Saved for every page.', `<div class="theme-grid">${themes.map(([id, n, a, b]) => `<button type="button" class="theme-btn" data-theme-btn="${id}"><span class="theme-swatch" style="background:linear-gradient(135deg,${a} 50%,${b} 50%);border:1px solid var(--border-hover)"></span>${n}</button>`).join('')}</div>`, true) + row('Snow', 'Snowflakes drift down every page.', '<label class="toggle"><input type="checkbox" id="snow-toggle" aria-label="Snow"><span class="toggle-track"></span></label>') });
const cloaks = [['Google Classroom', 'Classroom', 'classroom'], ['Google Docs', 'Untitled document - Google Docs', 'docs'], ['Khan Academy', 'Khan Academy', 'khan'], ['Quizlet', 'Quizlet', 'quizlet'], ['Duolingo', 'Duolingo', 'duolingo'], ['Wikipedia', 'Wikipedia', 'wikipedia']];
setPage('tabcloak.html', 'tabcloak', 'Tab Cloak', { title: 'Tab Cloak: Change Your Tab Title and Icon | OutRed', desc: 'A free tab cloak. Give your browser tab a new title and icon with one click, or type your own. Works across every page and game on OutRed.', intro: 'Give this tab a different name and icon. It stays on for every page and game here until you clear it.', body: row('Quick choices', 'One click sets both the title and the icon.', `<div style="display:flex;flex-wrap:wrap;gap:10px">${cloaks.map(([n, t, i]) => `<button type="button" class="btn btn-secondary btn-sm" data-cloak-title="${t}" data-cloak-icon="/assets/cloak/${i}.png"><img src="/assets/cloak/${i}.png" width="16" height="16" alt=""> ${n}</button>`).join('')}</div>`, true) + row('Your own title', 'The words shown on the tab.', '<input type="text" id="cloak-title" class="settings-input" placeholder="Classroom" aria-label="Tab title">') + row('Your own icon', 'The address of a picture, ending in .png or .ico.', '<input type="url" id="cloak-favicon" class="settings-input" placeholder="https://example.com/icon.png" aria-label="Icon address">') + row('Turn it off', 'Go back to the normal OutRed tab.', '<button type="button" id="cloak-clear" class="btn btn-ghost btn-sm">Clear</button>'), after: `<div class="game-text"><h2>What is a tab cloak?</h2><p>A tab cloak, sometimes called a tab cloaker, changes the title and the small icon that your browser shows on a tab. The page itself stays the same. Only the label at the top of the window is different.</p><h2>How to cloak a tab</h2><p>Click one of the quick choices above. The tab changes right away and keeps the new look on every page and game on OutRed. To use something else, type your own title and paste the address of an icon.</p><h2>What it does not do</h2><p>It does not hide your browsing history, and the address bar still says outred.org. Anyone who manages your network or your device can still see which sites you open.</p><h2>The old icon is still showing</h2><p>Safari holds on to icons for a while. Reload the page once, or close the tab and open it again. For a faster way out, set up a <a href="/settings/panickey.html">panic key</a>.</p></div>` });
setPage('panickey.html', 'panickey', 'Panic Key', { title: 'Panic Key: Leave the Page With One Key | OutRed', desc: 'Set a panic key on OutRed. Press it on any page or in the middle of a game and the tab goes straight to the site you picked.', intro: 'Pick a key and a website. Press the key on any page, or in the middle of a game, and the tab goes there at once.', body: row('Your key', 'Choose one you do not use in games.', '<div style="display:flex;align-items:center;gap:12px"><kbd id="key-display" style="min-width:48px;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:6px 14px;font-weight:700;text-align:center">None</kbd><button type="button" id="capture-key-btn" class="btn btn-secondary btn-sm">Set key</button></div>') + row('Where to go', 'Google opens if you leave this empty.', '<input type="text" inputmode="url" id="panic-url" class="settings-input" placeholder="https://google.com" aria-label="Website address" autocomplete="off">') + row('Quick choices', 'Click one to use it.', `<div style="display:flex;gap:10px;flex-wrap:wrap">${[['https://www.google.com', 'Google'], ['https://classroom.google.com', 'Google Classroom', 'classroom'], ['https://docs.google.com', 'Google Docs', 'docs'], ['https://www.khanacademy.org', 'Khan Academy', 'khan']].map(([u, t, i]) => `<button type="button" class="btn btn-secondary btn-sm" data-url="${u}">${i ? `<img src="/assets/cloak/${i}.png" width="16" height="16" alt="">` : I.search} ${t}</button>`).join('')}</div>`, true) + row('Turn it off', 'Removes the key and the address.', '<button type="button" id="panic-clear" class="btn btn-ghost btn-sm">Clear</button>'), after: '<p style="font-size:.84rem;color:var(--text-muted);margin-top:14px">A few games are hosted on other sites. Browsers do not let us hear key presses inside those, so click outside the game first.</p>' });
setPage('blanktab.html', 'blanktab', 'Blank Tab', { title: 'About Blank Tab: Open a Site in about:blank | OutRed', desc: 'Open OutRed or another website inside an about:blank tab with one click. Your theme, tab cloak, panic key and game saves keep working.', intro: 'Open OutRed, or another website, in a tab whose address says about:blank.', body: row('Open OutRed', 'Your theme, tab cloak, panic key and game saves come with you.', `<button type="button" id="blank-open" class="btn btn-primary btn-sm">${I.tab} Open blank tab</button>`) + row('Open another website', 'Type its address. Some websites do not allow this and will stay empty.', '<form id="blank-form" style="display:flex;gap:10px;flex-wrap:wrap;width:100%"><input type="text" inputmode="url" id="blank-url" class="settings-input" style="flex:1;min-width:200px" placeholder="https://example.com" aria-label="Website address" autocomplete="off"><button type="submit" class="btn btn-secondary btn-sm">Open</button></form>', true), after: `<div class="game-text"><h2>What is an about:blank tab?</h2><p>It is an empty page that every browser has built in. This tool opens one and shows a website inside it, so the address bar says about:blank instead of the address of the site.</p><h2>If nothing opens</h2><p>Your browser may have blocked the new tab. Look for a pop up notice near the address bar, allow pop ups for this site and click the button again.</p><h2>What it does not do</h2><p>It does not make you anonymous, and it does not open sites that your network blocks. Anyone who manages your network or your device can still see which sites you visit.</p><h2>Change the name of the tab</h2><p>Pick a title and icon on the <a href="/settings/tabcloak.html">tab cloak</a> page and the blank tab will use them too. You can also set a <a href="/settings/panickey.html">panic key</a> to leave quickly.</p></div>` });

/* Text pages */
const textPage = (p, title, desc, h1, html, type = 'WebPage') => urls.push([page(p, { title, desc, ld: [{ '@type': type, name: h1, url: `${SITE}/${p}`, description: desc, isPartOf: { '@type': 'WebSite', '@id': SITE + '/#site', name: 'OutRed', url: SITE + '/' }, ...(type === 'WebPage' ? {} : { mainEntity: ORG }) }, crumbLd([['Home', '/'], [h1]])], body: `<div class="container">${crumbs([['Home', '/'], [h1]])}<div class="page-head" style="padding-bottom:0"><h1>${h1}</h1></div><div class="game-text" style="padding-bottom:72px">${html}</div></div>` }), 0.3]);
textPage('about.html', 'About OutRed | Free Browser Games', 'What OutRed is, what you can do on the site, and where to go when a game breaks or you have a question.', 'About OutRed', `<p>OutRed is a free site with ${N} games you can play in a browser. It started as a small project on GitHub, and the code is still <a href="https://github.com/OutRed/v4" target="_blank" rel="noopener">open for anyone to read</a>.</p><h2>What you can do here</h2><p>Browse <a href="/projects/">all games</a>, pick a category, or change how your tab looks with the <a href="/settings/tabcloak.html">tab cloak</a>. There is nothing to buy.</p><h2>Get in touch</h2><p>To report a broken game or ask about a game you made, see the <a href="/contact.html">contact page</a>.</p>`, 'AboutPage');
textPage('contact.html', 'Contact | OutRed', 'How to reach OutRed about a broken game, a credit or removal request from a creator, or anything else on the site.', 'Contact OutRed', `<p>Email us at ${EMAIL_LINK}.</p><h2>Report a broken game</h2><p>Games break when a browser changes or another site goes away. Tell us which one on <a href="${DISCORD}" target="_blank" rel="noopener">Discord</a> or by email and we will fix it or take it down.</p><h2>For game creators</h2><p>If a game here is yours and you want a credit, a link or its removal, email us, message us on Discord or <a href="https://github.com/OutRed/v4/issues" target="_blank" rel="noopener">open an issue on GitHub</a>. Include the name of the game and a link that shows it is yours.</p><h2>Anything else</h2><p>Questions and ideas are welcome in the same places. GitHub issues are public, so use email for anything private.</p>`, 'ContactPage');
textPage('terms.html', 'Terms of Use | OutRed', 'The simple rules for using OutRed: what you can expect from the site, who owns the games, and what we ask of you.', 'Terms of use', `<p>These terms apply when you use outred.org.</p><h2>Using the site</h2><p>OutRed is free. Please do not use it to break the law, attack the site, or get in the way of other people using it. If you are on a school or work network, its rules still apply to you.</p><h2>Who owns the games</h2><p>Games, names and artwork belong to their creators. OutRed does not claim to own them. Creators can ask for a credit or removal on the <a href="/contact.html">contact page</a>.</p><h2>No promises about uptime</h2><p>The site and its games are offered as they are. A game may stop working, change or be removed at any time, and saved progress can be lost.</p><h2>Other sites</h2><p>Some games and links load content from other companies. They have their own terms, and we do not control what they do.</p><h2>Privacy and changes</h2><p>Our <a href="/privacy.html">privacy page</a> explains what is stored. If these terms change, the new version will be posted here. Last updated December 29, 2026.</p>`);
textPage('privacy.html', 'Privacy | OutRed', 'What OutRed stores in your browser, what Google Analytics collects, and what the games themselves may load.', 'Privacy', `<p>OutRed has no accounts, so we never ask for your name, email or password.</p><h2>Saved on your device</h2><p>Your theme, tab cloak, panic key, daily challenge streak and game saves stay in this browser. You can clear them from <a href="/settings/">Settings</a> or by clearing your browsing data.</p><h2>Visitor statistics</h2><p>We use Google Analytics to count visits and see which games are played. It uses cookies and collects things like your browser type, rough location and the pages you open. You can read <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener">how Google uses this data</a> or install <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener">its opt out add on</a>.</p><h2>Inside the games</h2><p>Games are made by other people. Some load their own ads, statistics or online play from other companies, and those follow their own privacy rules.</p>`);
page('404.html', { title: 'Page not found | OutRed', noindex: true, body: `<div class="container"><div class="page-404" style="min-height:0;padding:64px 0 40px"><p class="big-num" aria-hidden="true">404</p><h1 style="font-size:1.6rem;margin:12px 0">This page does not exist</h1><p>The link may be old. Here are some games that do exist.</p><a href="/projects/" class="btn btn-primary">Browse all games</a></div>${grid(popular.slice(0, 12))}<div style="height:64px"></div></div>` });

/* Old player address: send people to the page of the game they had open */
const map = Object.fromEntries(games.map((g) => [g.root, g.slug]));
out('g/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>OutRed</title><meta name="robots" content="noindex">
<script>
var m=${JSON.stringify(map)},r='';
try{r=localStorage.getItem('currentroot')||(localStorage.getItem('currentgame')||'').split('/')[3]||''}catch(e){}
location.replace(Object.prototype.hasOwnProperty.call(m,r)?'/projects/'+m[r]+'/':'/projects/');
</script><noscript><meta http-equiv="refresh" content="0;url=/projects/"></noscript></head><body></body></html>
`);

/* Files for search engines */
const xml = (s) => esc(s).replace(/'/g, '&apos;');
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.filter((u) => !u[3]).map(([u, , g]) => `<url><loc>${xml(u)}</loc><lastmod>${TODAY}</lastmod>${g ? `<image:image><image:loc>${xml(SITE + g.thumb)}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>
`);
out('robots.txt', `User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: /\nDisallow: /g/assets/\n\nSitemap: ${SITE}/sitemap.xml\n`);
out(`${KEY}.txt`, KEY);

/* Files for AI agents */
out('assets/json/agent-games.json', JSON.stringify({ categories: cats.map((c) => ({ id: c.id, name: c.name, url: SITE + c.url, games: c.games.length })), games: games.map((g) => ({ slug: g.slug, title: g.title, url: SITE + g.url, categories: g.cats, about: g.about, controls: g.controls, tip: g.tip })) }));
out('llms.txt', `# OutRed

> OutRed (outred.org) is a free website with ${N} games that run in the browser. There is nothing to download, no account and nothing to buy.

Every game has its own page with a description, controls and a tip. Every page is also available as Markdown: send "Accept: text/markdown", or replace .html with .md (for folders, add index.md).

## Main pages

- [All games](${SITE}/projects/index.md): the full list from A to Z
- [Daily challenge](${SITE}/daily/index.md): one game and one goal, new every day
- [About](${SITE}/about.md): what OutRed is
- [Contact](${SITE}/contact.md): report a broken game or ask for a credit or removal. Email: ${EMAIL}
- [Tab cloak](${SITE}/settings/tabcloak.md): change the title and icon of a browser tab
- [Panic key](${SITE}/settings/panickey.md): one key that leaves the page
- [Blank tab](${SITE}/settings/blanktab.md): open OutRed or another site in an about:blank tab

## Categories

${cats.map((c) => `- [${c.title}](${SITE}${c.url}index.md): ${c.games.length} games`).join('\n')}

## Popular games

${popular.map((g) => `- [${g.title}](${SITE}${g.url}index.md): ${cut(g.about, 140)}`).join('\n')}

## For agents

- [MCP server](${SITE}/mcp): read only, no sign in, Streamable HTTP. Tools: search_games, get_game, list_categories
- [Game data as JSON](${SITE}/assets/json/agent-games.json): every game with its categories, controls and link

## Optional

- [Terms](${SITE}/terms.md)
- [Privacy](${SITE}/privacy.md)
- [Sitemap](${SITE}/sitemap.xml)
`);
const CARD = { $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json', name: 'org.outred/games', title: 'OutRed Games', version: '1.0.0', description: 'Search the free browser games on OutRed and get their controls, tips and links.', websiteUrl: SITE + '/', icons: [{ src: SITE + '/assets/img/icon-192.png', mimeType: 'image/png', sizes: ['192x192'] }], repository: { url: 'https://github.com/OutRed/v4', source: 'github' }, remotes: [{ type: 'streamable-http', url: SITE + '/mcp', supportedProtocolVersions: ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'] }] };
// The first draft of server cards (SEP-1649) used other field names, so this file carries both.
out('.well-known/mcp/server-card.json', JSON.stringify({ ...CARD, protocolVersion: '2025-11-25', serverInfo: { name: CARD.name, title: CARD.title, version: CARD.version }, iconUrl: SITE + '/assets/img/icon-192.png', documentationUrl: SITE + '/llms.txt', transport: { type: 'streamable-http', endpoint: SITE + '/mcp' }, capabilities: { tools: {} }, authentication: { required: false }, tools: ['dynamic'] }, null, 1));
out('.well-known/ai-catalog.json', JSON.stringify({ specVersion: '1.0', entries: [{ identifier: 'urn:air:outred.org:mcp:games', type: 'application/mcp-server-card+json', data: CARD }] }, null, 1));
out('assets/json/games.json', JSON.stringify(games.map((g) => ({ title: g.title, slug: g.slug, root: g.root, file: old[g.root].file, img: g.img, description: g.about, categories: g.cats })), null, 1));
out('assets/json/manifest.json', JSON.stringify({ name: 'OutRed Games', short_name: 'OutRed', description: 'Free games that run in your browser.', start_url: '/', scope: '/', display: 'standalone', theme_color: '#0b0b12', background_color: '#0b0b12', icons: [192, 512].map((s) => ({ src: `/assets/img/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }, null, 1));

/* Remove pages of games that are no longer listed */
for (const dir of ['projects', 'category']) for (const d of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) if (d.isDirectory() && !written.has(`${dir}/${d.name}/index.html`)) { fs.rmSync(path.join(ROOT, dir, d.name), { recursive: true }); console.log('removed old page', dir, d.name); }
console.log(`${N} games, ${cats.length} categories, ${urls.filter((u) => !u[3]).length} addresses in the sitemap, ${games.filter((g) => g.noindex).length} hidden from Google`);
