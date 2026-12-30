import type { Path } from '../domain/life-catalog/types.ts';
import type { Card } from '../domain/match/cards.ts';
import type { LifeRecord } from '../domain/match/match-state.ts';
import { swayOf } from '../domain/match/price.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import {
  describeChanges,
  type LifeChange,
  PILLAR_NAMES,
} from './life-change.ts';

/** アイテムの名前と、使う前に見せる説明。仕様024。 */
export const CARD_TEXTS: Readonly<
  Record<Card, { readonly name: string; readonly hint: string }>
> = {
  charm: { name: 'お守り', hint: '悪い結果にならない' },
  share: { name: '便乗', hint: '相手が伸びたら、自分も' },
  yell: { name: 'エール', hint: '相手も、2人の仲も上がる' },
  steal: { name: 'ちゃっかり', hint: '少しもらう。仲は下がる' },
  twin: { name: 'ふたごのサイコロ', hint: '2つ振って、遠くへ進む' },
  aim: { name: 'ねらいのサイコロ', hint: '好きな目を出せる' },
  swap: { name: 'いれかわり', hint: '場所を入れ替えてから振る' },
};

/** 選ぶ前に見せる、伸びそうな柱と、下がりそうな柱。量は見せない。仕様023。 */
export const swaysOf = (path: Path): LifeChange[] => {
  const { up, down } = swayOf(path);
  return [
    ...(up ? [{ text: `▲${PILLAR_NAMES[up]}`, direction: 'up' as const }] : []),
    ...down.map((pillar) => ({
      text: `▼${PILLAR_NAMES[pillar]}`,
      direction: 'down' as const,
    })),
  ];
};

type Chose = Extract<LifeRecord, { type: 'chose' }>;
type Played = NonNullable<Chose['plays']>[number];

const describePlay = (
  { by, card, worked, pillar, amount = 0 }: Played,
  owner: SiblingId,
  me: SiblingId,
  nameOf: (id: SiblingId) => string,
): LifeChange => {
  const user = nameOf(by);
  const isMine = by === me;
  /** 自分の柱が動いた分だけを、後ろに付ける。 */
  const moved = (change: number, extra = 0) =>
    pillar === undefined
      ? ''
      : describeChanges({ [pillar]: change }, [])
          .concat(describeChanges({ siblings: extra }, []))
          .map(({ text }) => ` ${text}`)
          .join('');
  switch (card) {
    case 'charm':
      return { text: `${user}を、お守りが守った`, direction: 'up' };
    case 'share': {
      if (worked) {
        const gain = isMine ? moved(amount) : '';
        return { text: `${user}の便乗、大当たり！${gain}`, direction: 'up' };
      }
      // 転んだのか、動かなかったのかは、使った人にだけわかる。
      const how = isMine && amount < 0 ? `裏目に……${moved(amount)}` : '不発';
      return { text: `${user}の便乗は、${how}`, direction: 'down' };
    }
    case 'yell':
      return {
        text: `${user}のエール！ ${nameOf(owner)}との仲が深まった`,
        direction: 'up',
      };
    case 'steal': {
      if (!worked) {
        return {
          text: `${user}のちゃっかりは、空振り`,
          direction: 'down',
        };
      }
      const change = isMine ? moved(1, -1) : owner === me ? moved(-1) : '';
      return {
        text: `${user}が、ちゃっかり分けてもらった！${change}`,
        direction: isMine ? 'up' : 'down',
      };
    }
    // 進むためのアイテムは、結果には使わない。
    default:
      return { text: '', direction: 'up' };
  }
};

/** 1つの結果に、全力、アイテム、読みがどう効いたか。 */
export const deedsOf = (
  {
    sibling: owner,
    effort,
    failed,
    wheel,
    plays = [],
    read,
    changes,
    focused,
  }: Chose,
  me: SiblingId,
  nameOf: (id: SiblingId) => string,
): LifeChange[] => {
  const names = (ids: readonly SiblingId[]) => ids.map(nameOf).join('と');
  return [
    ...(effort === 'all'
      ? [
          failed
            ? { text: '全力で挑んで、失敗……', direction: 'down' as const }
            : {
                text:
                  wheel?.landed === 'great'
                    ? '全力が、実を結んだ！'
                    : '全力で、やりきった！',
                direction: 'up' as const,
              },
        ]
      : []),
    ...(focused
      ? [{ text: '今年のがんばりが、実った！', direction: 'up' as const }]
      : []),
    ...(changes?.sprang
      ? [
          {
            text: '逆境の底力！ いちばん低い柱も上がった',
            direction: 'up' as const,
          },
        ]
      : []),
    ...plays.map((play) => describePlay(play, owner, me, nameOf)),
    ...(read && read.hits.length > 0
      ? [
          {
            text: `${names(read.hits)}の読み、的中！ 仲が深まった`,
            direction: 'up' as const,
          },
        ]
      : []),
    ...(read && read.misses.length > 0
      ? [
          {
            text: `${names(read.misses)}の読みは、外れ`,
            direction: 'down' as const,
          },
        ]
      : []),
  ];
};
