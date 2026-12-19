import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { repositoryLinkError } from './pages-repository-links.mjs';

test('repository links resolve against the deployed checkout', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'panorama-repo-links-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, '.github/workflows'), { recursive: true });
  await mkdir(path.join(root, 'docs'));
  await writeFile(path.join(root, 'README.md'), '# Project\n## Quick start\n## Quick start\n\x60\x60\x60\n## Hidden\n\x60\x60\x60\n');
  await writeFile(path.join(root, 'docs/Guide name.md'), 'Guide');
  await writeFile(path.join(root, '.github/workflows/desktop.yml'), 'name: desktop');
  const check = (suffix) => repositoryLinkError(
    new URL('https://github.com/ker0s3ner/Panorama' + suffix), root,
  );
  assert.equal(check('/blob/main/docs/Guide%20name.md'), null);
  assert.equal(check('/actions/workflows/desktop.yml'), null);
  assert.equal(check('#quick-start'), null);
  assert.equal(check('#quick-start-1'), null);
  assert.equal(check('#hidden'), 'missing README heading');
  assert.equal(check('/blob/main/docs/missing.md'), 'missing repository file');
  assert.equal(check('/actions/workflows/missing.yml'), 'missing repository file');
  assert.equal(repositoryLinkError(new URL('https://example.org/'), root), null);
});
