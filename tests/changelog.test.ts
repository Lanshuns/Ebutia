import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseChangelog } from '../src/lib/changelog.ts';

test('reads releases, their groups and each change', () => {
  const releases = parseChangelog('# Changelog\n\n## 1.1.0\n\n### Added\n- **One** - first thing\n- **Two** - second - with a dash\n\n### Fixed\n- **Three** - third\n\n## 1.0.0\n\n### Added\n- **Start** - it begins\n');
  assert.deepEqual(releases.map(release => release.version), ['1.1.0', '1.0.0']);
  assert.deepEqual(releases[0].groups.map(group => group.name), ['Added', 'Fixed']);
  assert.deepEqual(releases[0].groups[0].changes[1], { title: 'Two', text: 'second - with a dash' });
});

test('every line of the real changelog is shown', () => {
  const text = readFileSync('CHANGELOG.md', 'utf-8');
  const shown = parseChangelog(text).flatMap(release => release.groups).flatMap(group => group.changes).length;
  assert.equal(shown, text.split('\n').filter(line => line.startsWith('- ')).length);
});
