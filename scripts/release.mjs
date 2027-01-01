import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { readNotes } from './release-notes.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = process.argv[2];
const tag = `v${version}`;

const run = command => execSync(command, { cwd: root, stdio: 'inherit' });
const read = command => execSync(command, { cwd: root, encoding: 'utf-8' }).trim();
const json = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf-8'));

function fail(message) {
  console.error(`Cannot release: ${message}`);
  process.exit(1);
}

if (!version) fail('pass the version, for example "npm run release 3.0.1"');

for (const file of ['package.json', 'manifest.chrome.json', 'manifest.firefox.json']) {
  if (json(file).version !== version) fail(`${file} is at ${json(file).version}, not ${version}`);
}
if (!readNotes(version)) fail(`CHANGELOG.md has no "## ${version}" section`);
if (read('git branch --show-current') !== 'main') fail('you are not on main');
if (read('git status --porcelain')) fail('there are uncommitted changes');
if (read(`git tag --list ${tag}`)) fail(`tag ${tag} already exists`);

run('npm test');
run('npm run build:all');
if (read('git status --porcelain')) fail('the build changed tracked files, commit them first');

run(`git tag ${tag}`);
run(`git push origin main ${tag}`);

console.log(`\n${tag} pushed. GitHub Actions is publishing it:`);
console.log('https://github.com/Lanshuns/Ebutia/actions/workflows/release.yml');
