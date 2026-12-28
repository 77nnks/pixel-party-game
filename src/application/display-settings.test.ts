import { describe, expect, it } from 'vitest';
import { FIRST_DISPLAY, readDisplay } from './display-settings.ts';

describe('文字と動きの設定', () => {
  it('端末に残した設定を読む', () => {
    const saved = { text: 'fast', motion: 'reduce' };
    expect(readDisplay(JSON.stringify(saved))).toEqual(saved);
  });

  it('読めない項目だけ、最初の値にする', () => {
    expect(readDisplay('{"text":"toString","motion":"full"}')).toEqual({
      text: FIRST_DISPLAY.text,
      motion: 'full',
    });
  });

  it.each([null, '', '{', 'null', '[]', '3'])(
    '読めないときは、最初の設定にする: %s',
    (text) => {
      expect(readDisplay(text)).toEqual(FIRST_DISPLAY);
    },
  );
});
