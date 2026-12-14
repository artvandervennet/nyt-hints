// Fetches hints from word.tips for the content script. The content script
// cannot do this itself: it runs under nytimes.com's cross-origin rules, and
// only the background page gets the extension's access to word.tips.
(function () {
  'use strict';

  const NH = globalThis.NYTHints;

  const CACHE_VERSION = 1;
  const RECHECK_MS = 10 * 60 * 1000; // how often to look again for a puzzle word.tips doesn't have yet
  const MAX_AGE_MS = 6 * 60 * 60 * 1000; // a cached puzzle for the right date is reused this long
  const TIMEOUT_MS = 15000;

  const inFlight = new Map();
  const clueHints = new Map();

  async function fetchNodes(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('word.tips answered ' + res.status);
      return NH.parsePage(await res.json());
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('word.tips took too long to answer');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadGame(id, wantDate, force) {
    const key = 'game:' + id;
    const stored = (await browser.storage.local.get(key))[key];
    const cached = stored && stored.v === CACHE_VERSION ? stored : null;

    if (cached && !force) {
      const age = Date.now() - cached.fetchedAt;
      const hasDate = !!wantDate && cached.data.puzzles.some((p) => p.date === wantDate);
      if (age < RECHECK_MS || (hasDate && age < MAX_AGE_MS)) {
        return { ok: true, data: cached.data, fetchedAt: cached.fetchedAt };
      }
    }

    try {
      const nodes = await fetchNodes(NH.pageUrl(id) + '__data.json');
      const data = NH.normalize(id, nodes);
      const fetchedAt = Date.now();
      await browser.storage.local.set({ [key]: { v: CACHE_VERSION, fetchedAt, data } });
      return { ok: true, data, fetchedAt };
    } catch (err) {
      const error = String((err && err.message) || err);
      // An old copy with a warning beats an empty panel.
      if (cached) return { ok: true, data: cached.data, fetchedAt: cached.fetchedAt, stale: true, error };
      return { ok: false, error };
    }
  }

  function getGame(id, wantDate, force) {
    if (!NH.GAMES[id]) return Promise.resolve({ ok: false, error: 'Unknown game' });
    const key = id + '|' + (wantDate || '') + '|' + (force ? 1 : 0);
    if (!inFlight.has(key)) {
      const job = loadGame(id, wantDate, force).finally(() => inFlight.delete(key));
      inFlight.set(key, job);
    }
    return inFlight.get(key);
  }

  async function getClueHints(id, slug) {
    const game = NH.GAMES[id];
    if (!game || !game.clueSource || typeof slug !== 'string' || !slug || slug.length > 300) {
      return { ok: false, error: 'Unknown clue' };
    }
    const key = game.clueSource + '/' + slug;
    if (clueHints.has(key)) return { ok: true, hints: clueHints.get(key) };
    try {
      const url = NH.SITE + '/crossword-solver/' + game.clueSource + '/' + encodeURIComponent(slug) + '/__data.json';
      const hints = NH.normalizeClueHints(await fetchNodes(url));
      clueHints.set(key, hints);
      return { ok: true, hints };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  }

  browser.runtime.onMessage.addListener((msg) => {
    if (!msg || typeof msg !== 'object') return undefined;
    if (msg.type === 'getGame') return getGame(msg.game, NH.isoDate(msg.wantDate), !!msg.force);
    if (msg.type === 'getClueHints') return getClueHints(msg.game, msg.slug);
    return undefined;
  });
})();
