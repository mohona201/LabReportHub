import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSecureToken, sha256Hex } from '../src/utils/cryptoUtils.js';

test('generateSecureToken generates high-entropy hex string', () => {
  const token1 = generateSecureToken(24);
  const token2 = generateSecureToken(24);

  assert.equal(typeof token1, 'string');
  assert.equal(token1.length, 48); // 24 bytes in hex
  assert.notEqual(token1, token2);
  assert.match(token1, /^[0-9a-f]+$/i);
});

test('sha256Hex computes standard 64-character hex digest', async () => {
  const hash1 = await sha256Hex('test-token-123');
  const hash2 = await sha256Hex('test-token-123');
  const hash3 = await sha256Hex('different-token');

  assert.equal(hash1.length, 64);
  assert.equal(hash1, hash2); // Deterministic
  assert.notEqual(hash1, hash3);
});

test('sha256Hex handles PIN hashes consistently', async () => {
  const pinHash = await sha256Hex('1234');
  assert.equal(pinHash.length, 64);
  assert.equal(pinHash, '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4');
});

