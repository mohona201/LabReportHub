/**
 * Cryptographic Utility Helpers
 * Supports high-entropy token generation and SHA-256 hashing.
 * Compatible with Web Crypto API (browser & modern Node) and Node crypto fallback.
 */

/**
 * Generate a cryptographically random, high-entropy URL-safe share token.
 */
export function generateSecureToken(byteLength = 24) {
  const webCrypto = typeof crypto !== 'undefined' ? crypto : globalThis.crypto;
  if (webCrypto && webCrypto.getRandomValues) {
    const buffer = new Uint8Array(byteLength);
    webCrypto.getRandomValues(buffer);
    return Array.from(buffer, byte => ('0' + byte.toString(16)).slice(-2)).join('');
  }
  
  throw new Error('Secure random source unavailable in this environment.');
}

/**
 * Compute SHA-256 hash of a string (token or PIN).
 * Returns hex-encoded digest string.
 */
export async function sha256Hex(plainText) {
  if (!plainText) return '';
  const textEncoder = new TextEncoder();
  const data = textEncoder.encode(String(plainText));

  const webCrypto = typeof crypto !== 'undefined' ? crypto : globalThis.crypto;
  if (webCrypto && webCrypto.subtle) {
    const hashBuffer = await webCrypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  throw new Error('Crypto SHA-256 implementation unavailable.');
}
