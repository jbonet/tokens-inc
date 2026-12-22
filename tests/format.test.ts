import { expect, it } from 'vitest';
import { formatCost, formatDuration, formatMemory, formatNumber } from '../src/ui/shared/format.ts';

it('formats numbers', () => {
  expect([0, 0.5, 14.9, 999, 1000, 12_345, 999_999, 1e6, 2.5e21, 1e40].map((n) => formatNumber(n)))
    .toEqual(['0', '0', '14', '999', '1.00K', '12.3K', '1.00M', '1.00M', '2.50Sx', '1.00e40']);
  expect(formatNumber(0.5, 1)).toBe('0.5');
  expect(formatNumber(14, 1)).toBe('14');
});

it('rounds costs up', () => {
  expect(formatCost(17.4)).toBe('18');
  expect(formatCost(15)).toBe('15');
  expect([1000, 12_310, 12_341, 999_001].map(formatCost)).toEqual(['1.00K', '12.4K', '12.4K', '1.00M']);
});

it('formats memory and time', () => {
  expect([8, 12.6, 950, 1500, 2.5e6].map(formatMemory)).toEqual(['8 GB', '12.6 GB', '950 GB', '1.5 TB', '2.5 PB']);
  expect([5, 65, 3700, 90_000].map(formatDuration)).toEqual(['5s', '1m 5s', '1h 1m', '1d 1h']);
});
