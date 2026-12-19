import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import {
  API_RESPONSE_POLICY,
  apiResponseHeadersPlugin,
} from '../../build/vite.js';

test('API responses retain the base policy across header and status variants', async (t) => {
  let middleware;
  apiResponseHeadersPlugin().configureServer({
    middlewares: {
      use: (fn) => {
        middleware = fn;
      },
    },
  });
  const server = createServer((req, res) =>
    middleware(req, res, () => {
      if (req.url === '/api/set') {
        res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
        res.setHeader('X-Content-Type-Options', 'other');
        res.removeHeader('Content-Security-Policy');
      } else if (req.url === '/api/head') {
        res.writeHead(206, {
          'Content-Security-Policy': 'default-src *',
          'X-Content-Type-Options': 'other',
        });
      } else if (req.url === '/api/raw') {
        res.writeHead(500, [
          'Content-Security-Policy',
          "frame-ancestors 'none'",
          'Content-Type',
          'text/plain',
        ]);
      }
      res.end('fixture');
    }),
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const get = (path) =>
    new Promise((resolve, reject) => {
      const req = request(
        { host: '127.0.0.1', port: server.address().port, path },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res));
        },
      );
      req.on('error', reject);
      req.end();
    });
  for (const [path, policy] of [
    ['/api/set', API_RESPONSE_POLICY + ", frame-ancestors 'none'"],
    ['/api/head', API_RESPONSE_POLICY + ', default-src *'],
    ['/api/raw', API_RESPONSE_POLICY + ", frame-ancestors 'none'"],
    ['/API/unknown', API_RESPONSE_POLICY],
    ['/api/../other', API_RESPONSE_POLICY],
    ['http://example.test/api/../other', API_RESPONSE_POLICY],
  ]) {
    const res = await get(path);
    assert.equal(res.headers['content-security-policy'], policy, path);
    assert.equal(res.headers['x-content-type-options'], 'nosniff', path);
  }
  assert.equal(
    (await get('/apiary')).headers['content-security-policy'],
    undefined,
  );
});
