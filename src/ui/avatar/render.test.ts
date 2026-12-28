import { it, expect } from 'vitest';
import { initialAvatar, parts } from '../../domain/avatar';
import { pixels } from './render';
it('部品の形と姿を描き分ける', () => {
  for (const key of ['hair', 'eye', 'face', 'item'] as const) {
    const pictures = parts[key].map((value) =>
      JSON.stringify(pixels({ ...initialAvatar, [key]: value }, 18, '立つ')),
    );
    expect(new Set(pictures).size).toBe(parts[key].length);
  }
  expect(pixels(initialAvatar, 18, '座る')).not.toEqual(
    pixels(initialAvatar, 18, '立つ'),
  );
  expect(pixels(initialAvatar, 18, '喜ぶ')).not.toEqual(
    pixels(initialAvatar, 18, '立つ'),
  );
});
