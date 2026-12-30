import type { LifeCatalog } from '../domain/life-catalog/types.ts';
import { findScene } from '../domain/match/scenes.ts';
import type { LifeRecord } from '../domain/match/match-state.ts';
import type { MatchView } from '../domain/match/view.ts';
import {
  type Milestone,
  MILESTONES,
  type SiblingId,
} from '../domain/shared/types.ts';

/**
 * 画面に次に見せること。対戦は先に進んでいることがあるので、
 * まだ見ていないことを、起きた順に1つずつ見せる。仕様018。
 */
export type Beat =
  /** 年月がたつ。0は誕生。 */
  | { readonly kind: 'years'; readonly from: number; readonly to: Milestone }
  /** 会話を見る。ownerは番の人で、家族の場面ではnull。 */
  | {
      readonly kind: 'talk';
      readonly sceneId: string;
      readonly owner: SiblingId | null;
    }
  /** 家族の場面で、全員の選択を同時に公開する。 */
  | { readonly kind: 'reveal'; readonly records: readonly number[] }
  /** 番の人が、自分の答えを口にする。 */
  | { readonly kind: 'answer'; readonly record: number }
  /** 1人の結果。ゆずったことがあれば、一緒に見せる。 */
  | { readonly kind: 'result'; readonly records: readonly number[] }
  /** ほかの人の恋の、小さな進みぐあい。まとめて見せる。 */
  | { readonly kind: 'loves'; readonly records: readonly number[] }
  /** 助けたこと、立ち直ったことなど。 */
  | { readonly kind: 'event'; readonly record: number }
  /** 節目の終わりに、順位を発表する。仕様029。 */
  | { readonly kind: 'standing'; readonly age: Milestone }
  /** 見せることは終わり、本人がすることか、待つことがある。 */
  | { readonly kind: 'now' };

/** どこまで見たか。端末に保存できるよう、ただのデータで持つ。 */
export interface Progress {
  readonly age: number;
  readonly done: readonly string[];
}

export const nothingSeen: Progress = { age: 0, done: [] };

const talkKey = (age: number, sceneId: string, owner: SiblingId | null) =>
  `talk:${age}:${sceneId}:${owner ?? ''}`;

/** 1つの見せ場が終わったことを表す印。 */
const keysOf = (beat: Beat, age: number): string[] => {
  switch (beat.kind) {
    case 'talk':
      return [talkKey(age, beat.sceneId, beat.owner)];
    case 'reveal':
      return beat.records.map((i) => `reveal:${i}`);
    case 'answer':
      return [`answer:${beat.record}`];
    case 'result':
    case 'loves':
      return beat.records.map((i) => `record:${i}`);
    case 'event':
      return [`record:${beat.record}`];
    case 'standing':
      return [`standing:${beat.age}`];
    default:
      return [];
  }
};

export function finishBeat(progress: Progress, beat: Beat): Progress {
  return {
    age: beat.kind === 'years' ? beat.to : progress.age,
    done: [...progress.done, ...keysOf(beat, progress.age)],
  };
}

/** 自分のことか、恋の大きな節目なら、1人ずつ見せる。 */
const isBigLove = (record: LifeRecord, me: SiblingId): boolean =>
  record.type !== 'loved' ||
  record.sibling === me ||
  record.choice === 'confess' ||
  record.choice === 'marry';

/** 出来事か試練が続けて始まるだけなら、止まったことは別に見せない。進路は、右の欄でわかる。仕様032、035。 */
export const isQuiet = (record: LifeRecord): boolean =>
  record.type === 'headed' ||
  (record.type === 'landed' &&
    (record.kind === 'event' || record.kind === 'family' || !!record.goal) &&
    !record.used &&
    !record.served &&
    record.met.length === 0);

export function nextBeat(
  view: MatchView,
  { age, done }: Progress,
  catalog: LifeCatalog,
): Beat {
  const seen = new Set(done);
  const { records, turn, task } = view;
  const pending = [...records.keys()].filter((i) => {
    const record = records[i];
    return !seen.has(`record:${i}`) && record && !isQuiet(record);
  });
  /** 次の節目へ進む前に、今の節目の順位を発表する。誕生の後にはない。 */
  const grow = (to: Milestone): Beat | null => {
    if (age >= to) return null;
    const ended = MILESTONES.find((each) => each === age);
    return ended && view.standings.length > 0 && !seen.has(`standing:${age}`)
      ? { kind: 'standing', age: ended }
      : { kind: 'years', from: age, to };
  };
  const talk = (sceneId: string, owner: SiblingId | null): Beat | null =>
    seen.has(talkKey(age, sceneId, owner))
      ? null
      : { kind: 'talk', sceneId, owner };

  const [first] = pending;
  if (first === undefined) {
    // 始めの進路を選び終えて、ほかの人を待っている間は、まだ生まれたばかり。
    const isBorn =
      ['chooseSpot', 'chooseScene'].includes(task.kind) ||
      view.onMap ||
      turn ||
      view.contest ||
      records.some(({ type }) => type !== 'headed');
    if (!isBorn) return { kind: 'now' };
    const growing = grow(view.age);
    if (growing) return growing;
    const sceneId =
      turn?.sceneId ?? (task.kind === 'chooseScene' ? task.sceneId : null);
    return (
      (sceneId === null ? null : talk(sceneId, turn?.sibling ?? null)) ?? {
        kind: 'now',
      }
    );
  }

  const record = records[first];
  if (!record) return { kind: 'now' };
  const growing = grow(record.milestone);
  if (growing) return growing;

  const chose = records.findIndex(
    ({ type, sibling }, i) =>
      i >= first && type === 'chose' && sibling === record.sibling,
  );
  const result = records[chose];
  const isResult =
    (record.type === 'chose' || record.type === 'yielded') &&
    result?.type === 'chose';
  if (!isResult) {
    if (isBigLove(record, view.me.id)) return { kind: 'event', record: first };
    const loves = pending.filter((i) => {
      const other = records[i];
      return (
        other?.type === 'loved' &&
        other.milestone === record.milestone &&
        !isBigLove(other, view.me.id)
      );
    });
    return { kind: 'loves', records: loves };
  }

  const { sceneId, sibling } = result;
  if (findScene(catalog, sceneId).family) {
    const revealed = pending.filter((i) => {
      const other = records[i];
      return other?.type === 'chose' && other.sceneId === sceneId;
    });
    if (revealed.some((i) => !seen.has(`reveal:${i}`))) {
      return { kind: 'reveal', records: revealed };
    }
  } else {
    const talking = talk(sceneId, sibling);
    if (talking) return talking;
    if (!seen.has(`answer:${chose}`)) return { kind: 'answer', record: chose };
  }
  return {
    kind: 'result',
    records: first === chose ? [chose] : [first, chose],
  };
}

/** いない間に過ぎた年は、見せずに飛ばす。今の年齢のことからは見せる。 */
export function catchUp(progress: Progress, view: MatchView): Progress {
  const past = view.records.flatMap(({ milestone }, i) =>
    milestone < view.age ? [`reveal:${i}`, `answer:${i}`, `record:${i}`] : [],
  );
  const ages = MILESTONES.filter((age) => age < view.age);
  const announced = ages.map((age) => `standing:${age}`);
  return {
    age: Math.max(progress.age, past.length > 0 ? (ages.at(-1) ?? 0) : 0),
    done: [...new Set([...progress.done, ...past, ...announced])],
  };
}

/** 1年ずつ見せる時間。長い年月でも、全部で8秒に収める。 */
const YEARS = { each: 900, total: 8000 } as const;

export interface Year {
  readonly age: number;
  readonly milliseconds: number;
}

export const yearsBetween = (from: number, to: number): Year[] => {
  const count = to - from;
  const milliseconds = Math.min(YEARS.each, Math.floor(YEARS.total / count));
  return Array.from({ length: count }, (_, i) => ({
    age: from + i + 1,
    milliseconds,
  }));
};
