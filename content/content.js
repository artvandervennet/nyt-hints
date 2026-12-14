// The hints panel on NYT game pages. It works out which game the page is,
// asks the background script for that game's word.tips data, and shows it
// with everything hidden until asked for.
(function () {
  'use strict';

  if (window.top !== window) return;
  const NH = globalThis.NYTHints;
  const ROOT_ID = 'nyt-hints-root';
  if (!NH || document.getElementById(ROOT_ID)) return;

  const POLL_MS = 800;
  const GROUP_COLOURS = [
    ['Yellow', '#f9df6d'],
    ['Green', '#a0c35a'],
    ['Blue', '#b0c4ef'],
    ['Purple', '#ba81c5'],
  ];
  const PIP_TINTS = ['#f6c1c1', '#bfe3c0', '#bcd4f6', '#f6e3a8', '#dcc4f0', '#f6cfa6', '#b8e6e1', '#e8c0d8'];

  const state = {
    gameId: null,
    open: false,
    loading: false,
    response: null, // last answer from the background script
    expected: null, // the date of the puzzle on this page, if the page tells us
    puzzleId: null, // fingerprint of the puzzle the reveals below belong to
    revealed: new Set(),
    clueHints: new Map(),
    xwTab: 'A',
    pipsLevel: 'easy',
    currentClue: null,
    signature: '',
  };

  // ---------- helpers ----------

  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value == null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : String(value));
    }
    for (const child of children.flat()) {
      if (child == null || child === false) continue;
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  const button = (cls, text, onclick, extra) =>
    h('button', Object.assign({ class: cls, type: 'button', text, onclick }, extra || {}));

  async function send(message) {
    try {
      const res = await browser.runtime.sendMessage(message);
      return res || { ok: false, error: 'No answer from the extension' };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  }

  const capitalise = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

  // ---------- reading the NYT page ----------

  // Spelling Bee and Letter Boxed pages carry today's puzzle in an inline
  // script, which says exactly which puzzle the page is showing.
  function inlineGameData() {
    for (const script of document.scripts) {
      const text = script.textContent;
      if (!text || text.indexOf('gameData') < 0) continue;
      const date = /"printDate":"(\d{4}-\d{2}-\d{2})"/.exec(text);
      const center = /"centerLetter":"([a-z])"/i.exec(text);
      const outer = /"outerLetters":\[([^\]]*)\]/.exec(text);
      const sides = /"sides":\[([^\]]*)\]/.exec(text);
      const letters = (m) => (m ? m[1].replace(/[^a-z]/gi, '').toUpperCase() : null);
      return {
        date: date ? date[1] : null,
        center: center ? center[1].toUpperCase() : null,
        outer: letters(outer),
        sides: sides ? sides[1].replace(/[^a-z,]/gi, '').toUpperCase() : null,
      };
    }
    return null;
  }

  function expectedDate() {
    const game = NH.GAMES[state.gameId];
    if (game.kind === 'crossword') {
      const inUrl = /\/(\d{4})\/(\d{1,2})\/(\d{1,2})(?:\/|$)/.exec(location.pathname);
      if (inUrl) return inUrl[1] + '-' + inUrl[2].padStart(2, '0') + '-' + inUrl[3].padStart(2, '0');
      const el = document.querySelector('[class*="xwd__details--date"]');
      return NH.isoDate(el ? el.textContent : '') || NH.isoDate(document.title);
    }
    if (game.kind === 'bee' || game.kind === 'letterboxed') {
      const data = inlineGameData();
      return data ? data.date : null;
    }
    return game.rollsAtLocalMidnight ? NH.localIsoDate() : null;
  }

  // Compares the puzzle on the page with word.tips' puzzle where the page
  // shows enough to do so. true: same puzzle, false: different, null: can't tell.
  function contentMatches(puzzle) {
    const kind = NH.GAMES[state.gameId].kind;
    if (kind === 'bee') {
      const data = inlineGameData();
      if (!data || !data.center || !data.outer) return null;
      const sort = (s) => Array.from(s).sort().join('');
      return data.center === puzzle.center && sort(data.outer) === sort(puzzle.outer.join(''));
    }
    if (kind === 'letterboxed') {
      const data = inlineGameData();
      if (!data || !data.sides) return null;
      return data.sides === puzzle.sides.join(',');
    }
    if (kind === 'crossword') {
      const onPage = new Set();
      for (const el of document.querySelectorAll('[class*="xwd__clue--text"]')) {
        const key = NH.clueKey(el.textContent);
        if (key) onPage.add(key);
      }
      if (onPage.size < 5 || !puzzle.clues.length) return null;
      const shared = puzzle.clues.filter((c) => onPage.has(NH.clueKey(c.clue))).length;
      const ratio = shared / puzzle.clues.length;
      if (ratio >= 0.6) return true;
      if (ratio <= 0.2) return false;
    }
    return null;
  }

  // The clue the player has selected in the crossword, as a word.tips clue.
  function selectedClue(clues) {
    const li = document.querySelector('[class*="xwd__clue--selected"]');
    if (li) {
      const textEl = li.querySelector('[class*="xwd__clue--text"]');
      const labelEl = li.querySelector('[class*="xwd__clue--label"]');
      const key = NH.clueKey(textEl ? textEl.textContent : '');
      const number = parseInt(labelEl ? labelEl.textContent : '', 10);
      const wrap = li.closest('[class*="xwd__clue-list--wrapper"]');
      const title = wrap ? wrap.querySelector('[class*="xwd__clue-list--title"]') : null;
      const titleText = title ? title.textContent : '';
      const dir = /down/i.test(titleText) ? 'D' : /across/i.test(titleText) ? 'A' : null;

      let hits = key ? clues.filter((c) => NH.clueKey(c.clue) === key) : [];
      if (hits.length > 1 && !isNaN(number)) hits = hits.filter((c) => c.num === number);
      if (hits.length > 1 && dir) hits = hits.filter((c) => c.dir === dir);
      if (hits.length) return hits[0];
      if (!isNaN(number) && dir) {
        const byNumber = clues.find((c) => c.num === number && c.dir === dir);
        if (byNumber) return byNumber;
      }
    }
    const bar = document.querySelector('[class*="xwd__clue-bar-desktop--number"]');
    const m = bar ? /(\d+)\s*([AD])/i.exec(bar.textContent) : null;
    if (m) {
      const number = Number(m[1]);
      const dir = m[2].toUpperCase();
      return clues.find((c) => c.num === number && c.dir === dir) || null;
    }
    return null;
  }

  // ---------- pieces of the panel ----------

  // A labelled line whose value stays hidden until "Show" is clicked.
  function secretRow(key, label, text) {
    const row = h('div', { class: 'row' });
    const paint = () => {
      row.replaceChildren(
        h('span', { class: 'row-label', text: label }),
        state.revealed.has(key)
          ? h('span', { class: 'row-value', text })
          : button('btn', 'Show', () => { state.revealed.add(key); paint(); }, { 'aria-label': 'Show ' + label })
      );
    };
    paint();
    return row;
  }

  // An answer as blank tiles. A click on a tile shows that letter; "Show" shows all.
  function answerTiles(key, word, label) {
    const tiles = h('span', { class: 'tiles' });
    const chars = Array.from(word);
    const showAll = button('btn', 'Show', () => { state.revealed.add(key); paint(); },
      { 'aria-label': 'Show the whole answer' });
    const paint = () => {
      const all = state.revealed.has(key);
      let position = 0;
      tiles.replaceChildren(...chars.map((ch, i) => {
        if (!/[A-Za-z0-9]/.test(ch)) return h('span', { class: 'tile-gap', text: ch.trim() });
        position += 1;
        const shown = all || state.revealed.has(key + ':' + i);
        return h('button', {
          class: 'tile' + (shown ? ' shown' : ''),
          type: 'button',
          text: shown ? ch : '',
          disabled: shown,
          'aria-label': shown ? ch : 'Show letter ' + position,
          onclick: () => { state.revealed.add(key + ':' + i); paint(); },
        });
      }));
      showAll.hidden = all;
    };
    paint();
    return h('div', { class: 'answer' },
      label ? h('span', { class: 'row-label', text: label }) : null, tiles, showAll);
  }

  // A word as dots. First click shows its first two letters, second click the word.
  function wordChip(key, word, extraClass) {
    const chip = h('button', { class: 'chip' + (extraClass ? ' ' + extraClass : ''), type: 'button' });
    const dots = (n) => '•'.repeat(Math.max(0, n));
    const paint = () => {
      const full = state.revealed.has(key);
      const start = state.revealed.has(key + ':start');
      chip.textContent = full ? word : start ? word.slice(0, 2) + dots(word.length - 2) : dots(word.length);
      chip.classList.toggle('shown', full);
      chip.disabled = full;
      chip.setAttribute('aria-label', full ? word
        : start ? word.length + ' letters, starts with ' + word.slice(0, 2) + '. Show the word'
          : word.length + ' letters. Show the first two letters');
    };
    chip.addEventListener('click', () => {
      state.revealed.add(state.revealed.has(key + ':start') ? key : key + ':start');
      paint();
    });
    paint();
    return chip;
  }

  // A row of hidden words, each shown by its own click.
  function secretWords(key, label, words) {
    const box = h('span', { class: 'row-value chips' });
    const paint = () => {
      box.replaceChildren(...words.map((word, i) => {
        const shown = state.revealed.has(key + ':' + i);
        return h('button', {
          class: 'chip word' + (shown ? ' shown' : ''),
          type: 'button',
          text: shown ? word : 'Word ' + (i + 1),
          disabled: shown,
          'aria-label': shown ? word : 'Show word ' + (i + 1),
          onclick: () => { state.revealed.add(key + ':' + i); paint(); },
        });
      }));
    };
    paint();
    return h('div', { class: 'row' }, h('span', { class: 'row-label', text: label }), box);
  }

  // A list that stays hidden behind one button.
  function secretList(key, label, items) {
    const box = h('div', {});
    const paint = () => {
      box.replaceChildren(state.revealed.has(key)
        ? h('ul', { class: 'list' }, items.map((item) => h('li', { text: item })))
        : button('btn', label, () => { state.revealed.add(key); paint(); }));
    };
    paint();
    return box;
  }

  function tabs(options, current, onPick) {
    return h('div', { class: 'tabs' }, options.map(([value, label]) =>
      button('tab', label, () => onPick(value), { 'aria-pressed': String(value === current) })));
  }

  // ---------- one renderer per kind of game ----------

  const RENDER = {
    wordle(p) {
      return [
        h('h3', { text: 'Hints' }),
        p.hints.length
          ? p.hints.map((hint, i) => secretRow('hint:' + i, 'Hint ' + (i + 1), hint))
          : h('p', { class: 'muted', text: 'word.tips has no hints for this puzzle.' }),
        h('h3', { text: 'Answer' }),
        answerTiles('answer', p.answer),
        h('p', { class: 'muted', text: 'Click a tile to show one letter.' }),
      ];
    },

    connections(p) {
      return p.groups.map((g, i) => {
        const [colour, swatch] = GROUP_COLOURS[i] || ['Group ' + (i + 1), ''];
        const box = h('div', { class: 'group' },
          h('div', { class: 'group-name', text: colour }),
          g.hint ? secretRow('g' + i + ':hint', 'Hint', g.hint) : null,
          secretRow('g' + i + ':name', 'Category', g.name),
          secretWords('g' + i + ':word', 'Words', g.words));
        if (swatch) box.style.setProperty('--swatch', swatch);
        return box;
      });
    },

    strands(p) {
      return [
        h('div', { class: 'row' },
          h('span', { class: 'row-label', text: 'Theme' }),
          h('span', { class: 'row-value', text: p.clue })),
        p.hint ? secretRow('hint', 'Hint', p.hint) : null,
        h('h3', { text: 'Spangram' }),
        answerTiles('spangram', p.spangram),
        h('h3', { text: 'Theme words (' + p.answers.length + ')' }),
        p.answers.map((word, i) => answerTiles('word:' + i, word)),
      ];
    },

    crossword(p) {
      const rows = p.clues.filter((c) => c.dir === state.xwTab).map(clueRow);
      return [
        tabs([['A', 'Across'], ['D', 'Down']], state.xwTab, (dir) => { state.xwTab = dir; render(); }),
        rows.length ? rows : h('p', { class: 'muted', text: 'No clues in this direction.' }),
      ];
    },

    bee(p) {
      const pangrams = new Set(p.pangrams);
      const byLength = new Map();
      for (const word of p.answers) {
        if (pangrams.has(word)) continue;
        if (!byLength.has(word.length)) byLength.set(word.length, []);
        byLength.get(word.length).push(word);
      }
      const lengths = Array.from(byLength.keys()).sort((a, b) => a - b);
      return [
        h('p', {},
          h('span', { class: 'letters', text: p.center }), ' + ',
          h('span', { class: 'letters', text: p.outer.join('') }),
          h('span', { class: 'muted', text: ' · ' + p.answers.length + ' words' })),
        h('p', { class: 'muted', text: 'Click a word once for its first two letters, twice for the word.' }),
        h('h3', { text: 'Pangrams (' + p.pangrams.length + ')' }),
        h('div', { class: 'chips' }, p.pangrams.map((w) => wordChip('bee:' + w, w, 'pangram'))),
        lengths.map((n) => [
          h('h3', { text: n + ' letters (' + byLength.get(n).length + ')' }),
          h('div', { class: 'chips' }, byLength.get(n).map((w) => wordChip('bee:' + w, w))),
        ]),
      ];
    },

    letterboxed(p) {
      const labels = ['Other two-word solutions', 'Three-word solutions'];
      return [
        h('p', {}, h('span', { class: 'letters', text: p.sides.join(' · ') })),
        h('h3', { text: "NYT's solution" }),
        p.ourSolution.map((word, i) => answerTiles('ours:' + i, word)),
        p.others.map((items, i) => {
          const rest = i === 0 ? items.filter((s) => s !== p.ourSolution.join(' ')) : items;
          if (!rest.length) return null;
          const label = labels[i] || 'More solutions';
          return [h('h3', { text: label }), secretList('others:' + i, 'Show ' + rest.length, rest)];
        }),
      ];
    },

    pips(p) {
      const levels = Object.keys(p.levels);
      if (!levels.length) return h('p', { class: 'muted', text: 'word.tips has no solution for this puzzle.' });
      if (!p.levels[state.pipsLevel]) state.pipsLevel = levels[0];
      return [
        tabs(levels.map((l) => [l, capitalise(l)]), state.pipsLevel, (l) => { state.pipsLevel = l; render(); }),
        pipsBoard(state.pipsLevel, p.levels[state.pipsLevel]),
      ];
    },
  };

  function clueRow(clue) {
    const id = clue.num + clue.dir;
    const hintsBox = h('div', { class: 'clue-hints' });
    const hintsBtn = button('btn', 'Hints', loadHints);

    function paintHints() {
      const res = state.clueHints.get(id);
      if (!res) return;
      hintsBtn.hidden = res.ok;
      hintsBtn.disabled = false;
      hintsBtn.textContent = res.ok ? 'Hints' : 'Try again';
      if (!res.ok) {
        hintsBox.replaceChildren(h('p', { class: 'muted', text: "Couldn't load hints: " + res.error }));
      } else if (!res.hints.length) {
        hintsBox.replaceChildren(h('p', { class: 'muted', text: 'word.tips has no extra hints for this clue.' }));
      } else {
        hintsBox.replaceChildren(...res.hints.map((hint, i) =>
          secretRow('clue:' + id + ':hint:' + i, capitalise(hint.type) || 'Hint', hint.hint)));
      }
    }

    async function loadHints() {
      hintsBtn.disabled = true;
      hintsBtn.textContent = 'Loading…';
      state.clueHints.set(id, await send({ type: 'getClueHints', game: state.gameId, slug: clue.slug }));
      paintHints();
    }

    const answer = answerTiles('clue:' + id, clue.word);
    answer.append(hintsBtn);
    const row = h('div', { class: 'clue' + (state.currentClue === id ? ' current' : ''), 'data-clue': id },
      h('p', { class: 'clue-text' }, h('span', { class: 'clue-num', text: id }), clue.clue),
      answer,
      hintsBox);
    paintHints();
    return row;
  }

  // The solved board. A click on a square shows the domino that covers it.
  function pipsBoard(level, board) {
    const partner = { R: [0, 1], L: [0, -1], D: [1, 0], U: [-1, 0] };
    const allKey = 'pips:' + level;
    const dominoKey = (r, c) => {
      const d = (board.directions[r] || [])[c];
      const [dr, dc] = partner[d] || [0, 0];
      const a = r + ',' + c;
      const b = (r + dr) + ',' + (c + dc);
      return allKey + ':' + (a < b ? a + '|' + b : b + '|' + a);
    };
    const grid = h('div', { class: 'pips' });
    grid.style.gridTemplateColumns = 'repeat(' + (board.width || (board.values[0] || []).length) + ', 34px)';
    const showAll = button('btn', 'Show the whole board', () => { state.revealed.add(allKey); paint(); });

    const paint = () => {
      const all = state.revealed.has(allKey);
      const cells = [];
      board.values.forEach((line, r) => {
        (line || []).forEach((value, c) => {
          if (value == null) { cells.push(h('span', {})); return; }
          const key = dominoKey(r, c);
          const shown = all || state.revealed.has(key);
          const dir = (board.directions[r] || [])[c];
          const label = (board.labels[r] || [])[c];
          const tint = (board.colors[r] || [])[c];
          const cell = h('button', {
            class: 'pip' + (shown && partner[dir] ? ' join-' + dir : ''),
            type: 'button',
            disabled: shown,
            'aria-label': shown ? String(value) : 'Show the domino on row ' + (r + 1) + ', column ' + (c + 1),
            onclick: () => { state.revealed.add(key); paint(); },
          }, shown ? String(value) : '', label ? h('span', { class: 'pip-label', text: label }) : null);
          if (tint != null) cell.style.setProperty('--tint', PIP_TINTS[tint % PIP_TINTS.length]);
          if (tint != null) cell.style.color = '#121212';
          cells.push(cell);
        });
      });
      grid.replaceChildren(...cells);
      showAll.hidden = all;
    };
    paint();
    return h('div', {}, grid, showAll,
      h('p', { class: 'muted', text: 'Click a square to show the domino on it. Numbers are pip counts.' }));
  }

  // ---------- the panel itself ----------

  const host = h('div', { id: ROOT_ID });
  const shadow = host.attachShadow({ mode: 'open' });
  const titleEl = h('div', { class: 'title' });
  const subEl = h('div', { class: 'sub' });
  const warnEl = h('p', { class: 'warn', role: 'status', hidden: true });
  const bodyEl = h('div', { class: 'body' });
  const sourceLink = h('a', { target: '_blank', rel: 'noopener noreferrer', text: 'Open on word.tips' });
  const headEl = h('div', { class: 'head' },
    h('div', { class: 'head-text' }, titleEl, subEl),
    button('icon-btn', '↻', () => load(true), { 'aria-label': 'Reload hints', title: 'Reload hints' }),
    button('icon-btn', '×', () => setOpen(false), { 'aria-label': 'Close hints', title: 'Close' }));
  const panel = h('section', { class: 'panel', 'aria-label': 'Hints from word.tips', hidden: true },
    headEl, warnEl, bodyEl,
    h('div', { class: 'foot' }, h('span', { text: 'Hints from word.tips' }), sourceLink));
  const launcher = button('launcher', 'Hints', () => setOpen(true), { 'aria-label': 'Show hints for this puzzle' });
  shadow.append(h('style', { text: NH.CSS }), launcher, panel);

  // Clicks in the panel must not take keyboard focus from the game, and keys
  // pressed on the panel's own buttons must not reach the game as guesses.
  host.addEventListener('mousedown', (e) => e.preventDefault());
  for (const type of ['keydown', 'keyup', 'keypress']) {
    host.addEventListener(type, (e) => e.stopPropagation());
  }

  function render() {
    const game = NH.GAMES[state.gameId];
    const scroll = bodyEl.scrollTop;
    titleEl.textContent = game.label;
    sourceLink.href = NH.pageUrl(state.gameId);
    subEl.textContent = '';
    warnEl.hidden = true;
    state.signature = signature();

    const res = state.response;
    if (!res) {
      bodyEl.replaceChildren(h('p', { class: 'muted', text: 'Loading hints…' }));
      return;
    }
    if (!res.ok) {
      bodyEl.replaceChildren(
        h('p', { text: "Couldn't load hints from word.tips." }),
        h('p', { class: 'muted', text: res.error }),
        button('btn', 'Try again', () => load(true)));
      return;
    }

    const picked = NH.pickPuzzle(res.data.puzzles, state.expected);
    if (!picked) {
      // Every puzzle word.tips has is newer than the one on this page.
      const oldest = res.data.puzzles.map((p) => p.date).filter(Boolean).sort()[0];
      bodyEl.replaceChildren(h('p', {
        text: 'This page shows the puzzle for ' + NH.shortDate(state.expected) + ', and word.tips only has '
          + NH.shortDate(oldest) + ' for this game.',
      }));
      return;
    }
    const puzzle = picked.puzzle;
    forgetRevealsIfNewPuzzle(puzzle);
    const same = contentMatches(puzzle);

    subEl.textContent = [puzzle.number ? '#' + puzzle.number : '', puzzle.date ? NH.shortDate(puzzle.date) : '']
      .filter(Boolean).join(' · ');

    const warnings = [];
    if (same === false) {
      warnings.push('These hints are for a different puzzle than the one on this page (word.tips has '
        + NH.shortDate(puzzle.date) + ').');
    } else if (same !== true && picked.match === false) {
      warnings.push('These hints are for ' + NH.shortDate(puzzle.date) + '. The puzzle on this page looks like '
        + NH.shortDate(state.expected) + ', and word.tips may not have it yet.');
    }
    if (res.stale) warnings.push("Couldn't reach word.tips just now, so this is an older copy.");
    warnEl.textContent = warnings.join(' ');
    warnEl.hidden = warnings.length === 0;

    const parts = [].concat(RENDER[res.data.kind](puzzle)).flat(Infinity).filter(Boolean);
    bodyEl.replaceChildren(...parts);
    bodyEl.scrollTop = scroll;
  }

  // Reveals belong to one puzzle. When the puzzle on show changes (a new day,
  // or a reload that brings another one), start again with everything hidden.
  function forgetRevealsIfNewPuzzle(puzzle) {
    const id = NH.puzzleId(puzzle);
    if (id === state.puzzleId) return;
    state.puzzleId = id;
    state.revealed.clear();
    state.clueHints.clear();
    state.currentClue = null;
  }

  // What the page currently says about its puzzle. When this changes (the
  // crossword's date and clue list arrive after the page loads), render again.
  function signature() {
    const res = state.response;
    if (!res || !res.ok) return '';
    const picked = NH.pickPuzzle(res.data.puzzles, state.expected);
    return (state.expected || '') + '|' + (picked ? contentMatches(picked.puzzle) : '');
  }

  async function load(force) {
    const gameId = state.gameId;
    state.loading = true;
    state.expected = expectedDate();
    if (!state.response || force) { state.response = null; render(); }
    const res = await send({ type: 'getGame', game: gameId, wantDate: state.expected, force: !!force });
    if (gameId !== state.gameId) return; // the page moved to another game meanwhile
    state.response = res;
    state.loading = false;
    render();
  }

  function setOpen(open) {
    state.open = open;
    panel.hidden = !open;
    launcher.hidden = open;
    browser.storage.local.set({ 'ui:open': open }).catch(() => {});
    if (open) { clampPanel(); if (!state.response && !state.loading) load(false); }
  }

  function followSelectedClue() {
    const res = state.response;
    if (!res || !res.ok || res.data.kind !== 'crossword') return;
    const picked = NH.pickPuzzle(res.data.puzzles, state.expected);
    if (!picked) return;
    const clue = selectedClue(picked.puzzle.clues);
    const id = clue ? clue.num + clue.dir : null;
    if (id === state.currentClue) return;
    state.currentClue = id;
    if (!clue) { render(); return; }
    state.xwTab = clue.dir;
    render();
    const row = bodyEl.querySelector('[data-clue="' + id + '"]');
    if (row) bodyEl.scrollTop = Math.max(0, row.offsetTop - bodyEl.offsetTop - 8);
  }

  function tick() {
    const gameId = NH.gameForPath(location.pathname);
    if (gameId !== state.gameId) { switchGame(gameId); return; }
    if (!gameId || !state.open || state.loading) return;
    const expected = expectedDate();
    if (expected !== state.expected) { load(false); return; }
    if (signature() !== state.signature) render();
    followSelectedClue();
  }

  function switchGame(gameId) {
    state.gameId = gameId;
    state.response = null;
    state.loading = false;
    state.expected = null;
    state.currentClue = null;
    state.signature = '';
    state.puzzleId = null;
    state.revealed.clear();
    state.clueHints.clear();
    host.hidden = !gameId;
    if (gameId && state.open) load(false);
  }

  // ---------- dragging ----------

  function placePanel(left, top) {
    const maxLeft = Math.max(0, window.innerWidth - panel.offsetWidth);
    const maxTop = Math.max(0, window.innerHeight - 40);
    panel.style.left = Math.min(Math.max(0, left), maxLeft) + 'px';
    panel.style.top = Math.min(Math.max(0, top), maxTop) + 'px';
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
  }

  function clampPanel() {
    if (panel.hidden || !panel.style.left) return;
    placePanel(parseFloat(panel.style.left), parseFloat(panel.style.top));
  }

  let drag = null;
  headEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    const box = panel.getBoundingClientRect();
    drag = { dx: e.clientX - box.left, dy: e.clientY - box.top };
    headEl.setPointerCapture(e.pointerId);
  });
  headEl.addEventListener('pointermove', (e) => {
    if (drag) placePanel(e.clientX - drag.dx, e.clientY - drag.dy);
  });
  const endDrag = () => {
    if (!drag) return;
    drag = null;
    browser.storage.local.set({
      'ui:pos': { left: parseFloat(panel.style.left), top: parseFloat(panel.style.top) },
    }).catch(() => {});
  };
  headEl.addEventListener('pointerup', endDrag);
  headEl.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', clampPanel);

  // ---------- start ----------

  async function start() {
    document.documentElement.append(host);
    let saved = {};
    try { saved = await browser.storage.local.get(['ui:open', 'ui:pos']); } catch (err) { /* defaults */ }
    switchGame(NH.gameForPath(location.pathname));
    const pos = saved['ui:pos'];
    if (pos && isFinite(pos.left) && isFinite(pos.top)) {
      panel.style.left = pos.left + 'px';
      panel.style.top = pos.top + 'px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
    }
    if (saved['ui:open'] && state.gameId) setOpen(true);
    setInterval(tick, POLL_MS);
  }

  start();
})();
