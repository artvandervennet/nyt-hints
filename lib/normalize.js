// Turns a decoded word.tips page into the small object the panel renders:
// { kind, puzzles: [{ date, ... }] }, with today's puzzle first. Each word.tips
// page also carries years of past answers and page furniture, none of which is kept.
(function (root) {
  'use strict';

  const NH = root.NYTHints;

  const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
  const upper = (v) => str(v).toUpperCase();
  const list = (v) => (Array.isArray(v) ? v : []);
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

  // The page's own data sits in a different node from page to page, so look
  // for the node that has the field the game needs.
  function nodeWith(nodes, test) {
    const node = list(nodes).find((n) => n && typeof n === 'object' && test(n));
    if (!node) throw new Error('word.tips changed its data format for this game');
    return node;
  }

  function group(g) {
    return { name: str(g && g.name), hint: str(g && g.hint), words: list(g && g.words).map(upper) };
  }

  function connectionsPuzzle(p, date) {
    return {
      date: NH.isoDate(date || (p && p.date)),
      number: num(p && p.number),
      groups: list(p && p.groups).map(group),
    };
  }

  const NORMALIZERS = {
    wordle(nodes) {
      const node = nodeWith(nodes, (n) => Array.isArray(n.solutions));
      return node.solutions.map((s) => ({
        date: NH.isoDate(s.date),
        number: num(s.number),
        answer: upper(s.answer),
        hints: list(s.hints)
          .slice()
          .sort((a, b) => (a.number || 0) - (b.number || 0))
          .map((h) => str(h.value))
          .filter(Boolean),
      }));
    },

    connections(nodes) {
      const node = nodeWith(nodes, (n) => n.solutions && typeof n.solutions === 'object');
      const sol = node.solutions;
      // The main game has one puzzle plus an archive by month; the Sports
      // Edition has { today, yesterday }.
      if (Array.isArray(sol.groups)) {
        const puzzles = [connectionsPuzzle(sol, node.puzzleDate)];
        const past = node.pastSolutions && typeof node.pastSolutions === 'object'
          ? Object.values(node.pastSolutions).flatMap(list)
          : [];
        for (const p of past.slice(0, 3)) puzzles.push(connectionsPuzzle(p));
        return puzzles;
      }
      return ['today', 'yesterday'].filter((k) => sol[k]).map((k) => connectionsPuzzle(sol[k]));
    },

    strands(nodes) {
      const node = nodeWith(nodes, (n) => n.solutions && n.solutions.today);
      const sol = node.solutions;
      return ['today', 'tomorrow', 'yesterday', 'ereyesterday'].filter((k) => sol[k]).map((k) => ({
        date: NH.isoDate(sol[k].date),
        number: num(sol[k].number),
        clue: str(sol[k].clue),
        hint: str(sol[k].hint),
        spangram: upper(sol[k].spangram),
        answers: list(sol[k].answers).map(upper),
      }));
    },

    crossword(nodes) {
      const node = nodeWith(nodes, (n) => Array.isArray(n.clues));
      return [{
        date: NH.isoDate(node.date),
        clues: node.clues.map((c) => ({
          num: num(c.num),
          dir: upper(c.direction).startsWith('D') ? 'D' : 'A',
          clue: str(c.clue),
          slug: str(c.slug),
          word: upper(c.word),
        })),
      }];
    },

    bee(nodes) {
      const node = nodeWith(nodes, (n) => n.bee && Array.isArray(n.bee.answers));
      const bee = node.bee;
      const pangrams = list(bee.pangrams).map(upper);
      const answers = Array.from(new Set(list(bee.answers).map(upper))).sort();
      return [{
        date: NH.isoDate(bee.printDate),
        center: upper(bee.centerLetter),
        outer: list(bee.outerLetters).map(upper),
        pangrams,
        answers,
      }];
    },

    letterboxed(nodes) {
      const node = nodeWith(nodes, (n) => Array.isArray(n.sides));
      return [{
        date: NH.isoDate(node.breadcrumbLabel),
        sides: node.sides.map(upper),
        ourSolution: list(node.ourSolution).map(upper),
        others: list(node.solutionsByLength).map((g) => list(g && g.solutions).slice(0, 40).map(upper)),
      }];
    },

    pips(nodes) {
      const node = nodeWith(nodes, (n) => n.solutions && n.solutions.easy);
      const sol = node.solutions;
      const levels = {};
      for (const level of ['easy', 'medium', 'hard']) {
        const b = sol[level];
        if (!b || !Array.isArray(b.values)) continue;
        levels[level] = {
          width: num(b.width),
          height: num(b.height),
          values: b.values,
          directions: list(b.directions),
          colors: list(b.colors),
          labels: list(b.labels),
        };
      }
      return [{ date: NH.isoDate(sol.date), levels }];
    },
  };

  function normalize(gameId, nodes) {
    const game = NH.GAMES[gameId];
    if (!game) throw new Error('Unknown game: ' + gameId);
    const puzzles = NORMALIZERS[game.kind](nodes);
    if (!puzzles.length) throw new Error('word.tips has no puzzle for this game');
    return { kind: game.kind, puzzles };
  }

  // The hints on a crossword clue's own page, weakest first.
  const HINT_ORDER = ['meaning', 'similar to', 'another clue', 'anagram'];

  function normalizeClueHints(nodes) {
    const node = nodeWith(nodes, (n) => Array.isArray(n.hints));
    const rank = (t) => {
      const i = HINT_ORDER.indexOf(t);
      return i < 0 ? HINT_ORDER.length : i;
    };
    return node.hints
      .map((h) => ({ type: str(h && h.type).toLowerCase(), hint: str(h && h.hint) }))
      .filter((h) => h.hint)
      .sort((a, b) => rank(a.type) - rank(b.type));
  }

  NH.normalize = normalize;
  NH.normalizeClueHints = normalizeClueHints;
})(typeof globalThis !== 'undefined' ? globalThis : this);
