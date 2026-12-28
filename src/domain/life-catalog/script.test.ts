import { expect, it } from 'vitest';
import { laterSeason } from './script.ts';

it.each([
  ['spring', 'summer'],
  ['summer', 'autumn'],
  ['autumn', 'spring'],
  ['winter', 'spring'],
] as const)('%sの出来事の結果は、%sに出る', (from, to) => {
  expect(laterSeason(from)).toBe(to);
});
