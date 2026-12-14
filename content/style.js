// Styles for the panel. They live inside its shadow root, so the page's CSS
// cannot restyle the panel and these rules cannot touch the page.
(function (root) {
  'use strict';

  root.NYTHints = root.NYTHints || {};
  root.NYTHints.CSS = `
:host {
  all: initial;
  color-scheme: light dark;
  --bg: light-dark(#ffffff, #1c1c1e);
  --bg-soft: light-dark(#f4f4f2, #2a2a2d);
  --fg: light-dark(#121212, #f2f2f2);
  --muted: light-dark(#5f5f5f, #a9a9ad);
  --line: light-dark(#d3d6da, #3d3d42);
  --warn-bg: light-dark(#fff3c4, #4a3c06);
  --warn-fg: light-dark(#4d3b00, #ffe9a3);
  --focus: light-dark(#1a5fd0, #8ab4ff);
  font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  color: var(--fg);
}
:host([hidden]) { display: none; }

* { box-sizing: border-box; }
button { font: inherit; color: inherit; }
button:focus-visible, a:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; }
[hidden] { display: none !important; }

.launcher {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2147483000;
  padding: 8px 14px;
  border: 1px solid var(--fg);
  border-radius: 999px;
  background: var(--bg);
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.18);
}
.launcher:hover { background: var(--bg-soft); }

.panel {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2147483000;
  display: flex;
  flex-direction: column;
  width: 348px;
  max-width: calc(100vw - 16px);
  max-height: min(640px, calc(100vh - 32px));
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--bg);
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.22);
  overflow: hidden;
}

.head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 8px 8px 12px;
  border-bottom: 1px solid var(--line);
  cursor: move;
  user-select: none;
  touch-action: none;
}
.head-text { flex: 1; min-width: 0; }
.title { font-weight: 700; font-size: 14px; }
.sub { color: var(--muted); font-size: 12px; }
.icon-btn {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.icon-btn:hover { background: var(--bg-soft); }

.warn {
  margin: 0;
  padding: 8px 12px;
  background: var(--warn-bg);
  color: var(--warn-fg);
  border-bottom: 1px solid var(--line);
}

.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 10px 12px 12px;
}
.body > :first-child { margin-top: 0; }

.foot {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 12px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 12px;
}
.foot a { color: inherit; }

h3 {
  margin: 14px 0 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}
p { margin: 6px 0; }
.muted { color: var(--muted); }

.btn {
  padding: 2px 10px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--bg);
  cursor: pointer;
  white-space: nowrap;
}
.btn:hover:not(:disabled) { background: var(--bg-soft); border-color: var(--fg); }
.btn:disabled { color: var(--muted); cursor: default; }

.row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 4px 0;
}
.row-label { flex: 0 0 76px; color: var(--muted); }
.row-value { flex: 1; min-width: 0; overflow-wrap: anywhere; }

.answer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  padding: 4px 0;
}
.tiles { display: inline-flex; flex-wrap: wrap; gap: 2px; }
.tile {
  width: 20px;
  height: 24px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 3px;
  background: var(--bg-soft);
  font-weight: 700;
  text-align: center;
  cursor: pointer;
}
.tile:hover:not(:disabled) { border-color: var(--fg); }
.tile.shown { background: var(--bg); border-color: var(--fg); cursor: default; }
.tile-gap { width: 8px; }

.chips { display: flex; flex-wrap: wrap; gap: 4px; }
.chip {
  padding: 2px 7px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--bg-soft);
  font-family: ui-monospace, Menlo, Consolas, monospace;
  font-size: 12px;
  letter-spacing: 0.08em;
  cursor: pointer;
}
.chip:hover:not(:disabled) { border-color: var(--fg); }
.chip.shown { background: var(--bg); border-color: var(--fg); cursor: default; }
.chip.pangram.shown { font-weight: 700; }
.chip.word { font: inherit; letter-spacing: 0; }
.chip.word:not(.shown) { color: var(--muted); }

.tabs { display: flex; gap: 4px; margin-bottom: 8px; }
.tab {
  flex: 1;
  padding: 4px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg);
  cursor: pointer;
}
.tab[aria-pressed="true"] { background: var(--fg); color: var(--bg); border-color: var(--fg); }

.group {
  margin: 0 0 8px;
  padding: 4px 10px 6px;
  border-left: 6px solid var(--swatch, var(--line));
  border-radius: 4px;
  background: var(--bg-soft);
}
.group-name { font-weight: 700; }

.clue {
  padding: 8px 6px;
  border-bottom: 1px solid var(--line);
  border-radius: 4px;
}
.clue:last-child { border-bottom: 0; }
.clue.current { background: var(--bg-soft); box-shadow: inset 3px 0 0 var(--fg); }
.clue-text { margin: 0 0 4px; }
.clue-num { font-weight: 700; margin-right: 6px; }
.clue-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
.clue-hints { margin-top: 2px; }

.letters { font-weight: 700; letter-spacing: 0.12em; }
.list { margin: 4px 0; padding-left: 18px; }

.pips {
  display: grid;
  gap: 0;
  margin: 6px 0;
  width: max-content;
  max-width: 100%;
}
.pip {
  position: relative;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 2px solid var(--fg);
  background: var(--tint, var(--bg-soft));
  font-weight: 700;
  font-size: 15px;
  cursor: pointer;
}
.pip.join-R { border-right-color: transparent; }
.pip.join-L { border-left-color: transparent; }
.pip.join-D { border-bottom-color: transparent; }
.pip.join-U { border-top-color: transparent; }
.pip:disabled { cursor: default; color: var(--fg); }
.pip-label {
  position: absolute;
  top: 0;
  right: 2px;
  font-size: 9px;
  font-weight: 600;
  color: inherit;
  opacity: 0.7;
}
`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
