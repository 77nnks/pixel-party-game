/** 会話の文字を出す速さ。1文字ごとのミリ秒（仮）。仕様019。 */
export const LETTER_TIMES = {
  slow: 52,
  normal: 28,
  fast: 12,
  instant: 0,
} as const;
export type TextSpeed = keyof typeof LETTER_TIMES;
export const TEXT_SPEEDS: Readonly<Record<TextSpeed, string>> = {
  slow: 'ゆっくり',
  normal: 'ふつう',
  fast: 'はやい',
  instant: 'すぐ全部',
};

/** 流れる動きや跳ねる動きを使うか。 */
export const MOTIONS = {
  device: '端末に合わせる',
  full: 'つける',
  reduce: '減らす',
} as const;
export type Motion = keyof typeof MOTIONS;

export interface DisplaySettings {
  readonly text: TextSpeed;
  readonly motion: Motion;
}
export const FIRST_DISPLAY: DisplaySettings = {
  text: 'normal',
  motion: 'device',
};

const isKeyOf = <T extends object>(table: T, key: unknown): key is keyof T =>
  typeof key === 'string' && Object.hasOwn(table, key);

/** 端末に残した設定を読む。読めない項目は、最初の値にする。 */
export function readDisplay(text: string | null): DisplaySettings {
  try {
    const saved = JSON.parse(text ?? '{}') as Partial<
      Record<keyof DisplaySettings, unknown>
    > | null;
    return {
      text: isKeyOf(TEXT_SPEEDS, saved?.text) ? saved.text : FIRST_DISPLAY.text,
      motion: isKeyOf(MOTIONS, saved?.motion)
        ? saved.motion
        : FIRST_DISPLAY.motion,
    };
  } catch {
    return FIRST_DISPLAY;
  }
}

/** 動きを減らすか。自分で選んでいれば、端末の設定より優先する。 */
export const isCalm = (
  { motion }: DisplaySettings,
  deviceReduces: boolean,
): boolean => (motion === 'device' ? deviceReduces : motion === 'reduce');
