import test from 'node:test';
import assert from 'node:assert/strict';
import { copyCommand } from '../site/assets/command-copy.js';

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
