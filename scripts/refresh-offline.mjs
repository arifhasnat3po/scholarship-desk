import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const workerURL = new URL('../sw.js', import.meta.url);
export async function offlineFingerprint() {
  const source = await readFile(workerURL, 'utf8');
  const files = JSON.parse(source.match(/const APP_FILES = (\[[\s\S]*?\]);/)[1]);
  const hash = createHash('sha256');
  for (const file of files) {
    const bytes = await readFile(new URL(file, workerURL));
    // Text files can be checked out with CRLF on Windows; GitHub serves LF.
    const contents = /\.(html|mjs|css|json|webmanifest|svg)$/.test(file) ? bytes.toString('utf8').replace(/\r\n/g, '\n') : bytes;
    hash.update(file).update('\0').update(contents).update('\0');
  }
  return { source, fingerprint: hash.digest('hex').slice(0, 20) };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { source, fingerprint } = await offlineFingerprint();
  await writeFile(workerURL, source.replace(/const RELEASE = '[^']+';/, `const RELEASE = '${fingerprint}';`));
  console.log(`Offline release prepared: ${fingerprint}`);
}
