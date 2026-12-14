// What goes in the .xpi: the manifest and every file it names. Nothing else in the repository is part of the extension.

import { readFileSync } from 'node:fs';

export const root = new URL('../', import.meta.url);

export function readJson(name) {
  return JSON.parse(readFileSync(new URL(name, root), 'utf8'));
}

export function extensionFiles() {
  const manifest = readJson('manifest.json');
  const files = new Set(['manifest.json']);
  for (const file of manifest.background.scripts) files.add(file);
  for (const entry of manifest.content_scripts) for (const file of entry.js) files.add(file);
  for (const file of Object.values(manifest.icons)) files.add(file);
  return [...files];
}
