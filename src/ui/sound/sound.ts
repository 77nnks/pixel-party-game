import {
  type Level,
  readSound,
  type SoundSettings,
} from '../../application/sound-settings.ts';
import {
  type Effect,
  type EffectName,
  EFFECTS,
  type Note,
  type TuneName,
  TUNES,
  type Wave,
} from './tunes.ts';

const KEY = 'sound';
/** 大きさごとの音量。曲は、効果音の下に敷く。 */
const EFFECT_GAINS: Readonly<Record<Level, number>> = {
  0: 0,
  1: 0.05,
  2: 0.11,
  3: 0.2,
};
const MUSIC_GAINS: Readonly<Record<Level, number>> = {
  0: 0,
  1: 0.028,
  2: 0.055,
  3: 0.1,
};
/** 曲の続きを用意しておく長さと、用意する間隔（秒）。 */
const AHEAD = 1.2;
const EVERY = 0.4;

const frequencyOf = (pitch: number) => 440 * 2 ** (pitch / 12);

export interface SoundStore {
  readonly get: (key: string) => string | null;
  readonly set: (key: string, value: string) => void;
}

/** 音を鳴らす。鳴らせない端末では、何もしない。 */
export function createSound(
  openContext: () => AudioContext,
  store: SoundStore,
  isHidden: () => boolean = () => false,
) {
  let settings = readSound(store.get(KEY));
  let context: AudioContext | null = null;
  let musicOut: GainNode | null = null;
  let isBroken = false;
  let tune: TuneName | null = null;
  /** 次に鳴らす回の始まりの時刻。 */
  let loopAt = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  const tone = (
    out: AudioNode,
    wave: Wave,
    { pitch, long }: Note,
    at: number,
    loud: number,
  ) => {
    if (!context) return;
    const voice = context.createOscillator();
    const gain = context.createGain();
    voice.type = wave;
    voice.frequency.value = frequencyOf(pitch);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loud, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    voice.connect(gain).connect(out);
    voice.start(at);
    voice.stop(at + long + 0.05);
  };

  /** 音の用意に失敗しても、ゲームは止めない。 */
  const safely = (work: (ready: AudioContext) => void) => {
    if (isBroken || !context) return;
    try {
      work(context);
    } catch {
      isBroken = true;
      clearInterval(timer);
    }
  };

  const prepareMusic = () => {
    if (!tune || settings.music === 0 || isHidden()) return;
    const { beat, beats, melody, bass } = TUNES[tune];
    safely((ready) => {
      if (loopAt < ready.currentTime) loopAt = ready.currentTime + 0.1;
      if (loopAt > ready.currentTime + AHEAD) return;
      const out = musicOut;
      if (!out) return;
      for (const [wave, notes, loud] of [
        ['square', melody, 0.5],
        ['triangle', bass, 1],
      ] as const) {
        for (const note of notes) {
          const scaled = { ...note, long: note.long * beat };
          tone(out, wave, scaled, loopAt + note.at * beat, loud);
        }
      }
      loopAt += beats * beat;
    });
  };

  const restartMusic = () => {
    safely((ready) => {
      musicOut?.gain.setTargetAtTime(0, ready.currentTime, 0.12);
      musicOut = ready.createGain();
      musicOut.gain.value = MUSIC_GAINS[settings.music];
      musicOut.connect(ready.destination);
      loopAt = 0;
    });
    prepareMusic();
  };

  return {
    settings: () => settings,
    change(next: Partial<SoundSettings>) {
      settings = { ...settings, ...next };
      store.set(KEY, JSON.stringify(settings));
      restartMusic();
    },
    /** 遊ぶ人が画面を押したときに呼ぶ。それまでは音を出せない。 */
    unlock() {
      if (isBroken) return;
      if (context) {
        if (context.state === 'suspended') void context.resume().catch(() => 0);
        return;
      }
      try {
        context = openContext();
      } catch {
        isBroken = true;
        return;
      }
      restartMusic();
      timer = setInterval(prepareMusic, EVERY * 1000);
    },
    play(name: EffectName) {
      if (settings.effects === 0) return;
      const { wave, notes }: Effect = EFFECTS[name];
      safely((ready) => {
        for (const note of notes) {
          const loud = EFFECT_GAINS[settings.effects];
          tone(
            ready.destination,
            wave,
            note,
            ready.currentTime + note.at,
            loud,
          );
        }
      });
    },
    /** 流す曲を変える。同じ曲なら、続ける。 */
    music(next: TuneName | null) {
      if (tune === next) return;
      tune = next;
      restartMusic();
    },
    close() {
      clearInterval(timer);
    },
  };
}

export type Sound = ReturnType<typeof createSound>;
