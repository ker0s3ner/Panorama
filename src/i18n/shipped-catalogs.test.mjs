import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { getCatalog, setLocale, t } from './index.js';
import { LOCALES } from './locale.js';

afterEach(() => setLocale('en'));

for (const locale of LOCALES.filter((code) => code !== 'en')) {
  test(`the selectable ${locale} locale uses its shipped catalog`, () => {
    const catalog = getCatalog(locale);
    assert.ok(catalog, `Missing runtime catalog for ${locale}`);
    assert.equal(typeof catalog.Search, 'string');
    assert.notEqual(catalog.Search, 'Search');
    setLocale(locale);
    assert.equal(t('Search'), catalog.Search);
  });
}
