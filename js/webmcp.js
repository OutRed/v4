/* OutRed: webmcp.js. Lets AI agents in the browser search and open games.
   Supports the current WebMCP draft (window.toolManager) and the earlier
   modelContext version that some browsers and checkers still use. */
'use strict';
(() => {
  let data;
  const games = () => (data = data || fetch('/assets/json/agent-games.json').then((r) => {
    if (!r.ok) throw new Error('The game list did not load');
    return r.json();
  }).catch((e) => { data = null; throw e; }));
  const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const brief = (g) => ({ slug: g.slug, title: g.title, url: g.url, categories: g.categories, about: g.about });
  const one = async (slug) => {
    const g = (await games()).games.find((x) => x.slug === String(slug || '').toLowerCase());
    if (!g) throw new Error('No game has that slug. Use search_games to find it.');
    return g;
  };
  const slug = { type: 'object', properties: { slug: { type: 'string', description: 'Game slug from search_games, for example "retro-bowl"' } }, required: ['slug'] };
  const tools = [
    {
      name: 'search_games', title: 'Search games', effect: 'none',
      description: 'Search the free browser games on OutRed by name or topic, and optionally by category.',
      inputSchema: { type: 'object', properties: {
        query: { type: 'string', description: 'Words to look for, such as "racing" or "retro bowl". Leave empty to list a category.' },
        category: { type: 'string', description: 'Category id, such as "puzzle", "driving" or "2-player"' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'How many results to return. Default 10.' } } },
      run: async ({ query, category, limit } = {}) => {
        const w = words(query);
        const hit = (await games()).games.filter((g) => {
          const t = words(`${g.title} ${g.categories.join(' ')} ${g.about}`).join(' ');
          return (!category || g.categories.includes(category)) && w.every((x) => t.includes(x));
        });
        const inTitle = (g) => (w.length && w.every((x) => words(g.title).join(' ').includes(x)) ? 0 : 1);
        hit.sort((a, b) => inTitle(a) - inTitle(b));
        return { total: hit.length, games: hit.slice(0, Math.min(50, Math.max(1, Number(limit) || 10))).map(brief) };
      },
    },
    { name: 'get_game', title: 'Get game details', effect: 'none', description: 'Get the description, controls and tip for one OutRed game.', inputSchema: slug, run: async (i) => one(i && i.slug) },
    { name: 'list_categories', title: 'List categories', effect: 'none', description: 'List the game categories on OutRed with how many games each one has.', inputSchema: { type: 'object', properties: {} }, run: async () => ({ categories: (await games()).categories }) },
    {
      name: 'open_game', title: 'Open a game', effect: 'modifies', description: 'Go to the page of one OutRed game in this tab. The player then presses Play now.', inputSchema: slug,
      run: async (i) => { const g = await one(i && i.slug); setTimeout(() => location.assign(new URL(g.url).pathname), 50); return { opened: g.url }; },
    },
  ];
  const quiet = (f) => { try { Promise.resolve(f()).catch(() => {}); } catch {} };

  if (window.toolManager && window.toolManager.registerTool) {
    tools.forEach((t) => quiet(() => window.toolManager.registerTool({
      name: t.name,
      naturalLanguageProperties: { title: t.title, description: t.description, inputSchema: t.inputSchema, outputSchema: { type: 'object' }, annotations: { effectHint: t.effect, outputTrustHint: 'trusted', audienceHint: 'user' } },
      execute: t.run,
    })));
  }
  const older = navigator.modelContext || document.modelContext;
  if (older && older.registerTool) {
    tools.forEach((t) => quiet(() => older.registerTool({
      name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: t.effect === 'none' },
      execute: async (input) => ({ content: [{ type: 'text', text: JSON.stringify(await t.run(input)) }] }),
    })));
  }
})();
