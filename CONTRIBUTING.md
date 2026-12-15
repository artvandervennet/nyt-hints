# Contributing to NYT Games Hints

NYT Games Hints is a small extension that one person maintains. Bug reports, ideas and pull requests are welcome. For anything bigger than a fix, open an issue first, so we can agree on the shape before you put work into it.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md). A security problem goes through [SECURITY.md](SECURITY.md), not through a public issue.

## Set up

You need Node 22 or later, [pnpm](https://pnpm.io), and Firefox or Zen.

```sh
pnpm install
pnpm test
pnpm build
```

To try your copy, open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on…" and pick `dist/firefox-mv2/manifest.json`. After a change, run `pnpm build` again, click "Reload" there and reload the NYT page.

`pnpm dev` does this for you: it starts a Firefox of its own with the extension loaded, and reloads the extension when you save.

## Before you open a pull request

```sh
pnpm typecheck   # the types of the TypeScript and Vue files
pnpm test        # how word.tips' data and the NYT page are read, without the network
pnpm test:live   # every game's page on word.tips as it is today
```

CI runs the first two on every pull request and packs the `.xpi`, which you find under the run's artifacts. Mozilla has not signed that file: the README's install section says where it installs. It does not run `pnpm test:live`, so a pull request doesn't fail because word.tips is slow. Run it yourself when you touch `utils/normalize.ts` or `utils/devalue.ts`.

Then open the games your change touches and use the panel while you play. Click with a real pointer and type with a real keyboard: a scripted click does not show that the panel took the focus from the game. Look at it in light and in dark mode.

The crosswords need an NYT account, and some of them a subscription. Say in the pull request what you could not open.

## The rules a change must keep

- **Nothing of an answer shows before a click.** A hint, a letter, a word and a domino each take a click of their own. A count, a colour or a length that gives the answer away sooner is a bug.
- **What was revealed belongs to one puzzle.** When the puzzle changes, the panel forgets every click, so yesterday's never uncover today's.
- **The panel never shows a later puzzle than the page.** word.tips publishes some puzzles a day early. When the days differ, the panel shows the earlier one and says so.
- **The panel stays out of the game's way.** A click in the panel on the page doesn't take the keyboard from the game or change what is selected on the board. In its own window a click gives that window the keyboard, as in any window, and nothing moves the focus back by itself.
- **Only word.tips.** The extension fetches nothing else and sends nothing about the person or the game anywhere. A new permission in `wxt.config.ts` needs a reason in the pull request.
- **Text, never markup.** Everything from word.tips goes on the page as plain text: no `v-html` and no `innerHTML`.

## How the code is laid out

The extension is written in TypeScript and Vue, and built with [WXT](https://wxt.dev). WXT writes `manifest.json` from `wxt.config.ts` and from the files in `entrypoints/`.

- `utils/games.ts` knows the games: which NYT path is which game, and which word.tips page has its hints. A new game starts here.
- `utils/devalue.ts` and `utils/normalize.ts` turn a word.tips page into the few fields the panel needs. `utils/types.ts` has the shape of those fields for each kind of game.
- `utils/page.ts` reads the NYT page: which puzzle it shows, and which crossword clue is selected.
- `entrypoints/background.ts` fetches and caches. A content script on nytimes.com can't fetch word.tips itself.
- `entrypoints/content/` puts the panel on the page: `index.ts` makes the shadow root, `App.vue` works out the game and asks for its hints, and `style.css` is the panel's CSS. The panel lives in a shadow root, so the NYT page's styles and the panel's don't touch.
- `components/HintsPanel.vue` is the panel. `components/games/` has one component per kind of game, built from the small ones next to it (`SecretRow`, `AnswerTiles`, `WordChip` and so on).
- `composables/puzzleMemory.ts` remembers what was revealed. Every component asks it, so the rule that a click belongs to one puzzle is kept in one place.
- `composables/popOut.ts` moves the panel into a window of its own with Document Picture-in-Picture. `App.vue` teleports `HintsPanel` into that window and back, so the same component and the same reveals serve both places.

The conventions, in short:

- **Typed at the edge.** `normalize` takes word.tips' data as `unknown` and gives back a typed puzzle. A field of the wrong type becomes empty; the panel never sees data it has no type for.
- **Nothing shown without the memory.** A component shows an answer only when `usePuzzleMemory().isShown(key)` says so. Don't keep "revealed" in a component's own state: it would outlive the puzzle.
- **Styles** use the tokens at the top of `entrypoints/content/style.css`, each defined once with `light-dark()`, and not raw colours further down.
- **Code style.** No semicolons, single quotes, two spaces. A comment says why something is the way it is, in a full sentence; it doesn't repeat the code.

## Tests

`test/` holds the tests, run with [Vitest](https://vitest.dev) on small samples in the shape word.tips serves. `test/page.test.ts` runs against markup with the structure and class names of NYT's crossword page. A change to how a game's data or the NYT page is read comes with a test, and a bug fix with the test that would have caught it.

The tests don't open a browser. How the panel behaves next to a game is checked by hand, as described above.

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

While `main` has changesets, a pull request named "chore: version packages" stays open. Merging it sets the version in `package.json`, tags the commit, and puts `nyt-games-hints.xpi` on a new release page. The build copies that version into the extension's manifest. Never change the version by hand.

The release workflow then has addons.mozilla.org sign that file as an unlisted add-on, so the regular release of Firefox installs it. It uploads `dist/nyt-games-hints-sources.zip` with it, because AMO asks for the source of bundled code, and replaces the file on the release page with the signed one. The unsigned file goes up first, so a release always has an `.xpi`.

Signing needs two secrets under Settings → Secrets and variables → Actions: `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`, the "JWT issuer" and "JWT secret" from [addons.mozilla.org's API keys page](https://addons.mozilla.org/developers/addon/api/key/). Without them the workflow logs a warning and the release keeps the unsigned file.

AMO signs a version number once. When signing fails or the secrets were missing, running the job again does not help: Changesets has already published that version and skips the release steps. Sign that version by hand from a checkout of its tag instead:

```sh
pnpm install --frozen-lockfile
pnpm build
WEB_EXT_API_KEY=… WEB_EXT_API_SECRET=… pnpm exec web-ext sign --channel unlisted \
  --source-dir dist/firefox-mv2 --artifacts-dir signed \
  --upload-source-code dist/nyt-games-hints-sources.zip
cp signed/*.xpi nyt-games-hints.xpi
gh release upload vX.Y.Z nyt-games-hints.xpi --clobber
```

If AMO already has the version, because the job timed out while waiting for approval, download the signed file from the version's page in the [developer hub](https://addons.mozilla.org/developers/addons) and upload that.

## License

NYT Games Hints is [MIT licensed](LICENSE). What you contribute is under the same license.
