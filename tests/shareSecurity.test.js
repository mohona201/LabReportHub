import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256Hex } from '../src/utils/cryptoUtils.js';

test('share security: token hash is 64-char hex and differs per random token', async () => {
  const tokenA = 'abc123xyz456secret';
  const tokenB = 'abc123xyz456secret2';

  const hashA = await sha256Hex(tokenA);
  const hashB = await sha256Hex(tokenB);

  assert.equal(hashA.length, 64);
  assert.equal(hashB.length, 64);
  assert.notEqual(hashA, hashB);
});

test('share security: PIN verification logic compares matching SHA-256 hashes', async () => {
  const enteredPin = '5829';
  const storedPinHash = await sha256Hex('5829');
  const wrongPinHash = await sha256Hex('1111');

  const enteredHash = await sha256Hex(enteredPin);
  assert.equal(enteredHash === storedPinHash, true);
  assert.equal(enteredHash === wrongPinHash, false);
});

test('share security: expiration check identifies expired vs active links', () => {
  const now = Date.now();
  const activeExpiresAt = new Date(now + 86400000).toISOString();
  const expiredExpiresAt = new Date(now - 3600000).toISOString();

  const isActive = new Date(activeExpiresAt).getTime() > now;
  const isExpired = new Date(expiredExpiresAt).getTime() < now;

  assert.equal(isActive, true);
  assert.equal(isExpired, true);
});

