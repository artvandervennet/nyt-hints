# NYT Games Hints

A Firefox extension that puts word.tips hints and answers in a panel on New York Times game pages, so you don't have to switch tabs.

## Games

| NYT page | What the panel shows |
| --- | --- |
| Wordle | Three hints, then the answer letter by letter |
| Connections, Connections: Sports Edition | Per group: a hint, the category, and the four words one at a time |
| Strands | A hint, the spangram and the theme words, letter by letter |
| The Mini, The Midi, The Crossword | Every clue with its answer letter by letter, plus word.tips' extra hints per clue |
| Spelling Bee | Every word by length: first two letters, then the word |
| Letter Boxed | NYT's solution letter by letter, and other solutions |
| Pips | The solved board for easy, medium and hard, one domino at a time |

Nothing is shown until you click it.

## Install

Temporary, gone when the browser restarts:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click "Load Temporary Add-on…" and pick `manifest.json` in this folder.

Permanent, in Zen or Firefox Nightly (both accept unsigned extensions once the setting below is off; release Firefox does not):

1. Open `about:config` and set `xpinstall.signatures.required` to `false`.
2. Open `about:addons`, click the gear, choose "Install Add-on From File…" and pick `nyt-games-hints.xpi`.

To rebuild the `.xpi` after a change, run this from this folder:

```bash
zip -r -FS ../nyt-games-hints.xpi manifest.json background.js lib content icons
```

## Use

Open an NYT game. A "Hints" button sits in the bottom right corner. The panel it opens stays open from game to game until you close it, and you can drag it by its title bar.

The title bar shows which puzzle the hints belong to. If word.tips has a different day's puzzle than the page, the panel says so in a yellow bar.

On the crosswords the panel tries to follow the clue you have selected.

## How it works

word.tips serves each daily page's data as JSON at `<page>/__data.json`. The background script fetches that, keeps the current puzzle, and stores it for a few hours. The content script draws the panel in a shadow root on the NYT page.

The extension talks to word.tips only. It sends nothing about you or your games anywhere.

| File | Job |
| --- | --- |
| `lib/games.js` | Which NYT path is which game, and where word.tips keeps its hints |
| `lib/devalue.js` | Decodes word.tips' JSON format |
| `lib/normalize.js` | Reduces a word.tips page to the fields the panel needs |
| `background.js` | Fetches and caches |
| `content/content.js` | The panel |
| `content/style.js` | The panel's CSS |

## Test

```bash
node test/run.mjs --live
```

Without `--live` it runs offline. With it, it also fetches every game's page from word.tips and checks that the data still has the expected shape. If word.tips changes its format, this is where it shows first.
