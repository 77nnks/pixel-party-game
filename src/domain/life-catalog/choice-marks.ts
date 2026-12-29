export type Axes = readonly [
  path: '飛び込む' | '見きわめる',
  value: '自分の夢' | 'まわりの人',
  decision: '気持ち' | '理屈',
];

export type AxisMark = Axes[number];

type Nullable<T> = { [K in keyof T]: T[K] | null };
export type Marks = Nullable<Axes>;
