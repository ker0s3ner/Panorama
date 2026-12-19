import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const repository = '/ker0s3ner/Panorama';

/** Check links to this repository against the checkout used to deploy Pages. */
export function repositoryLinkError(url, root) {
  if (url.origin !== 'https://github.com') return null;
  const prefix = repository + '/';
  const pathname = url.pathname;
  if (pathname.startsWith(prefix + 'blob/main/')) {
    return checkFile(pathname.slice((prefix + 'blob/main/').length), root);
  }
  if (pathname.startsWith(prefix + 'actions/workflows/')) {
    return checkFile(
      '.github/workflows/' + pathname.slice((prefix + 'actions/workflows/').length),
      root,
    );
  }
  if ((pathname === repository || pathname === prefix) && url.hash) {
    let anchor;
    try {
      anchor = decodeURIComponent(url.hash.slice(1));
    } catch {
      return 'invalid repository anchor';
    }
    const readme = path.join(root, 'README.md');
    if (!existsSync(readme)) return 'missing repository README';
    const headings = new Set();
    const counts = new Map();
    let fenced = false;
    for (const line of readFileSync(readme, 'utf8').split(/\r?\n/)) {
      if (/^\s*(?:```|~~~)/.test(line)) {
        fenced = !fenced;
        continue;
      }
      if (fenced) continue;
      const match = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
      if (!match) continue;
      const slug = match[1].toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '')
        .replace(/\s/g, '-');
      const count = counts.get(slug) ?? 0;
      counts.set(slug, count + 1);
      headings.add(count ? `${slug}-${count}` : slug);
    }
    if (!headings.has(anchor)) return 'missing README heading';
  }
  return null;
}

function checkFile(encoded, root) {
  let name;
  try {
    name = decodeURIComponent(encoded);
  } catch {
    return 'invalid repository path';
  }
  const target = path.resolve(root, name);
  if (!target.startsWith(path.resolve(root) + path.sep) ||
      !existsSync(target) || !statSync(target).isFile()) {
    return 'missing repository file';
  }
  return null;
}
