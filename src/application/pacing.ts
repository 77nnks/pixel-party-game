import type { MatchView } from '../domain/match/view.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import type { Beat } from './playback.ts';

const SECOND = 1000;
/** 家族の場面の会話が、押さなくても進むまで（仮）。 */
const TALK = 8 * SECOND;
/** 1人分の答えや結果が、押さなくても進むまで（仮）。仕様012。 */
const RESULT = 5 * SECOND;
/** 全員分を並べて見せるときは、読む量が多いので長くする（仮）。 */
const LIST = 12 * SECOND;
/** 節目の順位の発表が、押さなくても進むまで（仮）。仕様029。 */
const STANDING = 8 * SECOND;
/** ひとりで遊ぶとき、ほかの人が止まったマスを見せる時間（仮）。仕様032。 */
const MOVE = 2 * SECOND;
/** 番の人が押さないとき、会話が進むまで（仮）。 */
const OWNER = 60 * SECOND;

/** 見せ場を、だれが次へ進めるか。 */
export interface Pacing {
  /** 自分だけか、全員がそろって押すか、番の人か。 */
  readonly lead: 'me' | 'everyone' | 'owner';
  /** 文章を出し終えてから、押さなくても進むまでの時間。nullは、押すまで進まない。 */
  readonly after: number | null;
}

/** presentは、今つながっている人。ひとりで遊ぶときはnull。仕様012、018。 */
export function pacingOf(
  beat: Beat,
  view: MatchView,
  present: readonly SiblingId[] | null,
): Pacing {
  const record = beat.kind === 'event' ? view.records[beat.record] : undefined;
  if (!present) {
    // ほかの人が進むところは、待たせないように、押さなくても進む。
    const isMove =
      (record?.type === 'landed' || record?.type === 'tried') &&
      record.sibling !== view.me.id;
    return { lead: 'me', after: isMove ? MOVE : null };
  }
  switch (beat.kind) {
    case 'talk': {
      const { owner, sceneId } = beat;
      if (owner === null) return { lead: 'everyone', after: TALK };
      if (owner === view.me.id) return { lead: 'me', after: OWNER };
      const isLive =
        view.turn?.sibling === owner &&
        view.turn.sceneId === sceneId &&
        present.includes(owner);
      return isLive
        ? { lead: 'owner', after: null }
        : { lead: 'me', after: TALK };
    }
    case 'reveal':
    case 'loves':
      return { lead: 'everyone', after: LIST };
    case 'standing':
      return { lead: 'everyone', after: STANDING };
    case 'event': {
      const type = record?.type;
      const isList = type === 'contested' || type === 'upheaval';
      return { lead: 'everyone', after: isList ? LIST : RESULT };
    }
    case 'answer':
    case 'result':
      return { lead: 'everyone', after: RESULT };
    // 年月の場面は自分で進み、選ぶ時間は部屋が数える。
    case 'years':
    case 'now':
      return { lead: 'me', after: null };
  }
}

/** 見せ場を見分ける値。どの端末でも同じになる。 */
export const beatKey = (age: number, beat: Beat): string => {
  switch (beat.kind) {
    case 'talk':
      return `${age}:talk:${beat.sceneId}:${beat.owner ?? ''}`;
    case 'answer':
    case 'event':
      return `${age}:${beat.kind}:${beat.record}`;
    case 'reveal':
    case 'result':
      return `${age}:${beat.kind}:${beat.records.join()}`;
    // 恋の進みぐあいは、本人には1人ずつ見せるので、まとめ方が人によって違う。
    case 'loves':
    case 'standing':
    case 'years':
    case 'now':
      return `${age}:${beat.kind}`;
  }
};
