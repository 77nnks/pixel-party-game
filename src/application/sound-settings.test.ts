import { describe, expect, it } from 'vitest';
import { FIRST_SOUND, readSound } from './sound-settings.ts';

describe('音の設定', () => {
  it('端末に残した設定を読む', () => {
    expect(readSound('{"effects":3,"music":0}')).toEqual({
      effects: 3,
      music: 0,
    });
  });

  it.each([null, '', '{', '[]', '{"effects":9,"music":"大"}'])(
    '読めないときは、最初の設定にする: %s',
    (text) => {
      expect(readSound(text)).toEqual(FIRST_SOUND);
    },
  );
});
