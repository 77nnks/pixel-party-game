/** 音の高さは、440Hzの「ラ」から数えた半音の数。 */
export interface Note {
  readonly pitch: number;
  /** 始まりと長さ。効果音は秒、曲は拍で数える。 */
  readonly at: number;
  readonly long: number;
}

export type Wave = 'square' | 'triangle' | 'sine';

export interface Effect {
  readonly wave: Wave;
  readonly notes: readonly Note[];
}

const run = (long: number, ...pitches: readonly number[]): Note[] =>
  pitches.map((pitch, i) => ({ pitch, at: i * long, long: long * 1.6 }));

/** 効果音。すべてコードで作る。 */
export const EFFECTS = {
  tap: { wave: 'square', notes: run(0.03, 10) },
  decide: { wave: 'square', notes: run(0.07, 3, 10) },
  enter: { wave: 'triangle', notes: run(0.07, -2, 3) },
  surprise: { wave: 'square', notes: run(0.05, 3, 12, 15) },
  worry: { wave: 'triangle', notes: run(0.16, 1, -2) },
  joy: { wave: 'square', notes: run(0.08, 3, 7, 10, 15) },
  item: { wave: 'triangle', notes: run(0.06, 10, 15, 19) },
  reveal: { wave: 'square', notes: run(0.09, -2, 3, 7, 10) },
  suspense: { wave: 'triangle', notes: run(0.2, -9, -8, -9, -8, -9, -8, -7) },
  better: { wave: 'square', notes: run(0.09, 3, 7, 10, 15, 10, 15, 19) },
  worse: { wave: 'triangle', notes: run(0.18, 3, 1, -2, -6) },
  win: { wave: 'square', notes: run(0.11, 3, 3, 3, 7, 5, 7, 10) },
  love: { wave: 'sine', notes: run(0.14, 7, 10, 15, 14, 10, 19) },
  years: { wave: 'triangle', notes: run(0.12, -5, 0, 3, 7, 12) },
  react: { wave: 'square', notes: run(0.04, 15, 12, 15) },
} as const satisfies Readonly<Record<string, Effect>>;
export type EffectName = keyof typeof EFFECTS;

export interface Tune {
  /** 1拍の秒数。 */
  readonly beat: number;
  /** 1回分の拍の数。終わると、最初に戻る。 */
  readonly beats: number;
  readonly melody: readonly Note[];
  readonly bass: readonly Note[];
}

/** 「高さ:拍」を並べて書く。「-」は休み。 */
const phrase = (text: string): Note[] => {
  let at = 0;
  return text
    .trim()
    .split(/\s+/)
    .flatMap((word) => {
      const [pitch = '-', long = '1'] = word.split(':');
      const start = at;
      at += Number(long);
      return pitch === '-'
        ? []
        : [{ pitch: Number(pitch), at: start, long: Number(long) * 0.92 }];
    });
};

/** 3拍子の、低い音と和音の繰り返し。 */
const waltz = (...roots: readonly number[]): Note[] =>
  roots.flatMap((root, bar) => [
    { pitch: root, at: bar * 3, long: 0.9 },
    { pitch: root + 7, at: bar * 3 + 1, long: 0.5 },
    { pitch: root + 12, at: bar * 3 + 2, long: 0.5 },
  ]);
const march = (...roots: readonly number[]): Note[] =>
  roots.flatMap((root, bar) => [
    { pitch: root, at: bar * 4, long: 0.8 },
    { pitch: root + 7, at: bar * 4 + 1, long: 0.4 },
    { pitch: root, at: bar * 4 + 2, long: 0.8 },
    { pitch: root + 7, at: bar * 4 + 3, long: 0.4 },
  ]);

/** 曲。始まり、居間、町、恋、結果発表の5つ。 */
export const TUNES = {
  theme: {
    beat: 0.425,
    beats: 64,
    melody: phrase(`
      3:2 5 7 10:3 7  8:2 7 5 7:4  3:2 5 7 10:2 12:2  10:2 7:2 5:4
      0:2 3 5 7:3 5  3:2 0:2 -2:4  8:2 10 12 15:3 12  17:2 14:2 15:4`),
    bass: march(
      -21,
      -21,
      -16,
      -21,
      -21,
      -12,
      -21,
      -14,
      -24,
      -17,
      -16,
      -14,
      -16,
      -16,
      -14,
      -21,
    ),
  },
  home: {
    beat: 0.46,
    beats: 48,
    melody: phrase(`
      3:2 5 7:2 10 8:2 7 5:3   0:2 3 5:2 8 7:2 5 3:3
      3:2 5 7:2 10 12:2 10 8:3  7:2 5 3:2 0 3:3 -:3`),
    bass: waltz(
      -21,
      -21,
      -16,
      -14,
      -12,
      -16,
      -14,
      -21,
      -21,
      -21,
      -16,
      -16,
      -14,
      -14,
      -21,
      -21,
    ),
  },
  town: {
    beat: 0.34,
    beats: 64,
    melody: phrase(`
      10 -:1 10 12 15:2 12:2  10 7 5 7 3:4
      5 -:1 5 7 10:2 7:2  5 3 0 3 5:4
      10 -:1 10 12 15:2 17:2  19 17 15 12 10:4
      8 7 5 3 5:2 7:2  3:3 -:1 3:2 -:2`),
    bass: march(
      -21,
      -18,
      -16,
      -14,
      -21,
      -18,
      -16,
      -14,
      -21,
      -18,
      -16,
      -16,
      -14,
      -14,
      -21,
      -21,
    ),
  },
  love: {
    beat: 0.52,
    beats: 24,
    melody: phrase(`
      7:3 10:2 8  7:2 5 3:3  5:3 8:2 7  5:2 3 5:3`),
    bass: waltz(-21, -16, -18, -14, -16, -12, -14, -21),
  },
  finale: {
    beat: 0.4,
    beats: 48,
    melody: phrase(`
      3 5 7 10:3 12 10 7 10:3  8 7 5 8:3  7 5 3 5:3
      3 5 7 10:3 12 15 17 19:3  17 15 12 10:2 12 15:3 -:3`),
    bass: waltz(
      -21,
      -14,
      -18,
      -14,
      -16,
      -12,
      -14,
      -14,
      -21,
      -14,
      -18,
      -12,
      -16,
      -14,
      -21,
      -21,
    ),
  },
} as const satisfies Readonly<Record<string, Tune>>;
export type TuneName = keyof typeof TUNES;
