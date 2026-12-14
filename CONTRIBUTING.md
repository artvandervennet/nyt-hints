# Contributing to NYT Games Hints

NYT Games Hints is a small extension that one person maintains. Bug reports, ideas and pull requests are welcome. For anything bigger than a fix, open an issue first, so we can agree on the shape before you put work into it.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md). A security problem goes through [SECURITY.md](SECURITY.md), not through a public issue.

## Set up

You need Node 22 or later, [pnpm](https://pnpm.io), the `zip` command, and Firefox or Zen.

```sh
pnpm install
pnpm test
```

To try your copy, open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on…" and pick `manifest.json` in this folder. After a change, click "Reload" there and reload the NYT page. The extension has no build step: the browser runs the files as they are.

## Before you open a pull request

```sh
pnpm check       # every script of the extension parses
pnpm test        # how word.tips' data is read, without the network
pnpm test:live   # the same against word.tips as it is today
```

CI runs the first two on every pull request and packs the `.xpi`, which you find under the run's artifacts. It does not run `pnpm test:live`, so a pull request doesn't fail because word.tips is slow. Run it yourself when you touch `lib/`.

Then open the games your change touches and use the panel while you play. Click with a real pointer and type with a real keyboard: a scripted click does not show that the panel took the focus from the game. Look at it in light and in dark mode.

The crosswords need an NYT account, and some of them a subscription. Say in the pull request what you could not open.

## The rules a change must keep

- **Nothing of an answer shows before a click.** A hint, a letter, a word and a domino each take a click of their own. A count, a colour or a length that gives the answer away sooner is a bug.
- **What was revealed belongs to one puzzle.** When the puzzle changes, the panel forgets every click, so yesterday's never uncover today's.
- **The panel never shows a later puzzle than the page.** word.tips publishes some puzzles a day early. When the days differ, the panel shows the earlier one and says so.
- **The panel stays out of the game's way.** A click in the panel doesn't take the keyboard from the game or change what is selected on the board.
- **Only word.tips.** The extension fetches nothing else and sends nothing about the person or the game anywhere. A new permission in `manifest.json` needs a reason in the pull request.
- **Text, never markup.** Everything from word.tips goes on the page as plain text.

## How the code is laid out

- `lib/games.js` knows the games: which NYT path is which game, and which word.tips page has its hints. A new game starts here.
- `lib/devalue.js` and `lib/normalize.js` turn a word.tips page into the few fields the panel needs. They use nothing of the browser, so the tests run them in Node.
- `background.js` fetches and caches. A content script on nytimes.com can't fetch word.tips itself.
- `content/content.js` is the panel, with one drawing function per kind of game, and `content/style.js` its CSS. The panel lives in a shadow root, so the NYT page's styles and the panel's don't touch.

The conventions, in short:

- **Plain scripts.** No bundler, no framework and no dependency in the extension itself. The files share one object, `NYTHints`.
- **Styles** use the tokens at the top of `content/style.js`, each defined once with `light-dark()`, and not raw colours further down.
- **Code style.** Semicolons, single quotes, two spaces. A comment says why something is the way it is, in a full sentence; it doesn't repeat the code.

## Tests

`test/run.mjs` holds the tests, on small samples in the shape word.tips serves. A change to how a game's data is read comes with a test, and a bug fix with the test that would have caught it.

## Commits and pull requests

A commit subject and a pull request title start with `feat: `, `fix: ` or `chore: `, and go on with one sentence in the imperative that says what changes for the person using the panel, not which file changed:

```text
feat: show the Spelling Bee words by first letter
fix: keep the panel on screen when the window gets smaller
chore: read Pips from the new word.tips field
```

`feat` adds something people can do or see, `fix` repairs something, and `chore` is everything else (docs, CI, tests, dependencies, tidying up). There is no other type and no scope. A pull request is squashed into one commit named after its title, so CI checks both the title and the commits.

Keep a pull request to one change. Say what it does, why, and how you checked it. A change to what people see gets a screenshot.

A feature or a bug fix also gets a changeset: run `pnpm changeset`, choose patch for a fix or minor for something new, and write one sentence for the changelog. Commit the file it makes in `.changeset/` with the change. A task (docs, CI, tests, tidying up) needs none. CI asks for the changeset when the title or the branch of the pull request starts with "feat" or "fix".

## Releases

While `main` has changesets, a pull request named "chore: version packages" stays open. Merging it sets the version in `package.json` and `manifest.json`, tags the commit, and puts `nyt-games-hints.xpi` on a new release page. Never change the version by hand.

## License

NYT Games Hints is [MIT licensed](LICENSE). What you contribute is under the same license.
