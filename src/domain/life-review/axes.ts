import { episodeAxes } from '../life-catalog/episodes/index.ts';

export type Axes = readonly [
  path: '飛び込む' | '見きわめる',
  value: '自分の夢' | 'まわりの人',
  decision: '気持ち' | '理屈',
];

export type AxisMark = Axes[number];

type Nullable<T> = { [K in keyof T]: T[K] | null };
export type Marks = Nullable<Axes>;

// 仮。道の選び方、大事にするもの、決め方の順。null はその軸を数えない。
export const choiceAxes: Readonly<
  Record<string, Readonly<Record<string, Marks>>>
> = {
  ...episodeAxes,
  'cake-5': {
    want: ['飛び込む', '自分の夢', '気持ち'],
    give: ['見きわめる', 'まわりの人', '気持ち'],
    draw: [null, '自分の夢', '気持ち'],
  },
  'lesson-10': {
    swim: ['飛び込む', '自分の夢', null],
    cram: ['見きわめる', '自分の夢', '理屈'],
    give: ['見きわめる', 'まわりの人', '理屈'],
    'help-shop': ['見きわめる', 'まわりの人', '理屈'],
  },
  'savings-18': {
    university: ['飛び込む', '自分の夢', '理屈'],
    'art-school': ['飛び込む', '自分の夢', '気持ち'],
    give: ['見きわめる', 'まわりの人', '気持ち'],
    work: ['見きわめる', null, '理屈'],
  },
  'family-shop-30': {
    inherit: ['飛び込む', 'まわりの人', '理屈'],
    give: ['見きわめる', 'まわりの人', '理屈'],
    career: ['見きわめる', '自分の夢', '理屈'],
    home: ['見きわめる', 'まわりの人', '気持ち'],
  },
  'reunion-65': {
    cook: ['見きわめる', 'まわりの人', '気持ち'],
    teach: ['見きわめる', 'まわりの人', '理屈'],
    trip: ['飛び込む', '自分の夢', '気持ち'],
    album: ['見きわめる', null, '理屈'],
  },
  'club-15': {
    sports: ['飛び込む', '自分の夢', null],
    band: ['飛び込む', '自分の夢', '気持ち'],
    science: ['見きわめる', '自分の夢', '理屈'],
  },
  'council-15': {
    run: ['飛び込む', null, null],
    support: ['見きわめる', 'まわりの人', '気持ち'],
    pass: ['見きわめる', '自分の夢', '理屈'],
  },
  'workshop-15': {
    fix: ['飛び込む', null, '理屈'],
    sell: ['見きわめる', '自分の夢', '理屈'],
    ask: ['飛び込む', 'まわりの人', '気持ち'],
  },
  'first-job-22': {
    alone: ['飛び込む', '自分の夢', '気持ち'],
    together: ['見きわめる', 'まわりの人', '理屈'],
    invent: ['見きわめる', '自分の夢', '理屈'],
  },
  'one-room-22': {
    save: ['見きわめる', '自分の夢', '理屈'],
    friends: ['飛び込む', 'まわりの人', '気持ち'],
    stage: ['飛び込む', '自分の夢', '気持ち'],
  },
  'travel-22': {
    go: ['飛び込む', '自分の夢', '気持ち'],
    photo: ['見きわめる', '自分の夢', '気持ち'],
    stay: ['見きわめる', null, '理屈'],
  },
  'gamble-45': {
    invest: ['飛び込む', '自分の夢', '気持ち'],
    advise: ['見きわめる', 'まわりの人', '理屈'],
    decline: ['見きわめる', 'まわりの人', '気持ち'],
  },
  'body-45': {
    rest: ['飛び込む', null, '理屈'],
    push: [null, '自分の夢', '気持ち'],
    family: ['見きわめる', 'まわりの人', null],
  },
  'town-45': {
    lead: ['飛び込む', 'まわりの人', '気持ち'],
    make: ['飛び込む', '自分の夢', '理屈'],
    record: ['見きわめる', 'まわりの人', '理屈'],
  },
  'attic-45': {
    again: ['飛び込む', '自分の夢', '気持ち'],
    sell: ['見きわめる', null, '理屈'],
    hand: [null, 'まわりの人', '気持ち'],
  },
  'cake-gave-15': {
    share: ['飛び込む', 'まわりの人', '気持ち'],
    bake: ['飛び込む', '自分の夢', null],
  },
  'cake-gave-22': {
    tell: ['見きわめる', 'まわりの人', '気持ち'],
    own: ['見きわめる', '自分の夢', '理屈'],
  },
  'cake-gave-45': {
    grow: ['見きわめる', 'まわりの人', '理屈'],
    sell: ['飛び込む', '自分の夢', '理屈'],
  },
  'cake-ate-15': {
    repay: ['飛び込む', 'まわりの人', '気持ち'],
    race: ['飛び込む', null, '気持ち'],
  },
  'cake-ate-22': {
    write: ['飛び込む', '自分の夢', null],
    learn: ['見きわめる', '自分の夢', '理屈'],
  },
  'cake-ate-45': {
    walk: ['見きわめる', null, '理屈'],
    ignore: [null, '自分の夢', '気持ち'],
  },
  'cake-drew-15': {
    contest: ['飛び込む', '自分の夢', null],
    sign: ['見きわめる', 'まわりの人', '理屈'],
  },
  'cake-drew-22': {
    draw: ['見きわめる', '自分の夢', '気持ち'],
    design: ['見きわめる', '自分の夢', '理屈'],
  },
  'cake-drew-45': {
    teach: ['飛び込む', 'まわりの人', null],
    together: ['飛び込む', 'まわりの人', '気持ち'],
  },
  'cake-gave-letter-22': {
    frame: ['見きわめる', null, '気持ち'],
    call: ['飛び込む', 'まわりの人', null],
  },
  'cake-gave-order-45': {
    find: ['見きわめる', null, '理屈'],
    pass: [null, 'まわりの人', '気持ち'],
  },
  'love-letter-45': {
    reply: ['見きわめる', 'まわりの人', '気持ち'],
    song: ['飛び込む', '自分の夢', '気持ち'],
  },
  'cake-drew-wall-22': {
    paint: ['飛び込む', '自分の夢', '気持ち'],
    friends: ['飛び込む', 'まわりの人', '気持ち'],
  },
  'cake-drew-box-45': {
    remake: ['飛び込む', '自分の夢', '理屈'],
    keep: ['見きわめる', null, '気持ち'],
  },
};

export interface AxisChoice {
  readonly sceneId: string;
  readonly choiceId: string;
  readonly manual: boolean;
}

/** 起きた順に数える。おまかせも含めて印がない軸の既定値は仮。 */
export function countAxes(choices: readonly AxisChoice[]): Axes {
  function decide<T extends string>(
    pick: (marks: Marks) => T | null,
    fallback: T,
  ): T {
    const manual: T[] = [];
    const auto: T[] = [];
    for (const choice of choices) {
      const marks = choiceAxes[choice.sceneId]?.[choice.choiceId];
      if (!marks) continue;
      const mark = pick(marks);
      if (mark != null) (choice.manual ? manual : auto).push(mark);
    }
    const votes = manual.length ? manual : auto;
    const last = votes.at(-1);
    if (!last) return fallback;
    return votes.filter((v) => v === last).length * 2 >= votes.length
      ? last
      : (votes.find((v) => v !== last) ?? fallback);
  }
  return [
    decide((m) => m[0], '見きわめる'),
    decide((m) => m[1], '自分の夢'),
    decide((m) => m[2], '理屈'),
  ];
}
