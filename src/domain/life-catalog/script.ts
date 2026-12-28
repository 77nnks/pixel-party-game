/** 場面に出てくる、きょうだい以外の人。 */
export const GUESTS = [
  'father',
  'mother',
  'grandmother',
  'teacher',
  'classmate',
  'boss',
  'friend',
  'doctor',
  'shopkeeper',
  'neighbor',
  'child',
] as const;
export type Guest = (typeof GUESTS)[number];

/** 番の人、番の次のきょうだい、場面に出てくる人。語り手のときは書かない。 */
export type Speaker = 'me' | 'sibling' | Guest;

/** せりふと一緒に起きる動き。 */
export type Cue = 'enter' | 'surprise' | 'worry' | 'joy' | 'item';

export interface Line {
  readonly who?: Speaker;
  readonly text: string;
  readonly cue?: Cue;
}

export const PLACES = [
  'living-room',
  'shopping-street',
  'classroom',
  'one-room',
  'office',
  'shop',
] as const;
export type Place = (typeof PLACES)[number];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

/** 結果を見せる季節。秋と冬の出来事は、年をまたいで春に結果が出る。 */
export const laterSeason = (season: Season): Season =>
  season === 'autumn' || season === 'winter'
    ? 'spring'
    : season === 'spring'
      ? 'summer'
      : 'autumn';

/** 台本。対戦のルールはこれを読まないので、直しても勝敗は変わらない。仕様018。 */
export interface Script {
  readonly place: Place;
  readonly season: Season;
  readonly night?: true;
  /** 画面の隅に出す、時間と場所。年齢は付けない。 */
  readonly when: string;
  readonly lines: readonly Line[];
  /** 選択肢と一緒に出す、問いかけ。 */
  readonly ask: string;
  /** 賭けた後に起きること。どの道を選んでいても合うように書く。 */
  readonly better: string;
  readonly worse: string;
}
