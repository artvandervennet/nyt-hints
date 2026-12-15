# nyt-hints

## 1.2.1

### Patch Changes

- 34df0a2: A click in the panel's own window no longer pulls the focus away from that window. To type in the game again, click the game.

## 1.2.0

### Minor Changes

- 38a0b49: Dragging the panel past the edge of the browser window and letting go opens it in a window of its own, the same as ↗. A dashed outline shows when letting go will do that.

## 1.1.0

### Minor Changes

- c85c2b3: The panel can move into a small window of its own: click ↗ in its title bar. That window stays on top of the game and can be dragged anywhere on the screen, also outside a small browser window such as Little Zen. ↙ puts the panel back on the page. Needs Firefox 151 or later.

## 1.0.0

### Major Changes

- 05149a9: The first release. A "Hints" button on New York Times game pages opens a panel with that day's hints and answers from word.tips, for Wordle, Connections, Connections: Sports Edition, Strands, the Mini, the Midi, the Crossword, Spelling Bee, Letter Boxed and Pips. Nothing of an answer shows until you click it: a hint, one letter, one word or one domino at a time. On the crosswords the panel follows the clue you have selected.

### Patch Changes

- d97f3e2: The `.xpi` on the release page is signed by Mozilla, so it installs in the regular release of Firefox without changing `xpinstall.signatures.required`.
