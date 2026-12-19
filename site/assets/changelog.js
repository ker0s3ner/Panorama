export const plain = (value) => value
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/\*\*/g, '')
  .replace(/\s+/g, ' ')
  .trim();

/** Read top-level bullets, including their indented continuation lines. */
function releaseEntries(section) {
  const entries = [];
  let current = null;
  const finish = () => {
    if (current !== null) entries.push(plain(current));
    current = null;
  };
  for (const line of section.split('\n')) {
    const bullet = /^-\s+(.+)$/.exec(line);
    if (bullet) {
      finish();
      current = bullet[1];
    } else if (current !== null && /^\s+\S/.test(line)) {
      current += ` ${line.trim()}`;
    } else if (line.trim()) {
      finish();
    }
  }
  finish();
  return entries;
}

/** Read release headings and their bullet entries from the published changelog. */
export function parseReleases(markdown) {
  const sections = [...markdown.matchAll(/^## \[([^\]]+)\](.*)$/gm)];
  return sections.map((match, index) => {
    const start = match.index + match[0].length;
    const end = sections[index + 1]?.index ?? markdown.length;
    const details = match[2].replace(/^\s*[—-]\s*/, '').trim();
    const [date, ...title] = details.split(/\s+—\s+/);
    const entries = releaseEntries(markdown.slice(start, end));
    return { version: match[1], date: date || 'In progress', title: title.join(' — '), entries };
  }).filter((release) => release.entries.length);
}

/** Match displayed entry text across every release. */
export function searchReleases(releases, query) {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return releases;
  return releases.map((release) => ({
    ...release,
    entries: release.entries.filter((entry) =>
      [entry, release.version, release.title].some((text) => text.toLocaleLowerCase().includes(term)),
    ),
  })).filter((release) => release.entries.length);
}

function renderRelease(document, release, searching) {
  const article = document.createElement('article');
  article.className = 'release';
  const meta = document.createElement('div');
  meta.className = 'release-meta';
  const version = document.createElement('strong');
  version.textContent = release.version;
  meta.append(version, document.createTextNode(release.date));
  const body = document.createElement('div');
  const heading = document.createElement('h2');
  heading.textContent = release.version === 'Unreleased' ? 'Upcoming changes' : release.title || `Panorama ${release.version}`;
  body.append(heading);
  const list = (entries) => {
    const ul = document.createElement('ul');
    for (const entry of entries) {
      const item = document.createElement('li');
      item.textContent = entry;
      ul.append(item);
    }
    return ul;
  };
  const visible = searching ? release.entries.length : 8;
  body.append(list(release.entries.slice(0, visible)));
  if (release.entries.length > visible) {
    const more = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `Show ${release.entries.length - visible} more changes`;
    more.append(summary, list(release.entries.slice(visible)));
    body.append(more);
  }
  article.append(meta, body);
  return article;
}

export async function initializeChangelog(document, fetchImpl) {
  const host = document.querySelector('#release-list');
  const controls = document.querySelector('#changelog-search');
  const input = document.querySelector('#release-search');
  const status = document.querySelector('#release-search-status');
  const history = document.querySelector('#release-history-toggle');
  try {
    const response = await fetchImpl('CHANGELOG.md');
    if (!response.ok) throw new Error('Release notes are unavailable');
    const releases = parseReleases(await response.text());
    if (!releases.length) throw new Error('No releases found');
    let expanded = false;
    const render = () => {
      const searching = Boolean(input.value.trim());
      const matches = searching ? searchReleases(releases, input.value) : expanded ? releases : releases.slice(0, 5);
      history.hidden = searching || releases.length <= 5;
      history.setAttribute('aria-expanded', String(expanded));
      history.textContent = expanded ? 'Show recent releases' : 'Browse all releases';
      host.replaceChildren(...matches.map((release) => renderRelease(document, release, searching)));
      if (searching) {
        const count = matches.reduce((sum, release) => sum + release.entries.length, 0);
        status.textContent = `${count} matching ${count === 1 ? 'change' : 'changes'}`;
        if (!count) {
          const empty = document.createElement('p');
          empty.textContent = 'No changes match your search.';
          host.append(empty);
        }
      } else {
        status.textContent = '';
      }
    };
    input.addEventListener('input', render);
    history.addEventListener('click', () => {
      expanded = !expanded;
      render();
    });
    controls.hidden = false;
    render();
  } catch {
    const message = document.createElement('p');
    message.className = 'loading';
    message.append('Release notes could not be loaded. ');
    const link = document.createElement('a');
    link.className = 'inline-link';
    link.href = 'https://github.com/ker0s3ner/Panorama/blob/main/CHANGELOG.md';
    link.textContent = 'Read the changelog on GitHub ↗';
    message.append(link);
    host.replaceChildren(message);
  }
}

if (typeof document !== 'undefined') void initializeChangelog(document, globalThis.fetch);
