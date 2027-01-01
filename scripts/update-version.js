import { readFileSync, writeFileSync } from 'fs';

const read = path => JSON.parse(readFileSync(path, 'utf-8'));
const { version } = read('package.json');

for (const path of ['manifest.chrome.json', 'manifest.firefox.json']) {
  writeFileSync(path, `${JSON.stringify({ ...read(path), version }, null, 2)}\n`);
}
