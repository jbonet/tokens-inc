import { expect, it } from 'vitest';
import { seal, unseal } from '../src/host/save-code.ts';

const TEXT = '1700000000000\n{"tokens":1234.5,"name":"señal ✓"}';

it('opens what it sealed, even with line breaks added', () => {
  for (const text of ['', 'a', TEXT, TEXT.repeat(200)]) expect(unseal(seal(text))).toBe(text);
  expect(unseal(` ${seal(TEXT).replace(/(.{20})/g, '$1\r\n')} `)).toBe(TEXT);
});

it('does not show its content as base64', () => {
  const decoded = atob(seal(TEXT).slice(4));
  expect(decoded).not.toContain('tokens');
  expect(decoded).not.toContain('1234');
});

it('rejects a code with any character changed, added or missing', () => {
  const code = seal(TEXT);
  for (let i = 0; i < code.length; i++) {
    const other = code[i] === 'A' ? 'B' : 'A';
    // The last base64 characters can hold unused bits; those decode the same.
    let opened: string | null = null;
    try { opened = unseal(code.slice(0, i) + other + code.slice(i + 1)); } catch { /* Expected. */ }
    expect(opened === null || opened === TEXT, `position ${i}`).toBe(true);
    if (i < code.length - 4) expect(opened, `position ${i}`).toBeNull();
  }
  for (const bad of ['', 'TI1-', 'hello', code.slice(0, -8), `${code}AAAA`, btoa('{"tokens":1}')]) expect(() => unseal(bad)).toThrow();
});
