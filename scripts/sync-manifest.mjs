// `changeset version` sets the next version in package.json. Firefox reads it from manifest.json, so this copies it there.

import { readFileSync, writeFileSync } from 'node:fs';
import { readJson, root } from './files.mjs';

const { version } = readJson('package.json');
const file = new URL('manifest.json', root);
const before = readFileSync(file, 'utf8');
// Only the line is replaced, so the rest of the file keeps its layout.
const after = before.replace(/^(  "version": ")[^"]*(",?)$/m, `$1${version}$2`);
if (!after.includes(`"version": "${version}"`)) throw new Error('manifest.json has no top-level "version" line to set');
if (after !== before) writeFileSync(file, after);
console.log(`manifest.json: ${version}`);
