import { decide, exertion } from '../src/domain/computer/computer.ts';
import {
  type Personality,
  type PersonalityId,
  PERSONALITIES,
} from '../src/domain/computer/personality.ts';
import { lifeCatalog } from '../src/domain/life-catalog/catalog.ts';
import {
  LIFE_PILLARS,
  type LifeLength,
  type Path,
} from '../src/domain/life-catalog/types.ts';
import { type Action, act } from '../src/domain/match/action.ts';
import {
  changePillar,
  pillarPoints,
  scoreLife,
} from '../src/domain/match/happiness.ts';
import { priceOf } from '../src/domain/match/price.ts';
import { startMatch } from '../src/domain/match/match.ts';
import { findScene, isAvailable, pick } from '../src/domain/match/scenes.ts';
import type { LastMatch, MatchState } from '../src/domain/match/match-state.ts';
import { type MatchView, viewFor } from '../src/domain/match/view.ts';
import { seededRandom } from '../src/domain/shared/seeded-random.ts';
import type { Random } from '../src/domain/shared/types.ts';

export const personalityOf = (id: PersonalityId): Personality => {
  const found = PERSONALITIES.find((each) => each.id === id);
  if (!found) throw new Error(id);
  return found;
};
const EASYGOING = personalityOf('easygoing');

type Decide = (view: MatchView, random: Random) => Action | null;

export interface Player {
  readonly id: string;
  readonly decide: Decide;
}

/** 始めから決めた夢へ、まっすぐ進む人。 */
export const headingFor = (
  dream: string,
  personality: Personality,
  id: string,
): Player => {
  const skill = lifeCatalog.dreams.find((each) => each.id === dream)?.skill;
  return {
    id,
    decide: (view, random) =>
      view.task.kind === 'choosePath'
        ? { kind: 'choosePath', goal: (view.age < 18 ? skill : dream) ?? '' }
        : decide(view, lifeCatalog, personality, random),
  };
};

/** 進路と性格に合わせて、考えて選ぶ人。 */
export const thinker = (
  personality: Personality,
  id: string = personality.id,
): Player => ({
  id,
  decide: (view, random) => decide(view, lifeCatalog, personality, random),
});

/** 幸せ点と進路の得意がいちばん伸びそうな道を、毎回計算して選ぶ人。 */
export const planner = (id = '計算'): Player => ({
  id,
  decide: (view, random) => {
    const { task, me, support } = view;
    if (task.kind !== 'chooseScene') {
      return decide(view, lifeCatalog, EASYGOING, random);
    }
    const gainOf = (way: Path) => {
      const skill = way.helpfulSkill ? me.skills[way.helpfulSkill] : 0;
      const price = priceOf(way);
      const chances = way.aftermaths.map(({ tone, pillars }) => ({
        weight: tone === 'good' ? 1 + skill : 1,
        gain: LIFE_PILLARS.reduce((sum, pillar) => {
          const change = (pillars[pillar] ?? 0) + (price[pillar] ?? 0);
          const after = changePillar(me.pillars, pillar, change)[pillar];
          return sum + pillarPoints(after) - pillarPoints(me.pillars[pillar]);
        }, 0),
      }));
      const whole = chances.reduce((sum, { weight }) => sum + weight, 0);
      const gain = chances.reduce((sum, c) => sum + c.weight * c.gain, 0);
      return (
        gain / whole + (me.path && way.grows.includes(me.path.skill) ? 1.5 : 0)
      );
    };
    const [best] = findScene(lifeCatalog, task.sceneId)
      .choices.filter((choice) => isAvailable(choice, me, support))
      .sort((a, b) => gainOf(b) - gainOf(a));
    return best
      ? {
          kind: 'choose',
          choiceId: best.id,
          ...exertion(view, best, EASYGOING, random),
        }
      : null;
  },
});

/** 四択と道を、無作為に選ぶ人。目的地に届くときは止まる。ミニゲームは、ふつうに遊ぶ。 */
export const wanderer = (id = '無作為'): Player => ({
  id,
  decide: (view, random) => {
    const { task, me, support } = view;
    const coin = random() < 0.5;
    switch (task.kind) {
      case 'choosePath':
        return {
          kind: 'choosePath',
          goal: task.current ?? pick(task.options, random),
        };
      case 'chooseSpot':
        return task.reachable.length === 0
          ? { kind: 'roll' }
          : {
              kind: 'go',
              square: (
                task.reachable.find(({ goal }) => goal) ??
                pick(task.reachable, random)
              ).square,
            };
      case 'chooseScene': {
        const open = findScene(lifeCatalog, task.sceneId).choices.filter(
          (choice) => isAvailable(choice, me, support),
        );
        const choice = pick(open, random);
        return {
          kind: 'choose',
          choiceId: choice.id,
          ...exertion(view, choice, EASYGOING, random),
          effort: coin ? 'all' : 'steady',
        };
      }
      case 'reconsider':
        return { kind: 'reconsider', answer: coin ? 'compete' : 'yield' };
      case 'love':
        return { kind: 'love', choice: pick(task.options, random) };
      default:
        return decide(view, lifeCatalog, EASYGOING, random);
    }
  },
});

/** コンピューターだけで最後まで進め、途中の状態をすべて返す。 */
export function playMatch(
  players: readonly Player[],
  seed: number,
  lifeLength: LifeLength = 'short',
  previous?: LastMatch,
): MatchState[] {
  const random = seededRandom(seed);
  const context = { catalog: lifeCatalog, random };
  let state = startMatch(
    {
      lifeLength,
      siblings: players.map(({ id }) => ({ id, name: id })),
      ...(previous && { previous }),
    },
    context,
  );
  const states = [state];
  while (state.phase.kind !== 'finished') {
    const before = state;
    for (const { id, decide: decideNext } of players) {
      const action = decideNext(viewFor(state, id), random);
      if (!action) continue;
      state = act(state, id, action, context);
      states.push(state);
    }
    if (state === before) throw new Error(`進まない: ${state.phase.kind}`);
  }
  return states;
}

export const lastOf = (states: readonly MatchState[]): MatchState => {
  const last = states.at(-1);
  if (!last) throw new Error('状態がありません');
  return last;
};

export interface DreamTally {
  readonly seats: number;
  readonly wins: number;
  readonly stage: number;
  readonly money: number;
  readonly total: number;
}

/** 同じ性格の3人が、ちがう夢へまっすぐ進む対戦を繰り返し、夢ごとに数える。1位が並んだら、勝ちを分ける。 */
export function surveyDreams(
  games: number,
  lifeLength: LifeLength = 'short',
): Record<string, DreamTally> {
  const random = seededRandom(20261230);
  const tally: Record<string, DreamTally> = {};
  for (let game = 0; game < games; game += 1) {
    const personality = pick(PERSONALITIES, random);
    const chosen = [...lifeCatalog.dreams]
      .map(({ id }) => ({ id, key: random() }))
      .sort((a, b) => a.key - b.key)
      .slice(0, 3)
      .map(({ id }) => id);
    const players = chosen.map((dream) =>
      headingFor(dream, personality, dream),
    );
    const { siblings } = lastOf(playMatch(players, game, lifeLength));
    const totals = siblings.map(
      ({ pillars, path }) => scoreLife(pillars, path?.stage ?? 0).total,
    );
    const best = Math.max(...totals);
    const winners = totals.filter((total) => total === best).length;
    siblings.forEach(({ id, path, pillars }, i) => {
      const total = totals[i] ?? 0;
      const each = tally[id];
      tally[id] = {
        seats: (each?.seats ?? 0) + 1,
        wins: (each?.wins ?? 0) + (total === best ? 1 / winners : 0),
        stage: (each?.stage ?? 0) + (path?.stage ?? 0),
        money: (each?.money ?? 0) + pillars.money,
        total: (each?.total ?? 0) + total,
      };
    });
  }
  return tally;
}
