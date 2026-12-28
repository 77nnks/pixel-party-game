import type { Marks } from '../../life-review/axes.ts';
import type { Milestone } from '../../shared/types.ts';
import type { Cue, Line, Place, Script, Season, Speaker } from '../script.ts';
import type { Aftermath, Choice, Path, Scene, Skill } from '../types.ts';

/** 場面、台本、選択肢の軸を、1つの出来事としてまとめて書く。 */
export interface Episode {
  readonly scene: Scene;
  readonly script: Script;
  readonly axes: Readonly<Record<string, Marks>>;
}

/** 文字だけなら語り手の言葉。 */
type Words = string | readonly [who: Speaker | null, text: string, cue?: Cue];

interface Story {
  readonly title: string;
  readonly place: Place;
  readonly season: Season;
  readonly night?: true;
  readonly when: string;
  readonly lines: readonly Words[];
  readonly ask: string;
  readonly better: string;
  readonly worse: string;
  /** この場面が前に届いた対戦だけで届く。 */
  readonly followsScene?: string;
}

interface Way {
  readonly choice: Choice;
  readonly axes: Marks;
}

type WayOptions = Pick<
  Choice,
  'requires' | 'yields' | 'memory' | 'keepsake'
> & {
  readonly grows?: Skill;
  /** 役立つ得意。書かなければ、育つ得意と同じにする。 */
  readonly helpful?: Skill;
  /** 家の力を望む道。使えなかったときに進む、別の道を書く。 */
  readonly claim?: Path;
  readonly axes: Marks;
};

/** 家の力を使えなかったときの、別の道。思い出は、望んだ道と同じものが残る。 */
export const instead = (
  label: string,
  grows: Skill,
  ...aftermaths: readonly Aftermath[]
): Path => ({
  label,
  hints: [],
  grows: [grows],
  helpfulSkill: grows,
  aftermaths,
});

export const way = (
  id: string,
  label: string,
  hints: readonly string[],
  options: WayOptions,
  ...aftermaths: readonly Aftermath[]
): Way => {
  const { grows, helpful = grows, claim, memory, axes, ...more } = options;
  return {
    axes,
    choice: {
      id,
      label,
      hints,
      grows: grows ? [grows] : [],
      ...(helpful ? { helpfulSkill: helpful } : {}),
      ...(claim
        ? { claim: { otherwise: { ...(memory ? { memory } : {}), ...claim } } }
        : {}),
      ...(memory ? { memory } : {}),
      ...more,
      aftermaths,
    },
  };
};

const lineOf = (words: Words): Line => {
  if (typeof words === 'string') return { text: words };
  const [who, text, cue] = words;
  return { ...(who ? { who } : {}), text, ...(cue ? { cue } : {}) };
};

const episode =
  (more: Pick<Scene, 'family' | 'spare'>) =>
  (
    id: string,
    milestone: Milestone,
    { title, lines, followsScene, ...story }: Story,
    ways: readonly Way[],
    followsMemory?: string,
  ): Episode => ({
    scene: {
      id,
      milestone,
      title,
      ...more,
      ...(followsMemory ? { followsMemory } : {}),
      ...(followsScene ? { followsScene } : {}),
      choices: ways.map(({ choice }) => choice),
    },
    script: { ...story, lines: lines.map(lineOf) },
    axes: Object.fromEntries(ways.map(({ choice, axes }) => [choice.id, axes])),
  });

/** 1人ずつに届く出来事。 */
export const own = episode({});
/** 全員に同時に届く、家族の出来事。 */
export const together = episode({ family: true });
/** 1人ずつ番が回る節目で、場面が足りないときに届く、家族の出来事。 */
export const spare = episode({ family: true, spare: true });
