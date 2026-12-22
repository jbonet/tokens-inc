import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, it } from 'vitest';

const SRC = resolve(import.meta.dirname, '../src');

function imports(folder: string): { file: string; target: string }[] {
  return readdirSync(join(SRC, folder), { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.ts'))
    .flatMap((name) => {
      const path = join(SRC, folder, name);
      const code = readFileSync(path, 'utf8');
      return [...code.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map(([, spec]) => ({
        file: relative(SRC, path),
        target: spec!.startsWith('.') ? relative(SRC, resolve(dirname(path), spec!)) : spec!,
      }));
    });
}

it('core imports nothing but core', () => {
  expect(imports('core').length).toBeGreaterThan(10);
  expect(imports('core').filter((i) => !i.target.startsWith('core/'))).toEqual([]);
});

it('ui and host only use the public surface of the core', () => {
  const deep = [...imports('ui'), ...imports('host')].filter((i) => i.target.startsWith('core/') && i.target !== 'core/index.ts');
  expect(deep).toEqual([]);
});
