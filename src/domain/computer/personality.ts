import type { LifePillar } from '../life-catalog/types.ts';

export type PersonalityId = 'dreamer' | 'caring' | 'competitive' | 'easygoing';

export interface Personality {
  readonly id: PersonalityId;
  readonly name: string;
  /** 柱ごとの好み。1がふつう。 */
  readonly likes: Readonly<Record<LifePillar, number>>;
  /** 家の力を望む、ゆずる道の選びやすさ。0がふつう。 */
  readonly claim: number;
  readonly yield: number;
  /** 考え直しで勝負する、頼まれて助ける、困ったときに頼む、賭ける、応援する割合。 */
  readonly compete: number;
  readonly help: number;
  readonly ask: number;
  readonly gamble: number;
  readonly cheer: number;
}

/** 性格（仮）。仕様016。 */
export const PERSONALITIES: readonly Personality[] = [
  {
    id: 'dreamer',
    name: '夢に一直線',
    likes: { work: 1.6, money: 1, love: 0.8, siblings: 0.6, freeTime: 1 },
    claim: 0.8,
    yield: -0.6,
    compete: 0.75,
    help: 0.5,
    ask: 0.7,
    gamble: 0.55,
    cheer: 0.5,
  },
  {
    id: 'caring',
    name: '家族思い',
    likes: { work: 0.8, money: 0.8, love: 1.3, siblings: 1.8, freeTime: 0.8 },
    claim: -0.6,
    yield: 1.2,
    compete: 0.25,
    help: 0.95,
    ask: 0.95,
    gamble: 0.25,
    cheer: 0.95,
  },
  {
    id: 'competitive',
    name: '負けず嫌い',
    likes: { work: 1.3, money: 1.4, love: 0.8, siblings: 0.7, freeTime: 0.9 },
    claim: 1.4,
    yield: -1,
    compete: 0.95,
    help: 0.4,
    ask: 0.5,
    gamble: 0.75,
    cheer: 0.3,
  },
  {
    id: 'easygoing',
    name: 'マイペース',
    likes: { work: 0.8, money: 0.8, love: 1.1, siblings: 0.9, freeTime: 1.8 },
    claim: -0.2,
    yield: 0.1,
    compete: 0.4,
    help: 0.7,
    ask: 0.1,
    gamble: 0.35,
    cheer: 0.7,
  },
];
