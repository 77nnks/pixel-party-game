import type { Avatar } from '../../domain/avatar/index.ts';
import type { Place, Season } from '../../domain/life-catalog/script.ts';
import type { Milestone } from '../../domain/shared/types.ts';
import type { Pose } from '../avatar/render.ts';
import type { Bubble, Prop } from '../game/stage.ts';

/** 1つの場面を見せる時間。曲の8拍に合わせる。 */
export const CUT_TIME = 3400;

interface Part {
  /** 0が自分。 */
  readonly who: 0 | 1 | 2;
  readonly pose: Pose;
  readonly x: number;
  /** ここから歩いてくる。 */
  readonly from?: number;
  readonly bubble?: Bubble;
  readonly front?: true;
}

export interface Cut {
  readonly age: Milestone;
  readonly place: Place;
  readonly season: Season;
  readonly night: boolean;
  readonly prop: Prop | null;
  readonly line: string;
  readonly parts: readonly Part[];
}

const seated = (...bubbles: readonly Bubble[]): Part[] =>
  ([1, 0, 2] as const).map((who, i) => ({
    who,
    pose: '座る',
    x: 64 + i * 32,
    bubble: bubbles[i] ?? '',
  }));

/** オープニングの場面。5歳から65歳まで、年齢の順に並べる。仕様020。 */
export const CUTS: readonly Cut[] = [
  {
    age: 5,
    place: 'living-room',
    season: 'spring',
    night: true,
    prop: 'cake',
    line: '同じ日に、同じ家に生まれた三人。',
    parts: seated('♪', '', '♪'),
  },
  {
    age: 10,
    place: 'shopping-street',
    season: 'summer',
    night: false,
    prop: null,
    line: 'どこへ行くのも、いっしょだった。',
    parts: [
      { who: 1, pose: '立つ', x: 132, from: 42, bubble: '♪' },
      { who: 0, pose: '立つ', x: 98, from: 8 },
      { who: 2, pose: '立つ', x: 64, from: -26 },
    ],
  },
  {
    age: 15,
    place: 'classroom',
    season: 'autumn',
    night: false,
    prop: 'paper',
    line: '口をきかない日も、あった。',
    parts: seated('…', '', '!'),
  },
  {
    age: 18,
    place: 'shopping-street',
    season: 'spring',
    night: false,
    prop: null,
    line: 'そして、それぞれの道へ。',
    parts: [
      { who: 1, pose: '立つ', x: -30, from: 74 },
      { who: 0, pose: '立つ', x: 96, bubble: '…' },
      { who: 2, pose: '立つ', x: 222, from: 118 },
    ],
  },
  {
    age: 22,
    place: 'one-room',
    season: 'winter',
    night: true,
    prop: null,
    line: 'ひとりで泣いた夜も、',
    parts: [{ who: 0, pose: '立つ', x: 96, bubble: '…' }],
  },
  {
    age: 30,
    place: 'shop',
    season: 'summer',
    night: false,
    prop: 'berry',
    line: '助けられた朝も、',
    parts: [
      { who: 0, pose: '立つ', x: 78 },
      { who: 1, pose: '立つ', x: 116, from: 190, bubble: '!' },
    ],
  },
  {
    age: 45,
    place: 'living-room',
    season: 'autumn',
    night: true,
    prop: 'box',
    line: 'ゆずれなかった、あの日も。',
    parts: seated('…', '…', ''),
  },
  {
    age: 65,
    place: 'living-room',
    season: 'spring',
    night: false,
    prop: 'cake',
    line: 'ぜんぶ、ちがう人生。',
    parts: seated('♪', '♪', '♪'),
  },
];

/** その場面に出る人の、分身と年齢。 */
export const castOf = (
  { age, parts }: Cut,
  avatars: readonly [Avatar, Avatar, Avatar],
) =>
  parts.map(({ who, pose, x, bubble = '', front }) => ({
    key: String(who),
    avatar: avatars[who],
    age,
    pose,
    x,
    bubble,
    dim: false,
    ...(front && { front }),
  }));
