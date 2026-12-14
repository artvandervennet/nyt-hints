// Checks that every script of the extension parses, without running it. The browser gives no error a test can see when one doesn't.

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extensionFiles, root } from './files.mjs';

for (const file of extensionFiles().filter((name) => name.endsWith('.js'))) {
  execFileSync(process.execPath, ['--check', fileURLToPath(new URL(file, root))], { stdio: 'inherit' });
  console.log('ok   ' + file);
}
