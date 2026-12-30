import { rankByHappiness } from '../domain/match/happiness.ts';
import type { Standing } from '../domain/match/match-state.ts';
import type { MatchView } from '../domain/match/view.ts';
import type { Milestone, SiblingId } from '../domain/shared/types.ts';
import { isQuiet, type Progress } from './playback.ts';

type Standings = Pick<MatchView, 'order' | 'standings'>;

export interface StandingRow {
  readonly id: SiblingId;
  readonly points: number;
  /** 全員が同じ点のときはnull。 */
  readonly rank: number | null;
}

const rowsOf = (
  order: readonly SiblingId[],
  { points }: Standing,
): StandingRow[] => {
  const totals = order.map((id) => points[id] ?? 0);
  const ranks = rankByHappiness(totals);
  const isEven = new Set(totals).size === 1;
  return order.map((id, i) => ({
    id,
    points: totals[i] ?? 0,
    rank: isEven ? null : (ranks[i] ?? null),
  }));
};

/** 見終わったところまでの、点と順位。先の結果は混ぜない。仕様029。 */
export function standingsNow(
  { order, standings, records }: Standings & Pick<MatchView, 'records'>,
  { done }: Progress,
): StandingRow[] {
  const seen = new Set(done);
  let count = 0;
  for (const record of records) {
    // 別に見せない記録は、見終わったものとして数える。
    if (!isQuiet(record) && !seen.has(`record:${count}`)) break;
    count += 1;
  }
  const now = standings.findLast(({ records }) => records <= count);
  return now ? rowsOf(order, now) : [];
}

export interface AnnouncedRow extends StandingRow {
  /** この節目で動いた点。 */
  readonly gain: number;
  /** 前の発表から上がった順位。下がったときは負の数。 */
  readonly climbed: number;
}

export interface Announcement {
  readonly headline: string;
  readonly rows: readonly AnnouncedRow[];
}

/** 節目の終わりの順位を、順位の順に並べる。点が残っていなければnull。 */
export function announceStandings(
  { order, standings }: Standings,
  age: Milestone,
  nameOf: (id: SiblingId) => string,
): Announcement | null {
  const now = standings.findLast((each) => each.age <= age);
  if (!now) return null;
  const before = rowsOf(
    order,
    standings.findLast((each) => each.age < age) ?? standings[0] ?? now,
  );
  const rows = rowsOf(order, now)
    .map((row, i): AnnouncedRow => {
      const old = before[i];
      return {
        ...row,
        gain: row.points - (old?.points ?? row.points),
        climbed: old?.rank && row.rank ? old.rank - row.rank : 0,
      };
    })
    .sort((a, b) => b.points - a.points);
  return { headline: headlineOf(rows, before, nameOf), rows };
}

const headlineOf = (
  rows: readonly AnnouncedRow[],
  before: readonly StandingRow[],
  nameOf: (id: SiblingId) => string,
): string => {
  const leaders = rows.filter(({ rank }) => rank === 1);
  const [first] = leaders;
  if (!first) return '全員が同じ点。勝負はこれから！';
  const names = leaders.map(({ id }) => nameOf(id)).join('と');
  if (leaders.length > 1) return `${names}が、1位で並んだ！`;
  const led = before.filter(({ rank }) => rank === 1);
  const wasFirst = led.length === 1 && led[0]?.id === first.id;
  return wasFirst
    ? `${names}が、1位を守った！ 2位とは${first.points - (rows[1]?.points ?? 0)}点差。`
    : `${names}が、1位におどり出た！`;
};
