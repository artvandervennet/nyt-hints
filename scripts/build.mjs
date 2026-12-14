// Packs the extension into dist/nyt-games-hints.xpi. An .xpi is a zip with manifest.json at its top.
// The name has no version in it, so the link to the latest release's file stays the same.

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extensionFiles, readJson, root } from './files.mjs';

const out = fileURLToPath(new URL('dist/nyt-games-hints.xpi', root));
mkdirSync(fileURLToPath(new URL('dist/', root)), { recursive: true });
rmSync(out, { force: true });

// -X leaves out the extra file attributes, which differ from one machine to the next.
execFileSync('zip', ['-X', '-q', out, ...extensionFiles()], { cwd: fileURLToPath(root), stdio: 'inherit' });
console.log(`dist/nyt-games-hints.xpi: version ${readJson('manifest.json').version}`);
