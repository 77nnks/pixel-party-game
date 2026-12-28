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
  /** 賭けの結果、助けたこと、立ち直ったことなど。 */
  | { readonly kind: 'event'; readonly record: number }
  /** 見せることは終わり、本人がすることか、待つことがある。 */
  | { readonly kind: 'now' };

/** どこまで見たか。端末に保存できるよう、ただのデータで持つ。 */
export interface Progress {
  readonly age: number;
  readonly done: readonly string[];
  /** 最後に結果を見た人。 */
  readonly focus: SiblingId | null;
}

export const nothingSeen: Progress = { age: 0, done: [], focus: null };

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
    default:
      return [];
  }
};

export function finishBeat(
  progress: Progress,
  beat: Beat,
  view: MatchView,
): Progress {
  const last = beat.kind === 'result' ? beat.records.at(-1) : undefined;
  return {
    age: beat.kind === 'years' ? beat.to : progress.age,
    done: [...progress.done, ...keysOf(beat, progress.age)],
    focus:
      last === undefined
        ? progress.focus
        : (view.records[last]?.sibling ?? null),
  };
}

/** 自分のことか、恋の大きな節目なら、1人ずつ見せる。 */
const isBigLove = (record: LifeRecord, me: SiblingId): boolean =>
  record.type !== 'loved' ||
  record.sibling === me ||
  record.choice === 'confess' ||
  record.choice === 'marry';

/** 結果を見た人が賭けていたら、ほかの人の結果より先に、その続きを見せる。 */
const followUp = (
  { records }: MatchView,
  pending: readonly number[],
  focus: SiblingId | null,
): number | undefined => {
  const next = pending.find((i) => {
    const type = records[i]?.type;
    return (
      records[i]?.sibling === focus && (type === 'gambled' || type === 'chose')
    );
  });
  return next !== undefined && records[next]?.type === 'gambled'
    ? next
    : undefined;
};

export function nextBeat(
  view: MatchView,
  { age, done, focus }: Progress,
  catalog: LifeCatalog,
): Beat {
  const seen = new Set(done);
  const { records, turn, task } = view;
  const pending = [...records.keys()].filter((i) => !seen.has(`record:${i}`));
  const grow = (to: Milestone): Beat | null =>
    age < to ? { kind: 'years', from: age, to } : null;
  const talk = (sceneId: string, owner: SiblingId | null): Beat | null =>
    seen.has(talkKey(age, sceneId, owner))
      ? null
      : { kind: 'talk', sceneId, owner };

  const follow = followUp(view, pending, focus);
  if (follow !== undefined) return { kind: 'event', record: follow };
  const lingering = view.gambler !== null && view.gambler === focus;
  const [first] = pending;
  const isOldResult = pending.some(
    (i) => records[i]?.type === 'chose' && records[i].sibling === focus,
  );
  if (first === undefined || (lingering && !isOldResult)) {
    // 目標を選び終えて、ほかの人を待っている間は、まだ生まれたばかり。
    const isBorn = task.kind === 'chooseScene' || turn || records.length > 0;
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
  const before = MILESTONES.findLast((age) => age < view.age) ?? 0;
  return {
    age: Math.max(progress.age, past.length > 0 ? before : 0),
    done: [...new Set([...progress.done, ...past])],
    focus: progress.focus,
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
