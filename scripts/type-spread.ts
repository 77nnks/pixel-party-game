/**
 * コンピューターどうしの対戦で、人生のタイプの偏りを調べる。
 * 使い方: npx tsx scripts/type-spread.ts [回数]
 */
import { decide } from '../src/domain/computer/computer.ts';
import { PERSONALITIES } from '../src/domain/computer/personality.ts';
import { lifeCatalog } from '../src/domain/life-catalog/catalog.ts';
import { choiceAxes } from '../src/domain/life-catalog/choice-axes.ts';
import { reviewLives } from '../src/domain/life-review/life-review.ts';
import { act } from '../src/domain/match/action.ts';
import { startMatch } from '../src/domain/match/match.ts';
import { viewFor } from '../src/domain/match/view.ts';
import { seededRandom } from '../src/domain/shared/seeded-random.ts';

const matches = Number(process.argv[2] ?? 2000);
const random = seededRandom(8);
const context = { catalog: lifeCatalog, random };
const types: Record<string, number> = {};
const marks: Record<string, number> = {};
let allSame = 0;
for (let match = 0; match < matches; match += 1) {
  const players = PERSONALITIES.filter((_, i) => i !== match % 4);
  let state = startMatch(
    {
      lifeLength: 'short',
      siblings: players.map(({ id, name }) => ({ id, name })),
    },
    context,
  );
  while (state.phase.kind !== 'finished') {
    for (const player of players) {
      const view = viewFor(state, player.id);
      const action = decide(view, lifeCatalog, player, random);
      if (action) state = act(state, player.id, action, context);
    }
  }
  const reviews = reviewLives(
    state.records,
    players.map(({ id }) => id),
  );
  for (const { type } of reviews) types[type.id] = (types[type.id] ?? 0) + 1;
  if (new Set(reviews.map(({ type }) => type.id)).size === 1) allSame += 1;
  for (const record of state.records) {
    if (record.type !== 'chose') continue;
    for (const mark of choiceAxes[record.sceneId]?.[record.choiceId] ?? []) {
      if (mark) marks[mark] = (marks[mark] ?? 0) + 1;
    }
  }
}
const lives = matches * 3;
for (const [id, count] of Object.entries(types).sort((a, b) => b[1] - a[1])) {
  console.log(`${id}: ${((100 * count) / lives).toFixed(1)}%`);
}
console.log(
  '1人の一生で数えた印:',
  Object.fromEntries(
    Object.entries(marks).map(([mark, count]) => [
      mark,
      (count / lives).toFixed(2),
    ]),
  ),
);
console.log(`全員が同じタイプ: ${((100 * allSame) / matches).toFixed(1)}%`);
