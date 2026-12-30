/**
 * コンピューターどうしの対戦を繰り返し、勝ちやすさの偏りを調べる。
 * 使い方: npx tsx scripts/simulate.ts [回数] [short|normal|long]
 */
import { decide, exertion } from '../src/domain/computer/computer.ts';
import {
  PERSONALITIES,
  type Personality,
} from '../src/domain/computer/personality.ts';
import { lifeCatalog } from '../src/domain/life-catalog/catalog.ts';
import {
  LIFE_PILLARS,
  type LifeLength,
  type Path,
} from '../src/domain/life-catalog/types.ts';
import { act, type Action } from '../src/domain/match/action.ts';
import {
  changePillar,
  rankByHappiness,
  scoreLife,
} from '../src/domain/match/happiness.ts';
import { priceOf } from '../src/domain/match/price.ts';
import { startMatch } from '../src/domain/match/match.ts';
import type { MatchState } from '../src/domain/match/match-state.ts';
import { findScene, isAvailable, pick } from '../src/domain/match/scenes.ts';
import { type MatchView, viewFor } from '../src/domain/match/view.ts';
import { seededRandom } from '../src/domain/shared/seeded-random.ts';
import type { Random } from '../src/domain/shared/types.ts';

const LENGTH = (process.argv[3] ?? 'short') as LifeLength;

type Player = Personality | 'random' | 'planner';

const wander = (view: MatchView, random: Random): Action | null => {
  const { task, me } = view;
  if (task.kind === 'chooseScene') {
    const { choices } = findScene(lifeCatalog, task.sceneId);
    const open = choices.filter((c) => isAvailable(c, me, view.support));
    const choice = pick(open, random);
    const calm = PERSONALITIES[3];
    return {
      kind: 'choose',
      choiceId: choice.id,
      ...(calm && exertion(view, choice, calm, random)),
      effort: random() < 0.5 ? 'all' : 'steady',
    };
  }
  if (task.kind === 'choosePath') {
    return {
      kind: 'choosePath',
      goal: task.current ?? pick(task.options, random),
    };
  }
  if (task.kind === 'chooseSpot') {
    return task.reachable.length === 0
      ? { kind: 'roll' }
      : {
          kind: 'go',
          square: (
            task.reachable.find(({ goal }) => goal) ??
            pick(task.reachable, random)
          ).square,
        };
  }
  const even = PERSONALITIES[3];
  return even ? decide(view, lifeCatalog, even, random) : null;
};

/** 自分に見えることだけで、点がいちばん増えそうな道を選ぶ。 */
const plan = (view: MatchView, random: Random): Action | null => {
  const { task, me } = view;
  if (task.kind !== 'chooseScene') {
    const calm = PERSONALITIES[3];
    return calm ? decide(view, lifeCatalog, calm, random) : null;
  }
  const value = (way: Path) => {
    const helpful = way.helpfulSkill ? me.skills[way.helpfulSkill] : 0;
    const price = priceOf(way);
    let sum = 0;
    let weights = 0;
    for (const { tone, pillars: changes } of way.aftermaths) {
      const weight = tone === 'good' ? 1 + helpful : 1;
      let pillars = me.pillars;
      for (const pillar of LIFE_PILLARS) {
        pillars = changePillar(
          pillars,
          pillar,
          (changes[pillar] ?? 0) + (price[pillar] ?? 0),
        );
      }
      weights += weight;
      sum += weight * scoreLife(pillars, 0).total;
    }
    const grows = me.path && way.grows.includes(me.path.skill) ? 1.5 : 0;
    return sum / weights + grows;
  };
  const [best] = findScene(lifeCatalog, task.sceneId)
    .choices.filter((c) => isAvailable(c, me, view.support))
    .sort((a, b) => value(b) - value(a));
  const calm = PERSONALITIES[3];
  return best && calm
    ? {
        kind: 'choose',
        choiceId: best.id,
        ...exertion(view, best, calm, random),
      }
    : null;
};

const totals = (state: MatchState) =>
  state.siblings.map(({ pillars, path }) =>
    scoreLife(pillars, path?.stage ?? 0),
  );

function play(players: readonly Player[], random: Random) {
  const context = { catalog: lifeCatalog, random };
  let state = startMatch(
    {
      lifeLength: LENGTH,
      siblings: players.map((_, i) => ({ id: `${i}`, name: `${i}` })),
    },
    context,
  );
  let before65: number[] = [];
  while (state.phase.kind !== 'finished') {
    players.forEach((player, i) => {
      for (;;) {
        const view = viewFor(state, `${i}`);
        const action =
          player === 'random'
            ? wander(view, random)
            : player === 'planner'
              ? plan(view, random)
              : decide(view, lifeCatalog, player, random);
        if (!action) return;
        const age = state.milestoneIndex;
        state = act(state, `${i}`, action, context);
        if (age === 6 && state.milestoneIndex === 7) {
          before65 = totals(state).map(({ total }) => total);
        }
      }
    });
  }
  return { state, before65, scores: totals(state) };
}

const games = Number(process.argv[2] ?? 10000);
const random = seededRandom(20261229);
const rate = (n: number, of: number) => `${((100 * n) / of).toFixed(1)}%`;

const wins: Record<string, number> = {};
const seats: Record<string, number> = {};
const stages: Record<string, number> = {};
const byDream: Record<
  string,
  { seats: number; wins: number; dream: number; money: number }
> = {};
const trials = { tried: 0, succeeded: 0 };
const events: Record<string, number> = {};
let comebacks = 0;
let behind = 0;
let related = 0;
const spread: number[] = [];
for (let game = 0; game < games; game += 1) {
  const players = [...PERSONALITIES]
    .sort(() => random() - 0.5)
    .slice(0, 3) as Personality[];
  const { state, before65, scores } = play(players, random);
  const ranks = rankByHappiness(scores.map(({ total }) => total));
  const winners = ranks.filter((rank) => rank === 1).length;
  players.forEach(({ name }, i) => {
    seats[name] = (seats[name] ?? 0) + 1;
    if (ranks[i] === 1) wins[name] = (wins[name] ?? 0) + 1 / winners;
    const { path, pillars } = state.siblings[i] ?? {};
    const stage = path?.stage ?? 0;
    stages[stage] = (stages[stage] ?? 0) + 1;
    const dream = (byDream[path?.dream ?? ''] ??= {
      seats: 0,
      wins: 0,
      dream: 0,
      money: 0,
    });
    dream.seats += 1;
    dream.wins += ranks[i] === 1 ? 1 / winners : 0;
    dream.dream += scores[i]?.dream ?? 0;
    dream.money += pillars?.money ?? 0;
    if (before65[i] === Math.min(...before65)) {
      behind += 1;
      if (ranks[i] === 1) comebacks += 1;
    }
  });
  const counted = new Set<string>();
  for (const record of state.records) {
    const { type } = record;
    if (record.type === 'tried') {
      trials.tried += 1;
      if (record.succeeded) trials.succeeded += 1;
    }
    events[type] = (events[type] ?? 0) + 1;
    if (['yielded', 'helped', 'refused'].includes(type)) counted.add(type);
  }
  if (counted.size > 0) related += 1;
  const all = scores.map(({ total }) => total);
  spread.push(Math.max(...all) - Math.min(...all));
}
console.log(`性格ごとの勝つ割合（3人、${LENGTH}、${games}回）`);
for (const [name, count] of Object.entries(wins)) {
  console.log(`  ${name}: ${rate(count, seats[name] ?? 1)}`);
}
console.log(`45歳の後に最下位だった人が1位: ${rate(comebacks, games)}`, behind);
console.log('夢の段階:', stages);
console.log(`試練の成功: ${rate(trials.succeeded, trials.tried)}`);
for (const [id, { seats, wins, dream, money }] of Object.entries(byDream)) {
  console.log(
    `  ${id}: 勝つ割合 ${rate(wins, seats)}、夢の点 ${(dream / seats).toFixed(1)}、お金 ${(money / seats).toFixed(1)}（${seats}人）`,
  );
}
console.log(`ゆずる、助ける、断るが1回以上: ${rate(related, games)}`);
console.log('1回あたりの出来事:');
for (const [type, count] of Object.entries(events)) {
  console.log(`  ${type}: ${(count / games).toFixed(2)}`);
}
console.log(
  '1位と最下位の差の平均:',
  (spread.reduce((a, b) => a + b, 0) / games).toFixed(1),
);

let thoughtful = 0;
for (let game = 0; game < games; game += 1) {
  const { scores } = play(['planner', 'random'], random);
  const [a = 0, b = 0] = scores.map(({ total }) => total);
  thoughtful += a > b ? 1 : a === b ? 0.5 : 0;
}
console.log(`考えて選ぶ人が無作為に勝つ割合: ${rate(thoughtful, games)}`);
