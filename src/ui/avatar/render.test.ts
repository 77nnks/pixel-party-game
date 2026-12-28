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

it.each(['ベレー帽', 'ニット帽', 'キャップ'] as const)(
  '%sをかぶるとつんつんの上とおだんごが隠れる',
  (item) => {
    const draw = (hair: (typeof parts.hair)[number]) =>
      pixels({ ...initialAvatar, hair, item }, 18, '立つ');
    expect(draw('つんつん')).toEqual(draw('短い'));
    expect(draw('おだんご').slice(0, 7)).toEqual(draw('ボブ').slice(0, 7));
  },
);

it.each(['おだんご', 'つんつん'] as const)(
  '帽子なしなら%sは頭の上に出る',
  (hair) => {
    const picture = pixels(
      { ...initialAvatar, hair, item: 'なし' },
      18,
      '立つ',
    );
    expect(picture.slice(0, 7).flat().some(Boolean)).toBe(true);
  },
);

it.each([
  'ボブ',
  'ぱっつん',
  '長い',
  'ウェーブ',
  'ハーフアップ',
  'くせ毛',
] as const)('%sは耳が髪で隠れる', (hair) => {
  const draw = (skin: (typeof parts.skin)[number]) =>
    pixels({ ...initialAvatar, hair, skin, item: 'なし' }, 18, '立つ')
      .slice(21, 24)
      .map((row) => row.slice(22, 25));
  expect(draw('明るい')).toEqual(draw('小麦'));
});
