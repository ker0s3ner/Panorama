import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { copyCommand } from '../site/assets/command-copy.js';

test('desktop page guides verification and installation on each platform', () => {
  const html = readFileSync(new URL('../site/desktop.html', import.meta.url), 'utf8');
  const verify = html.indexOf('<section id="verify"');
  const install = html.indexOf('<section id="install"');
  const setup = html.indexOf('<section id="setup"');
  assert.ok(verify >= 0 && install > verify && setup > install);
  const instructions = html.slice(install, setup);
  for (const text of ['macOS', 'Windows', 'Ubuntu 24.04', 'Arch Linux',
    'sudo apt install ./installer.deb', 'sudo pacman -U ./installer.pkg.tar.zst']) {
    assert.ok(instructions.includes(text), text);
  }
});

test('copies the exact command without selecting it', async () => {
  let copied;
  const result = await copyCommand(
    'npm ci\nnpm run dev',
    {
      writeText: async (text) => {
        copied = text;
      },
    },
    () => {
      throw new Error('Unexpected selection');
    },
  );
  assert.equal(result, 'copied');
  assert.equal(copied, 'npm ci\nnpm run dev');
});

test('selects the command when clipboard permission is denied or absent', async () => {
  for (const clipboard of [
    undefined,
    {
      writeText: async () => {
        throw new Error('Denied');
      },
    },
  ]) {
    assert.equal(
      await copyCommand('npm ci', clipboard, () => true),
      'selected',
    );
    assert.equal(
      await copyCommand('npm ci', clipboard, () => false),
      'unavailable',
    );
  }
});
