import type {
  Aftermath,
  Choice,
  Keepsake,
  LifePillar,
  Path,
  PillarChanges,
  Skill,
} from './types.ts';

/** 場面を短く書くための道具。 */
type Write = (text: string, pillars?: PillarChanges) => Aftermath;

const write =
  (tone: Aftermath['tone']): Write =>
  (text, pillars = {}) => ({ tone, text, pillars });

export const good = write('good');
export const soso = write('soso');
export const bad = write('bad');

/** きょうだいに助けを頼めるほど困ること。 */
export const crisis = (
  text: string,
  pillar: LifePillar,
  trouble: string,
  change = -2,
): Aftermath => ({
  tone: 'bad',
  text,
  pillars: { [pillar]: change },
  trouble: { text: trouble, pillar },
});

interface PathOptions {
  readonly grows?: Skill;
  /** 役立つ得意。書かなければ、育つ得意と同じにする。 */
  readonly helpful?: Skill;
  readonly memory?: string;
  readonly keepsake?: Keepsake;
}

export const path = (
  label: string,
  hints: readonly string[],
  { grows, helpful = grows, memory, keepsake }: PathOptions,
  ...aftermaths: readonly Aftermath[]
): Path => ({
  label,
  hints,
  grows: grows ? [grows] : [],
  ...(helpful ? { helpfulSkill: helpful } : {}),
  ...(memory ? { memory } : {}),
  ...(keepsake ? { keepsake } : {}),
  aftermaths,
});

export const option = (
  id: string,
  way: Path,
  more: Pick<Choice, 'requires' | 'claim' | 'yields'> = {},
): Choice => ({ id, ...way, ...more });
