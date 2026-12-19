import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildPages } from './build-pages.mjs';

test('Pages includes pending fragments without consuming them', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'panorama-pages-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'changelog.d'));
  await mkdir(path.join(root, 'site'));
  await writeFile(
    path.join(root, 'CHANGELOG.md'),
    '# Changelog\n\n## [Unreleased]\n\n## [1.0]\n',
  );
  await writeFile(
    path.join(root, 'changelog.d', '2-new.md'),
    '- New change.\n',
  );
  await writeFile(
    path.join(root, 'changelog.d', '1-old.md'),
    '- Old change.\n',
  );
  await buildPages(root);
  const page = await readFile(path.join(root, 'site', 'CHANGELOG.md'), 'utf8');
  assert.match(page, /## \[Unreleased\]\n\n- New change\.\n\n- Old change\./);
  assert.equal(
    await readFile(path.join(root, 'changelog.d', '2-new.md'), 'utf8'),
    '- New change.\n',
  );
});
