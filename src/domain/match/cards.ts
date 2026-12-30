import type { Random, SiblingId } from '../shared/types.ts';

/** アイテム。節目とアイテムマスでもらう。仕様024、032。 */
export const CARDS = [
  'charm',
  'share',
  'yell',
  'steal',
  'twin',
  'aim',
  'swap',
] as const;
export type Card = (typeof CARDS)[number];

/** 持てる枚数と、始めにもらう枚数（仮）。 */
export const HAND = { max: 3, first: 1 } as const;

/** ほかの人の結果に使うもの。 */
export const isForOther = (card: Card): boolean =>
  card === 'share' || card === 'yell' || card === 'steal';

/** 番の始めに、進むために使うもの。 */
export const isForWalk = (card: Card): boolean =>
  card === 'twin' || card === 'aim' || card === 'swap';

/** サイコロを振るときに使うアイテム。仕様032。 */
export type WalkPlay =
  | { readonly card: 'twin' }
  | { readonly card: 'aim'; readonly value: number }
  | { readonly card: 'swap'; readonly to: SiblingId };

/** 使ったアイテム。自分に使うものは、相手がいない。 */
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

/** アイテムで動く段階（仮）。 */
export const CARD_EFFECT = {
  share: { up: 2, down: -1 },
  yell: { pillar: 1, siblings: 1 },
  steal: 1,
  /** ちゃっかり取った人は、きょうだい仲が下がる。 */
  grudge: -1,
} as const;
