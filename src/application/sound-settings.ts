/** 音の大きさ。0は消す。 */
export const LEVELS = [0, 1, 2, 3] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_NAMES: Readonly<Record<Level, string>> = {
  0: '消す',
  1: '小',
  2: '中',
  3: '大',
};

export interface SoundSettings {
  readonly effects: Level;
  readonly music: Level;
}

/** 通話の邪魔にならないように、曲は小さく始める（仮）。仕様014。 */
export const FIRST_SOUND: SoundSettings = { effects: 2, music: 1 };

const isLevel = (value: unknown): value is Level =>
  LEVELS.some((level) => level === value);

/** 端末に残した設定を読む。読めなければ、最初の設定にする。 */
export function readSound(text: string | null): SoundSettings {
  try {
    const { effects, music } = JSON.parse(text ?? '{}') as Partial<
      Record<keyof SoundSettings, unknown>
    >;
    return {
      effects: isLevel(effects) ? effects : FIRST_SOUND.effects,
      music: isLevel(music) ? music : FIRST_SOUND.music,
    };
  } catch {
    return FIRST_SOUND;
  }
}
