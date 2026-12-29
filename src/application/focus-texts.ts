import type { LifePillar } from '../domain/life-catalog/types.ts';
import type { Milestone } from '../domain/shared/types.ts';

type Stages = readonly [
  child: string,
  teen: string,
  adult: string,
  elder: string,
];

/** 今年がんばることの、年齢に合わせた言い方。仕様027。 */
const TEXTS: Readonly<Record<LifePillar, Stages>> = {
  work: [
    'お手伝いと、宿題をがんばる',
    '勉強と、将来の準備をがんばる',
    '仕事に、打ちこむ',
    '働く楽しさを、続ける',
  ],
  money: [
    'おこづかいを、こつこつためる',
    'むだづかいを、がまんする',
    '貯金と、やりくりをがんばる',
    '暮らしを、じょうずに整える',
  ],
  love: [
    '家族に、いっぱい甘える',
    '家族や、気になる人を大事にする',
    '大切な人との時間をつくる',
    '家族に、ありがとうを伝える',
  ],
  siblings: [
    'きょうだいと、たくさん遊ぶ',
    'きょうだいの、相談に乗る',
    'はなれていても、連絡を取り合う',
    'きょうだいで集まる日をふやす',
  ],
  freeTime: [
    '好きな遊びを、とことんやる',
    '部活や趣味に、熱中する',
    '自分の好きなことを続ける',
    'やってみたかったことを始める',
  ],
};

const stageOf = (age: Milestone) =>
  age <= 10 ? 0 : age <= 18 ? 1 : age <= 45 ? 2 : 3;

export const focusText = (pillar: LifePillar, age: Milestone): string =>
  TEXTS[pillar][stageOf(age)];
