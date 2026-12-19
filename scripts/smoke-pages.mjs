import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const root = fileURLToPath(new URL('../site/', import.meta.url));
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.md': 'text/plain',
  '.svg': 'image/svg+xml',
};
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith('/Panorama/')) throw new Error('Invalid path');
    const name =
      decodeURIComponent(url.pathname.slice('/Panorama/'.length)) ||
      'index.html';
    const file = path.resolve(root, name);
    if (!file.startsWith(root)) throw new Error('Invalid path');
    const content = await readFile(file);
    response.writeHead(200, {
      'Content-Type': types[path.extname(file)] ?? 'application/octet-stream',
    });
    response.end(content);
  } catch {
    response.writeHead(404).end();
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: process.env.PAGES_CHROME_PATH || undefined,
    headless: true,
    args: process.env.CI ? ['--no-sandbox'] : [],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const base = `http://127.0.0.1:${server.address().port}/Panorama/`;
  for (const width of [320, 768, 1440]) {
    await page.setViewport({ width, height: 900 });
    for (const name of [
      'index.html',
      'docs.html',
      'desktop.html',
      'changelog.html',
    ]) {
      const response = await page.goto(base + name, {
        waitUntil: 'domcontentloaded',
      });
      assert.equal(response.status(), 200, name);
      assert.equal(
        await page.$eval(
          'nav[aria-label="Main navigation"] [aria-current="page"]',
          (link) => link.getAttribute('href'),
        ),
        name,
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `${name} overflows at ${width}px`,
      );
      await page.keyboard.press('Tab');
      assert.equal(
        await page.evaluate(() =>
          document.activeElement.classList.contains('skip-link'),
        ),
        true,
      );
      if (name === 'changelog.html') {
        await page.waitForSelector('#release-history-toggle:not([hidden])');
        const recent = await page.$$eval('.release', (items) => items.length);
        await page.click('#release-history-toggle');
        assert.ok(
          (await page.$$eval('.release', (items) => items.length)) > recent,
        );
        await page.type('#release-search', 'desktop');
        assert.equal(
          await page.$eval(
            '#release-history-toggle',
            (button) => button.hidden,
          ),
          true,
        );
        await page.$eval('#release-search', (input) => {
          input.value = '';
          input.dispatchEvent(new Event('input'));
        });
        await page.click('#release-history-toggle');
        assert.equal(
          await page.$$eval('.release', (items) => items.length),
          recent,
        );
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log('Pages browser smoke passed at 320, 768 and 1440 pixels.');
} finally {
  await browser?.close();
  server.close();
}
