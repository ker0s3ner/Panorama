import { readFileSync } from 'node:fs';
import { expandApplicationHtml } from '../../build/application-html.js';

/** Render the same static templates that Vite serves to the application. */
export async function renderApplicationHtml(html) {
  return expandApplicationHtml(html);
}

/** The standalone page's markup after template expansion. */
export function readApplicationHtml() {
  return renderApplicationHtml(
    readFileSync(new URL('../../index.html', import.meta.url), 'utf8'),
  );
}
