/**
 * 同じ性格の3人が、ちがう夢へまっすぐ進む対戦を繰り返し、夢ごとの勝ちやすさを調べる。
 * 使い方: npx tsx scripts/simulate-dreams.ts [回数] [short|normal|long]
 */
import type { LifeLength } from '../src/domain/life-catalog/types.ts';
import { surveyDreams } from '../tests/computer-match.ts';

const games = Number(process.argv[2] ?? 3000);
const length = (process.argv[3] ?? 'short') as LifeLength;
console.log(`夢ごとの勝つ割合（3人、${length}、${games}回）`);
for (const [id, { seats, wins, stage, money, total }] of Object.entries(
  surveyDreams(games, length),
).sort(([, a], [, b]) => b.wins / b.seats - a.wins / a.seats)) {
  const mean = (sum: number) => (sum / seats).toFixed(1);
  console.log(
    `  ${id}: ${((100 * wins) / seats).toFixed(1)}%、段階 ${mean(stage)}、お金 ${mean(money)}、点 ${mean(total)}（${seats}人）`,
  );
}
