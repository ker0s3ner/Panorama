import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkBuildSecrets } from './check-build-secrets.mjs';

test('scans both builds and detects private canaries in binary assets', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'panorama-secret-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'panel'));
  await writeFile(path.join(root, 'index.html'), 'web');
  await writeFile(path.join(root, 'panel', 'index.html'), 'panel');
  const canary = 'PANORAMA_TEST_PRIVATE_CANARY';
  assert.deepEqual(await checkBuildSecrets(root, canary), {
    files: 2,
    matches: [],
  });
  await writeFile(
    path.join(root, 'panel', 'asset.bin'),
    Buffer.concat([Buffer.from([0, 255]), Buffer.from(canary)]),
  );
  assert.deepEqual((await checkBuildSecrets(root, canary)).matches, [
    'panel/asset.bin',
  ]);
  await assert.rejects(() => checkBuildSecrets(root, ''), /canary/);
});
