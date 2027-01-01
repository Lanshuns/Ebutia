import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = process.argv[2] || 'chrome';
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'));
const releases = join(root, 'releases');
mkdirSync(releases, { recursive: true });

const outputs = {
  chrome: `chrome-v${version}.zip`,
  firefox: `firefox-v${version}.zip`,
  source: `source-v${version}.zip`,
};

const name = outputs[target];
if (!name) {
  console.error(`Unknown target "${target}". Use chrome, firefox or source.`);
  process.exit(1);
}

const output = join(releases, name);
rmSync(output, { force: true });

if (target === 'source') {
  execFileSync('git', ['archive', '--format=zip', '-o', output, 'HEAD'], { cwd: root, stdio: 'inherit' });
} else {
  const dist = join(root, target === 'firefox' ? 'dist_firefox' : 'dist_chrome');
  if (!existsSync(join(dist, 'manifest.json'))) {
    console.error(`${dist} has no build. Run the ${target} build first.`);
    process.exit(1);
  }
  execFileSync('zip', ['-q', '-r', '-X', output, '.', '-x', '*.map', '-x', '.DS_Store'], { cwd: dist, stdio: 'inherit' });
}

console.log(`Packaged releases/${name} (${(statSync(output).size / 1024).toFixed(1)} KB)`);
