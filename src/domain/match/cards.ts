import type { Random, SiblingId } from '../shared/types.ts';

/** とっておき。節目ごとに1枚もらい、選ぶときに1枚まで使える。仕様023。 */
export const CARDS = ['charm', 'share', 'yell', 'steal'] as const;
export type Card = (typeof CARDS)[number];

/** 持てる枚数と、始めにもらう枚数（仮）。 */
export const HAND = { max: 2, first: 1 } as const;

/** ほかの人の結果に使うもの。 */
export const isForOther = (card: Card): boolean =>
  card === 'share' || card === 'yell' || card === 'steal';

/** 使ったとっておき。自分に使うものは、相手がいない。 */
export interface Play {
  readonly card: Card;
  readonly to?: SiblingId;
}

export const draw = (
  hand: readonly Card[],
  random: Random,
  count = 1,
): readonly Card[] => {
  const drawn = [...hand];
  for (let i = 0; i < count && drawn.length < HAND.max; i += 1) {
    // 同じものばかりにならないよう、持っていないものから配る。
    const fresh = CARDS.filter((card) => !drawn.includes(card));
    const card = fresh[Math.floor(random() * fresh.length)];
    if (card) drawn.push(card);
  }
  return drawn;
};

/** とっておきで動く段階（仮）。 */
export const CARD_EFFECT = {
  share: { up: 2, down: -1 },
  yell: { pillar: 1, siblings: 1 },
  steal: 1,
  /** ちゃっかり取った人は、きょうだい仲が下がる。 */
  grudge: -1,
} as const;
