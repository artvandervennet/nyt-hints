// Shared by the background script and the content script: which NYT page is
// which game, where word.tips keeps that game's hints, and the date helpers
// both sides use to line a puzzle up with its hints.
(function (root) {
  'use strict';

  // `page` is the word.tips page for the game. `clueSource` is the folder
  // word.tips files a crossword's per-clue pages under. `rollsAtLocalMidnight`
  // marks games whose puzzle changes with the date on the player's clock.
  const GAMES = {
    wordle: {
      label: 'Wordle', kind: 'wordle', path: /^\/games\/wordle/,
      page: 'todays-wordle-answer', rollsAtLocalMidnight: true,
    },
    connections: {
      label: 'Connections', kind: 'connections', path: /^\/games\/connections/,
      page: 'connections-hints-today', rollsAtLocalMidnight: true,
    },
    strands: {
      label: 'Strands', kind: 'strands', path: /^\/games\/strands/,
      page: 'todays-nyt-strands-hints-spangram-answers', rollsAtLocalMidnight: true,
    },
    mini: {
      label: 'The Mini', kind: 'crossword', path: /^\/crosswords\/game\/mini/,
      page: 'todays-nyt-mini-crossword-clues-answers', clueSource: 'ny-times-mini',
    },
    midi: {
      label: 'The Midi', kind: 'crossword', path: /^\/crosswords\/game\/midi/,
      page: 'nyt-midi-crossword-todays-hints-answers', clueSource: 'ny-times-midi',
    },
    crossword: {
      label: 'The Crossword', kind: 'crossword', path: /^\/crosswords\/game\/daily/,
      page: 'todays-nyt-the-crossword-clues-answers-hints', clueSource: 'ny-times',
    },
    bee: {
      label: 'Spelling Bee', kind: 'bee', path: /^\/puzzles\/spelling-bee/,
      page: 'spelling-bee-answers',
    },
    letterboxed: {
      label: 'Letter Boxed', kind: 'letterboxed', path: /^\/puzzles\/letter-boxed/,
      page: 'letterboxed-todays-hints-answers',
    },
    pips: {
      label: 'Pips', kind: 'pips', path: /^\/games\/pips/,
      page: 'nyt-pips-todays-hints-answers', rollsAtLocalMidnight: true,
    },
    sports: {
      label: 'Connections: Sports Edition', kind: 'connections',
      path: /^\/athletic\/connections-sports-edition/,
      page: 'nyt-connections-sports-edition-hints-answers', rollsAtLocalMidnight: true,
    },
  };

  const SITE = 'https://word.tips';

  function gameForPath(pathname) {
    for (const id of Object.keys(GAMES)) {
      if (GAMES[id].path.test(pathname)) return id;
    }
    return null;
  }

  function pageUrl(id) {
    return SITE + '/' + GAMES[id].page + '/';
  }

  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const pad = (n) => String(n).padStart(2, '0');

  // Accepts "2026-12-14", "2026-12-14T00:00:00.000Z", "December 14, 2026",
  // "Monday, December 14, 2026" and "Dec 14, 2026". Returns "2026-12-14" or null.
  function isoDate(text) {
    if (typeof text !== 'string') return null;
    const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(text);
    if (iso) return iso[0];
    const long = /([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(text);
    if (!long) return null;
    const month = MONTHS.indexOf(long[1].slice(0, 3).toLowerCase());
    if (month < 0) return null;
    return long[3] + '-' + pad(month + 1) + '-' + pad(long[2]);
  }

  function localIsoDate(now) {
    const d = now || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // "2026-12-14" -> "Mon 14 Dec"
  function shortDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return iso || 'an unknown date';
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const month = MONTHS[d.getMonth()];
    return days[d.getDay()] + ' ' + d.getDate() + ' ' + month[0].toUpperCase() + month.slice(1);
  }

  // Chooses which of word.tips' puzzles to show for the date the player is on.
  // `match` is true for an exact date, false when only another day is on offer,
  // and null when the page gave no date to compare with. A later puzzle is
  // never chosen: word.tips publishes some answers a day early.
  function pickPuzzle(puzzles, expectedDate) {
    if (!Array.isArray(puzzles) || puzzles.length === 0) return null;
    if (!expectedDate) return { puzzle: puzzles[0], match: null };
    const exact = puzzles.find((p) => p.date === expectedDate);
    if (exact) return { puzzle: exact, match: true };
    const earlier = puzzles
      .filter((p) => p.date && p.date < expectedDate)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    if (earlier.length) return { puzzle: earlier[0], match: false };
    const undated = puzzles.find((p) => !p.date);
    return undated ? { puzzle: undated, match: null } : null;
  }

  // A fingerprint of one puzzle's content. The panel forgets what was revealed
  // when this changes, so yesterday's clicks never uncover today's answers.
  function puzzleId(puzzle) {
    const text = JSON.stringify(puzzle);
    let hash = 5381;
    for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
    return hash.toString(36) + ':' + text.length;
  }

  // Clue text as a comparison key: the two sites differ in quote marks and spacing.
  function clueKey(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  }

  root.NYTHints = root.NYTHints || {};
  Object.assign(root.NYTHints, {
    GAMES, SITE, gameForPath, pageUrl, isoDate, localIsoDate, shortDate, pickPuzzle, puzzleId, clueKey,
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
