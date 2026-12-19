import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repositoryLinkError } from './pages-repository-links.mjs';

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../site',
);
const base = new URL('https://pages.invalid/Panorama/');
const errors = [];

function htmlFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return htmlFiles(target);
    return entry.isFile() && entry.name.endsWith('.html') ? [target] : [];
  });
}

function attributes(tag) {
  return [
    ...tag.matchAll(/\b(href|src|id)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi),
  ].map((match) => [match[1].toLowerCase(), match[2] ?? match[3]]);
}

const pages = htmlFiles(root);
for (const required of [
  'index.html',
  'docs.html',
  'changelog.html',
  'desktop.html',
  'assets/changelog.js',
  'CHANGELOG.md',
]) {
  if (!existsSync(path.join(root, required)))
    errors.push(`Missing published file: ${required}`);
}

for (const page of pages) {
  const relative = path.relative(root, page).split(path.sep).join('/');
  const documentUrl = new URL(relative, base);
  const html = readFileSync(page, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  if (!/<a\b[^>]*class="skip-link"[^>]*href="#main-content"/i.test(html) ||
      !/<main\b[^>]*id="main-content"[^>]*tabindex="-1"/i.test(html)) {
    errors.push(`${relative}: missing keyboard skip link or focus target`);
  }
  const nav = /<nav\b[^>]*aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/i.exec(html)?.[1];
  const current = nav ? [...nav.matchAll(/<a\b[^>]*aria-current="page"[^>]*>/gi)] : [];
  const currentHref = current.length === 1
    ? attributes(current[0][0]).find(([name]) => name === 'href')?.[1]
    : null;
  if (!currentHref || new URL(currentHref, documentUrl).pathname !== documentUrl.pathname) {
    errors.push(`${relative}: main navigation must identify the current page`);
  }
  const ids = new Set();
  for (const tag of html.matchAll(/<[a-z][^>]*>/gi)) {
    for (const [attribute, value] of attributes(tag[0])) {
      if (attribute === 'id') {
        if (ids.has(value)) errors.push(`${relative}: duplicate id ${value}`);
        ids.add(value);
        continue;
      }
      if (!value || /^(?:mailto:|tel:|data:|javascript:)/i.test(value))
        continue;
      let url;
      try {
        url = new URL(value.replaceAll('&amp;', '&'), documentUrl);
      } catch {
        errors.push(`${relative}: invalid URL ${value}`);
        continue;
      }
      const repositoryError = repositoryLinkError(url, path.dirname(root));
      if (repositoryError) errors.push(`${relative}: ${repositoryError}: ${value}`);
      if (url.origin !== base.origin) continue;
      if (!url.pathname.startsWith(base.pathname)) {
        errors.push(`${relative}: link escapes project site: ${value}`);
        continue;
      }
      const target = path.resolve(
        root,
        decodeURIComponent(url.pathname.slice(base.pathname.length)) ||
          'index.html',
      );
      if (
        !target.startsWith(root + path.sep) ||
        !existsSync(target) ||
        !statSync(target).isFile()
      ) {
        errors.push(`${relative}: missing target ${value}`);
        continue;
      }
      if (url.hash && target.endsWith('.html')) {
        const targetHtml =
          target === page ? html : readFileSync(target, 'utf8');
        const targetIds = new Set(
          [...targetHtml.matchAll(/<[a-z][^>]*>/gi)]
            .flatMap((match) => attributes(match[0]))
            .filter(([name]) => name === 'id')
            .map(([, id]) => id),
        );
        if (!targetIds.has(decodeURIComponent(url.hash.slice(1)))) {
          errors.push(`${relative}: missing anchor ${value}`);
        }
      }
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    `Validated ${pages.length} Pages documents and their local and repository links.`,
  );
}
