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
import { progressOf } from '../src/domain/match/goal-progress.ts';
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
  if (task.kind === 'chooseFocus') {
    return { kind: 'chooseFocus', pillar: pick(task.options, random) };
  }
  if (task.kind === 'chooseSpot') {
    return task.reachable.length === 0
      ? { kind: 'roll' }
      : { kind: 'go', sceneId: pick(task.reachable, random).sceneId };
  }
  if (task.kind === 'chooseGoal') {
    return { kind: 'chooseGoal', goalId: pick(me.goalCandidates, random) };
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
  const goal = lifeCatalog.goals.find(({ id }) => id === me.goalId);
  if (!goal) return null;
  const value = (way: Path) => {
    const helpful = way.helpfulSkill ? me.skills[way.helpfulSkill] : 0;
    const skills = { ...me.skills };
    for (const skill of way.grows) skills[skill] += 1;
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
      const near =
        Math.min(1, pillars[goal.pillar] / goal.pillarLevel[LENGTH]) +
        Math.min(1, skills[goal.skill] / goal.skillLevel[LENGTH]);
      weights += weight;
      sum += weight * (scoreLife(pillars, 'little').total + 7.5 * near);
    }
    return sum / weights;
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
  state.siblings.map((sibling) => {
    const goal = lifeCatalog.goals.find(({ id }) => id === sibling.goalId);
    if (!goal) throw new Error('目標がありません');
    const progress = progressOf(goal, sibling, state.lifeLength);
    return { progress, ...scoreLife(sibling.pillars, progress) };
  });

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
const progress: Record<string, number> = {};
const byGoal: Record<string, number[]> = {};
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
    const p = scores[i]?.progress ?? '';
    progress[p] = (progress[p] ?? 0) + 1;
    const g = state.siblings[i]?.goalId ?? '';
    (byGoal[g] ??= []).push(p === 'achieved' ? 1 : 0);
    if (before65[i] === Math.min(...before65)) {
      behind += 1;
      if (ranks[i] === 1) comebacks += 1;
    }
  });
  const counted = new Set<string>();
  for (const { type } of state.records) {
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
console.log('目標:', progress);
for (const [goal, list] of Object.entries(byGoal)) {
  console.log(
    `  ${goal}: かなった ${rate(
      list.reduce((a, b) => a + b, 0),
      list.length,
    )}（${list.length}人）`,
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
