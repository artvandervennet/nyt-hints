# NYT Games Hints

[![CI](https://github.com/artvandervennet/nyt-hints/actions/workflows/ci.yml/badge.svg)](https://github.com/artvandervennet/nyt-hints/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/artvandervennet/nyt-hints?color=722329)](https://github.com/artvandervennet/nyt-hints/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-722329.svg)](LICENSE)

I like the NYT games, but i suck at them. That's why i made a Firefox extension that puts [word.tips](https://word.tips) hints and answers in a panel on New York Times game pages, so I don't have to switch tabs each time I dont know something. Ofcourse, no answers or hints are shown until you click it.

This project is not affiliated with The New York Times or with word.tips. The hints and answers are word.tips' work; the extension only shows them where you play.

## Games

| NYT page                                 | What the panel shows                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| Wordle                                   | Three hints, then the answer letter by letter                                     |
| Connections, Connections: Sports Edition | Per group: a hint, the category, and the four words one at a time                 |
| Strands                                  | A hint, the spangram and the theme words, letter by letter                        |
| The Mini, The Midi, The Crossword        | Every clue with its answer letter by letter, plus word.tips' extra hints per clue |
| Spelling Bee                             | Every word by length: first two letters, then the word                            |
| Letter Boxed                             | NYT's solution letter by letter, and other solutions                              |
| Pips                                     | The solved board for easy, medium and hard, one domino at a time                  |

Tiles and Sudoku are not covered, and neither are archive puzzles older than the ones word.tips keeps.

## Install

Download [nyt-games-hints.xpi](https://github.com/artvandervennet/nyt-hints/releases/latest/download/nyt-games-hints.xpi) from the [latest release](https://github.com/artvandervennet/nyt-hints/releases/latest).

Mozilla signs the file, so it installs in the regular release of Firefox, and in Zen and the other Firefox builds. The extension is not listed on addons.mozilla.org: you get it from the release page only.

1. Open `about:addons`, click the gear, choose "Install Add-on From File…" and pick `nyt-games-hints.xpi`.
2. Firefox asks whether to add NYT Games Hints. Click "Add".

To update, install the file of a newer release the same way. The extension does not update by itself.

A build that Mozilla has not signed, such as the `.xpi` CI makes for a pull request, installs for good only in Firefox Nightly, Developer Edition, ESR or Zen, after you set `xpinstall.signatures.required` to `false` in `about:config`. Any Firefox loads it until you close the browser: open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on…" and pick the file.

## Use

Open an NYT game. A "Hints" button sits in the bottom right corner. The panel it opens stays open from game to game until you close it, and you can drag it by its title bar.

The title bar shows which puzzle the hints belong to. NYT changes Wordle, Connections and Strands at midnight where you are, and word.tips can be later with the new puzzle. When word.tips has a different day's puzzle than the page, the panel says so in a yellow bar.

What you revealed is forgotten when the puzzle changes, so yesterday's clicks never uncover today's answer.

On the crosswords the panel follows the clue you have selected.

To take the panel out of the browser window, drag it past the edge of the window and let go, or click ↗ in its title bar. It moves into a small window of its own that stays on top of the game and that you can drag anywhere on the screen, which helps in a small browser window such as Little Zen. ↙ puts it back on the page. A click in that window gives it the keyboard, as with any window, so click the game again to type there. This needs Firefox 151 or later, or a Zen built on it; in an older one the button isn't there.

## Privacy

The extension talks to word.tips only, to fetch the hints. It sends nothing about you or your games anywhere, and it reads the NYT page only to see which game and puzzle you are on and which clue is selected. The panel's place and whether it is open are kept in the browser's own storage.

## How it works

word.tips serves each daily page's data as JSON at `<page>/__data.json`. The background script fetches that, keeps the current puzzle, and stores it for a few hours. The content script draws the panel in a shadow root on the NYT page.

The extension is written in TypeScript and Vue, and built with [WXT](https://wxt.dev).

| Where                                    | Job                                                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `wxt.config.ts`                          | The extension's name, and what it may reach. WXT writes `manifest.json` from this and from the entrypoints |
| `entrypoints/background.ts`              | Fetches and caches                                                                                         |
| `entrypoints/content/`                   | Puts the panel on NYT pages, and holds its CSS                                                             |
| `components/`                            | The panel, with one component per kind of game in `components/games/`                                      |
| `composables/puzzleMemory.ts`            | Remembers what you revealed, for one puzzle                                                                |
| `composables/popOut.ts`                  | Moves the panel into a window of its own                                                                   |
| `utils/games.ts`                         | Which NYT path is which game, and where word.tips keeps its hints                                          |
| `utils/devalue.ts`, `utils/normalize.ts` | Decode a word.tips page and reduce it to the fields the panel needs                                        |
| `utils/page.ts`                          | Reads the NYT page: which puzzle it shows and which clue is selected                                       |

## Work on it

You need Node 22 or later and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm test
pnpm build
```

To try your copy, open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on…" and pick `dist/firefox-mv2/manifest.json`. After a change, run `pnpm build` again, click "Reload" there and reload the NYT page.

| Command          | What it does                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`       | Starts a Firefox of its own with the extension loaded, and reloads the extension when you save                                                                    |
| `pnpm typecheck` | Checks the types of the TypeScript and Vue files                                                                                                                  |
| `pnpm test`      | Tests how word.tips' data and the NYT page are read, on small samples and without the network                                                                     |
| `pnpm test:live` | Fetches every game's page from word.tips and checks that the data still has the expected shape                                                                    |
| `pnpm build`     | Builds the extension into `dist/firefox-mv2`, packs it as `dist/nyt-games-hints.xpi`, and zips the source it was built from as `dist/nyt-games-hints-sources.zip` |
| `pnpm changeset` | Writes down a change for the changelog and the next version                                                                                                       |

If word.tips changes its format, the panel says it couldn't load, and `pnpm test:live` shows which game broke.

### Build the release file from source

The code in the `.xpi` is bundled and minified, so each release sends `dist/nyt-games-hints-sources.zip` to addons.mozilla.org with it. To get the same files from that zip or from a clone, use Node 24, as the release does on Ubuntu:

```sh
corepack enable                 # installs the pnpm version named in package.json
pnpm install --frozen-lockfile
pnpm build
```

`dist/firefox-mv2` then holds the files that are in the `.xpi`.

## Contributing

Bug reports and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) says how to set up, what to run before you open a pull request, and which rules a change must keep. Everyone taking part is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).

## Security

Please report a security problem in private, not in a public issue. [SECURITY.md](SECURITY.md) says how.

## License

[MIT](LICENSE) © Art Van der Vennet
