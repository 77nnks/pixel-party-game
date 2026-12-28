import { it, expect } from 'vitest';
import { initialAvatar, parts } from '../../domain/avatar';
import { choices, loadAvatar } from './maker';

it('顔の比較では目が隠れないよう小物だけ外す', () => {
  const current = { ...initialAvatar, item: 'サングラス' as const };
  for (const key of ['eye', 'face'] as const) {
    expect(choices(current, key, {}).map((c) => c.avatar)).toEqual(
      parts[key].map((v) => ({ ...current, [key]: v, item: 'なし' })),
    );
  }
  expect(choices(current, 'hair', {})[0]?.avatar.item).toBe('サングラス');
});
it('端末に分身がない場合や読み取れない場合も編集を始められる', () => {
  for (const value of [null, '{', '{}'])
    expect(loadAvatar({ getItem: () => value })).toEqual(initialAvatar);
  expect(
    loadAvatar({
      getItem() {
        throw new Error('アクセス不可');
      },
    }),
  ).toEqual(initialAvatar);
});
