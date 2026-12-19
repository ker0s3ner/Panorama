import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { orderFragmentNames } from './assemble-changelog.mjs';

/** Generate the changelog served by Pages without consuming release fragments. */
export async function buildPages(root) {
  const directory = path.join(root, 'changelog.d');
  const names = orderFragmentNames(await readdir(directory));
  const fragments = await Promise.all(
    names.map((name) => readFile(path.join(directory, name), 'utf8')),
  );
  const changelog = await readFile(path.join(root, 'CHANGELOG.md'), 'utf8');
  const heading = /^## \[Unreleased\]$/m;
  if (!heading.test(changelog)) throw new Error('Missing Unreleased heading');
  const pending = fragments.map((fragment) => fragment.trim()).filter(Boolean);
  const published = changelog.replace(heading, (match) =>
    [match, ...pending].join('\n\n'),
  );
  await writeFile(path.join(root, 'site', 'CHANGELOG.md'), published);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await buildPages(fileURLToPath(new URL('../', import.meta.url)));
}
