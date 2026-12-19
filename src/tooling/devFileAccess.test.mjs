import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';
import { createBrowserViteConfig, escapeFsDenyPath } from '../../build/vite.js';

test('development denies private runtime files without blocking dependency dist files', async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), 'panorama-fs-'));
  let server;
  t.after(async () => {
    await server?.close();
    await rm(root, { recursive: true, force: true });
  });
  for (const dir of ['.gev-logs', '.gev-cache', 'dependency/dist']) {
    await mkdir(path.join(root, dir), { recursive: true });
    await writeFile(path.join(root, dir, 'sample.txt'), 'fixture');
  }
  await writeFile(path.join(root, '.env'), 'fixture');
  const config = createBrowserViteConfig();
  const baseline = await createServer({
    configFile: false,
    root,
    publicDir: false,
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, hmr: false, fs: { deny: [] } },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await baseline.listen();
  try {
    const base = `http://127.0.0.1:${baseline.httpServer.address().port}`;
    for (const target of [
      '/.env',
      '/.gev-logs/sample.txt',
      '/.gev-cache/sample.txt',
    ]) {
      assert.equal(
        (await fetch(base + target, { headers: { connection: 'close' } }))
          .status,
        200,
        'baseline ' + target,
      );
    }
  } finally {
    await baseline.close();
  }
  server = await createServer({
    configFile: false,
    root,
    publicDir: false,
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, hmr: false, fs: config.server.fs },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  for (const target of [
    '/.env',
    '/.gev-logs/sample.txt',
    '/.gev-cache/sample.txt',
  ]) {
    assert.equal(
      (await fetch(base + target, { headers: { connection: 'close' } })).status,
      403,
      target,
    );
  }
  const dependency = await fetch(base + '/dependency/dist/sample.txt');
  assert.equal(dependency.status, 200);
  assert.equal(await dependency.text(), 'fixture');
});

test('the checkout dist deny pattern escapes path metacharacters', () => {
  assert.equal(
    escapeFsDenyPath('C:/Users/a/project (1) [test]{copy}'),
    'C:/Users/a/project \\(1\\) \\[test\\]\\{copy\\}',
  );
  const deny = createBrowserViteConfig().server.fs.deny;
  assert.equal(
    deny.filter((pattern) => pattern.endsWith('/dist/**')).length,
    1,
  );
  assert.ok(!deny.includes('**/dist/**'));
});
