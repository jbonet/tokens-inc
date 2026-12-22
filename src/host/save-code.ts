/**
 * Turns a save into a code that cannot be read or edited by hand, and back.
 *
 * This keeps honest players honest, nothing more. The game is open source and
 * runs in the player's browser, so the key below is public: whoever reads this
 * file can forge a save. Only a server could prevent that.
 */
const PREFIX = 'TI1-';
const KEY = 'the real treasure was the tokens we spent along the way';
const DIGEST_BYTES = 8;

export function seal(text: string): string {
  const data = new TextEncoder().encode(text);
  const digest = digestOf(data);
  const bytes = new Uint8Array(DIGEST_BYTES + data.length);
  bytes.set(digest);
  bytes.set(scramble(data, digest), DIGEST_BYTES);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return PREFIX + btoa(binary);
}

/** Throws if the code is not one of ours, is incomplete or was changed. */
export function unseal(code: string): string {
  const clean = code.replace(/\s+/g, ''); // Mail and chat apps like to wrap lines.
  if (!clean.startsWith(PREFIX)) throw new Error('Not a save code.');
  const bytes = Uint8Array.from(atob(clean.slice(PREFIX.length)), (c) => c.charCodeAt(0));
  const digest = bytes.subarray(0, DIGEST_BYTES);
  const data = scramble(bytes.subarray(DIGEST_BYTES), digest);
  const expected = digestOf(data);
  if (digest.length !== DIGEST_BYTES || expected.some((byte, i) => byte !== digest[i])) {
    throw new Error('This save code was changed or is incomplete.');
  }
  return new TextDecoder().decode(data);
}

/** Keyed 64-bit checksum (cyrb53's mixing). Web Crypto needs HTTPS; this does not. */
function digestOf(data: Uint8Array): Uint8Array {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  const mix = (byte: number): void => {
    a = Math.imul(a ^ byte, 2654435761);
    b = Math.imul(b ^ byte, 1597334677);
  };
  for (let i = 0; i < KEY.length; i++) mix(KEY.charCodeAt(i));
  data.forEach(mix);
  for (let i = 0; i < KEY.length; i++) mix(KEY.charCodeAt(i));
  const a2 = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  const b2 = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a2 ^ (a2 >>> 13), 3266489909);
  const out = new DataView(new ArrayBuffer(DIGEST_BYTES));
  out.setUint32(0, a2 >>> 0);
  out.setUint32(4, b2 >>> 0);
  return new Uint8Array(out.buffer);
}

/** XOR with a stream seeded by the digest and the key. Doing it twice undoes it. */
function scramble(data: Uint8Array, digest: Uint8Array): Uint8Array {
  let seed = 0;
  for (const byte of digest) seed = Math.imul(seed ^ byte, 16777619);
  for (let i = 0; i < KEY.length; i++) seed = Math.imul(seed ^ KEY.charCodeAt(i), 16777619);
  return data.map((byte) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return byte ^ ((t ^ (t >>> 14)) & 255);
  });
}
