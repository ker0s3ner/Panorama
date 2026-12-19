// The share button copies by default; a host's `services.shareLink` shares the
// link its own way and reports how it went.
import test from 'node:test';
import assert from 'node:assert/strict';
import { StyleManager } from './applicationShell.js';
import { ShareLinkManager } from '../sharelink.js';
import { parseSharePath } from '../share/shareLinkPath.js';
import { decodeShareView } from '../share/viewCodec.js';
import { UiLifetime } from './uiLifetime.js';

/** The decoded view of a `/share/<code>` link. */
const sharedState = (href) =>
  decodeShareView(parseSharePath(new URL(href).pathname).code).state;
const SHARE_LINK = /^https:\/\/gev\.example\/share\/[A-Za-z0-9_-]+$/;

function makeManager(href, { positioned = true } = {}) {
  globalThis.window = { location: { href, hash: new URL(href).hash } };
  globalThis.history = { replaceState() {} };
  const viewer = {
    camera: {
      changed: { addEventListener() {} },
      positionCartographic: positioned
        ? { latitude: 0, longitude: 0, height: 1000 }
        : undefined,
      heading: 0,
      pitch: -Math.PI / 2,
      roll: 0,
    },
  };
  return new ShareLinkManager(viewer);
}

function installClipboard(writeText) {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText } },
  });
}

function shell(manager) {
  const button = new EventTarget();
  const toasts = [];
  const owner = {
    _lifetime: new UiLifetime(),
    _shareBtn: button,
    shareLinkManager: manager,
    _disposed: false,
    _showToast: (message) => toasts.push(message),
  };
  StyleManager.prototype._initShareButton.call(owner);
  return {
    owner,
    toasts,
    async click() {
      button.dispatchEvent(new Event('click'));
      await new Promise((resolve) => setImmediate(resolve));
    },
  };
}

test('buildLink is a /share link stamped with its creation time, without ?lang', () => {
  const manager = makeManager('https://gev.example/?lang=ru#v=2&lat=10&lon=20');
  const href = manager.buildLink({ nowMs: 5_000_000 });
  assert.match(href, SHARE_LINK);
  const link = new URL(href);
  assert.equal(link.searchParams.get('lang'), null);
  assert.equal(link.hash, '');
  assert.equal(sharedState(href).sharedAtMs, 5_000_000);
  // The camera is the live one, not the address bar's.
  assert.equal(sharedState(href).lat, 0);
  assert.equal(
    makeManager('https://gev.example/', { positioned: false }).buildLink(),
    null,
  );
});

test('copyLink copies exactly what buildLink builds', async () => {
  let copied = null;
  installClipboard(async (url) => {
    copied = url;
  });
  const manager = makeManager('https://gev.example/#v=2');
  assert.equal(await manager.copyLink({ nowMs: 7_000_000 }), true);
  assert.equal(copied, manager.buildLink({ nowMs: 7_000_000 }));
});

test('the share button copies the current link and reports clipboard failures', async () => {
  let copied = null;
  installClipboard(async (url) => {
    copied = url;
  });
  const { owner, toasts, click } = shell(
    makeManager('https://gev.example/#v=2'),
  );
  await click();
  assert.match(copied, SHARE_LINK);
  assert.deepEqual(toasts, ['Link copied!']);
  installClipboard(async () => {
    throw new Error('denied');
  });
  await click();
  assert.deepEqual(toasts, ['Link copied!', 'Copy failed']);
  owner._lifetime.destroy();
});

test('the share button reports an unavailable view without copying', async () => {
  let copied = false;
  installClipboard(async () => {
    copied = true;
  });
  const { owner, toasts, click } = shell(
    makeManager('https://gev.example/', { positioned: false }),
  );
  await click();
  assert.equal(copied, false);
  assert.deepEqual(toasts, ['Copy failed']);
  owner._lifetime.destroy();
});

test('disposing the shell suppresses a pending copy result and removes the listener', async () => {
  let finish;
  let calls = 0;
  const { owner, toasts, click } = shell({
    copyLink() {
      calls++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  });
  await click();
  assert.equal(calls, 1);
  owner._disposed = true;
  owner._lifetime.destroy();
  finish(true);
  await click();
  assert.equal(calls, 1);
  assert.deepEqual(toasts, []);
});
