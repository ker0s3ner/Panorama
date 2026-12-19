const host = document.querySelector("#release-list");
const plain = (value) => value.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

fetch("CHANGELOG.md")
  .then((response) => {
    if (!response.ok) throw new Error("Release notes are unavailable");
    return response.text();
  })
  .then((markdown) => {
    const sections = [...markdown.matchAll(/^## \[([^\]]+)\](.*)$/gm)];
    const releases = sections.slice(0, 5).map((match, index) => {
      const start = match.index + match[0].length;
      const end = sections[index + 1]?.index ?? markdown.length;
      const details = match[2].replace(/^\s*[—-]\s*/, "").trim();
      const [date, ...title] = details.split(/\s+—\s+/);
      const entries = markdown.slice(start, end).split(/\n\s*\n/).filter((block) => /^-\s/.test(block.trim()));
      return { version: match[1], date: date === "" ? "In progress" : date, title: title.join(" — "), entries };
    }).filter((release) => release.entries.length);

    if (!releases.length) throw new Error("No published releases found");
    host.replaceChildren(...releases.map((release) => {
      const article = document.createElement("article");
      article.className = "release";
      const meta = document.createElement("div");
      meta.className = "release-meta";
      const version = document.createElement("strong");
      version.textContent = release.version;
      meta.append(version, document.createTextNode(release.date));
      const body = document.createElement("div");
      const heading = document.createElement("h2");
      heading.textContent = release.version === "Unreleased" ? "Upcoming changes" : release.title || `Panorama ${release.version}`;
      body.append(heading);
      if (release.entries.length) {
        const list = document.createElement("ul");
        release.entries.slice(0, 8).forEach((entry) => {
          const item = document.createElement("li");
          item.textContent = plain(entry.replace(/^-\s*/, "").replace(/\n\s+/g, " "));
          list.append(item);
        });
        body.append(list);
        if (release.entries.length > 8) {
          const more = document.createElement("details");
          const summary = document.createElement("summary");
          summary.textContent = `Show ${release.entries.length - 8} more changes`;
          const remaining = document.createElement("ul");
          release.entries.slice(8).forEach((entry) => {
            const item = document.createElement("li");
            item.textContent = plain(entry.replace(/^-\s*/, "").replace(/\n\s+/g, " "));
            remaining.append(item);
          });
          more.append(summary, remaining);
          body.append(more);
        }
      }
      article.append(meta, body);
      return article;
    }));
  })
  .catch(() => {
    host.innerHTML = '<p class="loading">Release notes could not be loaded. <a class="inline-link" href="https://github.com/ker0s3ner/Panorama/blob/main/CHANGELOG.md">Read the changelog on GitHub ↗</a></p>';
  });
