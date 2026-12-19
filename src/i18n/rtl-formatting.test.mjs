import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, formatNumber, setLocale, t, tn } from './index.js';

test('Arabic isolates interpolated values and keeps Western digits', () => {
  try {
    setLocale('ar');
    assert.equal(
      t('{a} / {a} / {missing}', { a: 'ABC' }),
      '\u2068ABC\u2069 / \u2068ABC\u2069 / {missing}',
    );
    assert.match(t('{empty}', { empty: '' }), /^$/);
    assert.ok(
      tn(3, '{count} item', '{count} items').includes('\u20683\u2069'),
    );
    assert.equal(
      formatNumber(1234.5),
      new Intl.NumberFormat('ar-u-nu-latn').format(1234.5),
    );
    const date = new Date('2025-01-02T00:00:00Z');
    const options = {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    };
    assert.equal(
      formatDate(date, options),
      new Intl.DateTimeFormat('ar-u-nu-latn', options).format(date),
    );
    setLocale('en');
    assert.equal(t('{a}', { a: 'ABC' }), 'ABC');
  } finally {
    setLocale('en');
  }
});
