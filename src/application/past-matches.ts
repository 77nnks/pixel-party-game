import type { Avatar } from '../domain/avatar/index.ts';
import {
  type LifeReview,
  reviewLives,
} from '../domain/life-review/life-review.ts';
import type { LifePillars } from '../domain/life-catalog/types.ts';
import type { LifeRecord } from '../domain/match/match-state.ts';
import type { EntrustedChoice } from '../domain/room/room.ts';
import { MILESTONES, type SiblingId } from '../domain/shared/types.ts';
import { describeRecord } from './describe-record.ts';
import { pathName } from './life-paths.ts';
import type { LifeResult } from './results.ts';

const VERSION = 1;
/** 端末に残す対戦の数（仮）。古いものから消える。 */
const KEEPS = 10;

export interface Chapter {
  readonly age: number;
  readonly text: string;
}

export interface PastLife {
  readonly isMe: boolean;
  readonly avatar: Avatar;
  readonly rank: number;
  readonly total: number;
  readonly pillars: LifePillars;
  /** 進路の名前。前の版の記録では、秘密の目標。 */
  readonly goal: string;
  /** 進んだ段階。前の版の記録にはない。 */
  readonly stage?: number;
  readonly goalPoints: number;
  readonly nickname: string;
  readonly type: LifeReview['type'];
  readonly highlights: readonly Chapter[];
  readonly story: readonly Chapter[];
}

/** 終わった対戦の記録。場面の文章が後で変わっても読めるよう、言葉で残す。 */
export interface PastMatch {
  readonly version: typeof VERSION;
  /** 順位の順に並べる。 */
  readonly lives: readonly PastLife[];
}

export function pastMatchOf(
  results: readonly (LifeResult & { readonly avatar: Avatar })[],
  records: readonly LifeRecord[],
  me: SiblingId,
  entrusted: readonly EntrustedChoice[] = [],
): PastMatch {
  const nameOf = (id: string) =>
    results.find((life) => life.id === id)?.name ?? '';
  const chapter = (record: LifeRecord): Chapter => ({
    age: record.milestone,
    text: describeRecord(record, nameOf),
  });
  /** 四択も事件もなかった年は、止まったマスを残す。 */
  const storyOf = (id: SiblingId) => {
    const lived = records.filter(
      (record) =>
        (record.sibling === id || record.type === 'upheaval') &&
        // 試練は、夢が進んだものだけを残す。
        (record.type !== 'tried' || (record.succeeded && !record.encore)),
    );
    const told = lived.filter(({ type }) => type !== 'landed');
    const quiet = MILESTONES.filter(
      (age) => !told.some(({ milestone }) => milestone === age),
    );
    return lived.filter(
      (record) => record.type !== 'landed' || quiet.includes(record.milestone),
    );
  };
  const reviews = reviewLives(
    records,
    results.map(({ id }) => id),
    entrusted,
  );
  const lives = results.map((life, i): PastLife => {
    const review = reviews[i];
    if (!review) throw new Error('評価がありません');
    return {
      isMe: life.id === me,
      avatar: life.avatar,
      rank: life.rank,
      total: life.total,
      pillars: life.pillars,
      goal: pathName(life.path),
      stage: life.path.stage,
      goalPoints: life.dream,
      nickname: review.nickname,
      type: review.type,
      highlights: review.highlights.map(chapter),
      // 大事件は、全員の人生に残す。
      story: storyOf(life.id).map(chapter),
    };
  });
  return { version: VERSION, lives: lives.sort((a, b) => a.rank - b.rank) };
}

/** 新しい対戦を先頭に足す。 */
export const addMatch = (
  matches: readonly PastMatch[],
  match: PastMatch,
): PastMatch[] => [match, ...matches].slice(0, KEEPS);

export const removeMatch = (
  matches: readonly PastMatch[],
  at: number,
): PastMatch[] => matches.filter((_, i) => i !== at);

const isMatch = (value: unknown): value is PastMatch =>
  typeof value === 'object' &&
  value !== null &&
  'version' in value &&
  value.version === VERSION &&
  'lives' in value &&
  Array.isArray(value.lives);

/** 端末に残した文字から読む。読めないものは、ないものとして扱う。 */
export function readMatches(text: string | null): PastMatch[] {
  try {
    const saved: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(saved) ? saved.filter(isMatch) : [];
  } catch {
    return [];
  }
}
