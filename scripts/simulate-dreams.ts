/**
 * 同じ性格の3人が、ちがう夢へまっすぐ進む対戦を繰り返し、夢ごとの勝ちやすさを調べる。
 * 使い方: npx tsx scripts/simulate-dreams.ts [回数] [short|normal|long]
 */
import { PERSONALITIES } from '../src/domain/computer/personality.ts';
import { lifeCatalog } from '../src/domain/life-catalog/catalog.ts';
import type { LifeLength } from '../src/domain/life-catalog/types.ts';
import { scoreLife } from '../src/domain/match/happiness.ts';
import { pick } from '../src/domain/match/scenes.ts';
import { seededRandom } from '../src/domain/shared/seeded-random.ts';
import { headingFor, playMatch } from '../tests/computer-match.ts';

const games = Number(process.argv[2] ?? 3000);
const length = (process.argv[3] ?? 'short') as LifeLength;
const random = seededRandom(20261230);

const tally: Record<
  string,
  { seats: number; wins: number; stage: number; money: number; total: number }
> = {};
for (let game = 0; game < games; game += 1) {
  const personality = pick(PERSONALITIES, random);
  const chosen = [...lifeCatalog.dreams]
    .map((dream) => ({ dream, key: random() }))
    .sort((a, b) => a.key - b.key)
    .slice(0, 3)
    .map(({ dream }) => dream.id);
  const end = playMatch(
    chosen.map((dream) => headingFor(dream, personality, dream)),
    game,
    length,
  ).at(-1);
  if (!end) continue;
  const totals = end.siblings.map(
    ({ pillars, path }) => scoreLife(pillars, path?.stage ?? 0).total,
  );
  const best = Math.max(...totals);
  const winners = totals.filter((total) => total === best).length;
  end.siblings.forEach(({ id, path, pillars }, i) => {
    const each = (tally[id] ??= {
      seats: 0,
      wins: 0,
      stage: 0,
      money: 0,
      total: 0,
    });
    each.seats += 1;
    each.wins += totals[i] === best ? 1 / winners : 0;
    each.stage += path?.stage ?? 0;
    each.money += pillars.money;
    each.total += totals[i] ?? 0;
  });
}
console.log(`夢ごとの勝つ割合（3人、${length}、${games}回）`);
for (const [id, { seats, wins, stage, money, total }] of Object.entries(
  tally,
).sort(([, a], [, b]) => b.wins / b.seats - a.wins / a.seats)) {
  const mean = (sum: number) => (sum / seats).toFixed(1);
  console.log(
    `  ${id}: ${((100 * wins) / seats).toFixed(1)}%、段階 ${mean(stage)}、お金 ${mean(money)}、点 ${mean(total)}（${seats}人）`,
  );
}
