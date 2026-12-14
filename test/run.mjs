// Checks the word.tips decoding. `node test/run.mjs` runs offline on small
// samples; `node test/run.mjs --live` also fetches each game's real page.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const file of ['lib/devalue.js', 'lib/games.js', 'lib/normalize.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(root, file), 'utf8'), { filename: file });
}
const NH = globalThis.NYTHints;
let failed = 0;
const test = (name, fn) => Promise.resolve().then(fn).then(
  () => console.log('ok   ' + name),
  (err) => { failed += 1; console.log('FAIL ' + name + '\n     ' + err.message); });

await test('manifest.json and package.json carry the same version', () => {
  const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
  assert.equal(read('manifest.json').version, read('package.json').version);
});

await test('every file the manifest names exists', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  const named = [...manifest.background.scripts, ...manifest.content_scripts.flatMap((entry) => entry.js), ...Object.values(manifest.icons)];
  for (const file of named) assert.ok(fs.existsSync(path.join(root, file)), file + ' is missing');
});

await test('unflatten resolves indexes, shared values and tagged dates', () => {
  const flat = [{ a: 1, b: 2, when: 4 }, 'hello', [1, 3, -1], 7, ['Date', '2026-12-14T00:00:00.000Z']];
  assert.deepEqual(NH.unflatten(flat), { a: 'hello', b: ['hello', 7, undefined], when: '2026-12-14T00:00:00.000Z' });
});

await test('parsePage skips nodes without data', () => {
  const nodes = NH.parsePage({ nodes: [null, { type: 'skip' }, { type: 'data', data: [{ x: 1 }, 5] }] });
  assert.deepEqual(nodes, [{ x: 5 }]);
});

await test('isoDate reads the date formats both sites use', () => {
  assert.equal(NH.isoDate('2026-12-14T00:00:00.000Z'), '2026-12-14');
  assert.equal(NH.isoDate('Monday, December 14, 2026'), '2026-12-14');
  assert.equal(NH.isoDate('Dec 4, 2026'), '2026-12-04');
  assert.equal(NH.isoDate("Today's Letter Boxed Hints & Answers for December 14, 2026"), '2026-12-14');
  assert.equal(NH.isoDate('The New York Times Crossword'), null);
});

await test('pickPuzzle never shows a later puzzle', () => {
  const puzzles = [{ date: '2026-12-14' }, { date: '2026-12-15' }, { date: '2026-12-13' }];
  assert.deepEqual(NH.pickPuzzle(puzzles, '2026-12-14'), { puzzle: puzzles[0], match: true });
  assert.deepEqual(NH.pickPuzzle(puzzles, '2026-12-16'), { puzzle: puzzles[1], match: false });
  assert.equal(NH.pickPuzzle([{ date: '2026-12-15' }], '2026-12-14'), null);
  assert.deepEqual(NH.pickPuzzle(puzzles, null), { puzzle: puzzles[0], match: null });
});

await test('puzzleId changes with the puzzle and nothing else', () => {
  const monday = { date: '2026-12-14', number: 2004, answer: 'VISTA', hints: ['a'] };
  const tuesday = { date: '2026-12-15', number: 2005, answer: 'OTHER', hints: ['b'] };
  assert.equal(NH.puzzleId(monday), NH.puzzleId(JSON.parse(JSON.stringify(monday))));
  assert.notEqual(NH.puzzleId(monday), NH.puzzleId(tuesday));
  // Same date, different content: word.tips corrected or replaced the puzzle.
  assert.notEqual(NH.puzzleId(monday), NH.puzzleId({ ...monday, answer: 'OTHER' }));
});

await test('gameForPath maps NYT paths to games', () => {
  assert.equal(NH.gameForPath('/games/wordle/index.html'), 'wordle');
  assert.equal(NH.gameForPath('/crosswords/game/daily/2026/12/14'), 'crossword');
  assert.equal(NH.gameForPath('/crosswords/game/mini'), 'mini');
  assert.equal(NH.gameForPath('/puzzles/spelling-bee'), 'bee');
  assert.equal(NH.gameForPath('/athletic/connections-sports-edition'), 'sports');
  assert.equal(NH.gameForPath('/crosswords/archive'), null);
});

await test('normalize finds the data node wherever it sits', () => {
  const nodes = [{ navItems: [] }, {}, { date: '2026-12-14', clues: [
    { clue: 'Assistant', slug: 'assistant', direction: 'ACROSS', num: 1, word: 'aide' },
    { clue: 'Dole out', slug: 'dole-out', direction: 'DOWN', num: 2, word: 'ALLOT' },
  ] }];
  assert.deepEqual(NH.normalize('midi', nodes), { kind: 'crossword', puzzles: [{ date: '2026-12-14', clues: [
    { num: 1, dir: 'A', clue: 'Assistant', slug: 'assistant', word: 'AIDE' },
    { num: 2, dir: 'D', clue: 'Dole out', slug: 'dole-out', word: 'ALLOT' },
  ] }] });
  assert.throws(() => NH.normalize('midi', [{ unrelated: true }]), /changed its data format/);
});

await test('clue hints come back weakest first', () => {
  const hints = NH.normalizeClueHints([{ hints: [
    { type: 'anagram', hint: 'baba' }, { type: 'another clue', hint: 'Swedish band' }, { type: 'meaning', hint: 'x' },
  ] }]);
  assert.deepEqual(hints.map((h) => h.type), ['meaning', 'another clue', 'anagram']);
});

if (process.argv.includes('--live')) {
  const today = NH.localIsoDate();
  for (const id of Object.keys(NH.GAMES)) {
    await test('live: ' + id, async () => {
      const res = await fetch(NH.pageUrl(id) + '__data.json');
      assert.equal(res.status, 200);
      const data = NH.normalize(id, NH.parsePage(await res.json()));
      const first = data.puzzles[0];
      assert.match(first.date || '', /^\d{4}-\d{2}-\d{2}$/, 'the first puzzle has a date');
      const size = JSON.stringify(data).length;
      console.log('     ' + data.puzzles.map((p) => p.date).join(', ') + ' (' + size + ' bytes, today is ' + today + ')');
      const filled = {
        wordle: () => first.answer.length === 5 && first.hints.length > 0,
        connections: () => first.groups.length === 4 && first.groups.every((g) => g.words.length === 4 && g.name),
        strands: () => first.spangram && first.answers.length > 0 && first.clue,
        crossword: () => first.clues.length > 5 && first.clues.every((c) => c.word && c.clue && c.slug && c.num),
        bee: () => first.center.length === 1 && first.outer.length === 6 && first.answers.length > 5,
        letterboxed: () => first.sides.length === 4 && first.ourSolution.length > 0,
        pips: () => first.levels.easy && first.levels.easy.values.length > 0,
      }[data.kind];
      assert.ok(filled(), 'the puzzle has its fields');
    });
    await new Promise((r) => setTimeout(r, 500));
  }
}

console.log(failed ? failed + ' failed' : 'all passed');
process.exit(failed ? 1 : 0);
