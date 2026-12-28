import {
  type Choice,
  type LifeCatalog,
  type LifeGoal,
  LIFE_PILLARS,
  type Path,
} from '../life-catalog/types.ts';
import type { Action } from '../match/action.ts';
import { loveProspect } from '../match/match.ts';
import { findScene, isAvailable, pick } from '../match/scenes.ts';
import type { MatchView } from '../match/view.ts';
import { TOPICS } from '../minigame/topics.ts';
import { LOVE_REWARDS, type LoveChoice } from '../romance/bond.ts';
import { MILESTONES, type Random } from '../shared/types.ts';
import type { Personality } from './personality.ts';

/** 大きいほど、性格に合う道へ選択が集まる（仮）。 */
const FOCUS = 1.2;
const GOAL_PILLAR = 0.6;
const GOAL_SKILL = 0.8;
/** 見込みが明るいときほど、賭けやすくする（仮）。 */
const BOLDER = { faint: -0.15, fair: 0, bright: 0.2 } as const;
/** 5歳と65歳で、賭ける気持ちにかける大きさ（仮）。 */
const YOUNG = 0.1;
const LAST = 2;

/** 「止める」で、目標からずれる時間（仮、ミリ秒）。 */
const MISS = { from: 60, to: 700 } as const;
/** 「覚える」で、3問のうち、1問ごとに正しく答える割合（仮）。 */
const REMEMBERS = 0.8;
/** 「見つける」で、答えを見つけるまでの時間（仮、ミリ秒）。 */
const FINDS = { from: 1300, to: 4200 } as const;

const between = (
  { from, to }: { readonly from: number; readonly to: number },
  random: Random,
) => Math.round(from + random() * (to - from));

/** 人が遊んだときと同じ単位の記録。 */
const playMinigame = (topic: string, random: Random): number => {
  const kind = TOPICS.find(({ name }) => name === topic)?.kind;
  if (kind === 'memory') {
    return [0, 1, 2].filter(() => random() < REMEMBERS).length;
  }
  return -between(kind === 'find' ? FINDS : MISS, random);
};

const weightedPick = <T>(
  items: readonly T[],
  scoreOf: (item: T) => number,
  random: Random,
): T => {
  const weights = items.map((item) => Math.exp(FOCUS * scoreOf(item)));
  let rest = random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => (rest -= weight) < 0);
  return items[index] ?? pick(items, random);
};

/** その道で起きそうなことを、性格の好みと自分の目標で見積もる。 */
const attraction = (
  way: Path,
  personality: Personality,
  goal: LifeGoal | undefined,
): number => {
  const total = way.aftermaths.reduce(
    (sum, { pillars }) =>
      sum +
      LIFE_PILLARS.reduce((inner, pillar) => {
        const wish = goal?.pillar === pillar ? GOAL_PILLAR : 0;
        return (
          inner + (pillars[pillar] ?? 0) * (personality.likes[pillar] + wish)
        );
      }, 0),
    0,
  );
  const skill = goal && way.grows.includes(goal.skill) ? GOAL_SKILL : 0;
  return total / way.aftermaths.length + skill;
};

/** 恋の場面で、その選び方にどれだけ気持ちが向くか。 */
const loveAppeal = (
  option: LoveChoice,
  { me, records, age }: MatchView,
  catalog: LifeCatalog,
  { likes }: Personality,
): number => {
  // 仲を深めるのは、後で告白するため。遅い年齢ほど、待つ意味がない。
  if (option === 'deepen') return age < 45 ? 1.4 * likes.love : 0;
  const hope =
    option === 'confess' ? loveProspect(me, records, catalog) / 10 : 1;
  return LIFE_PILLARS.reduce(
    (sum, pillar) =>
      sum + (LOVE_REWARDS[option][pillar] ?? 0) * likes[pillar] * hope,
    0,
  );
};

/** 本人に見えることだけを使って、次にすることを決める。待つときは null。 */
export function decide(
  view: MatchView,
  catalog: LifeCatalog,
  personality: Personality,
  random: Random,
): Action | null {
  const { task, me } = view;
  switch (task.kind) {
    case 'chooseGoal': {
      const goals = catalog.goals.filter(({ id }) =>
        me.goalCandidates.includes(id),
      );
      const goal = weightedPick(
        goals,
        ({ pillar }) => personality.likes[pillar],
        random,
      );
      return { kind: 'chooseGoal', goalId: goal.id };
    }
    case 'chooseScene': {
      const goal = catalog.goals.find(({ id }) => id === me.goalId);
      const choices = findScene(catalog, task.sceneId).choices.filter(
        (choice) => isAvailable(choice, me, view.support),
      );
      const score = (choice: Choice) =>
        attraction(choice, personality, goal) +
        (choice.claim ? personality.claim : 0) +
        (choice.yields ? personality.yield : 0);
      return {
        kind: 'choose',
        choiceId: weightedPick(choices, score, random).id,
      };
    }
    case 'reconsider':
      return {
        kind: 'reconsider',
        answer: random() < personality.compete ? 'compete' : 'yield',
      };
    case 'gamble': {
      // 若いうちは、後のために残しておく。
      const lived = MILESTONES.indexOf(view.age) / (MILESTONES.length - 1);
      const nerve = personality.gamble + BOLDER[task.outlook];
      const gambles = random() < nerve * (YOUNG + (LAST - YOUNG) * lived);
      return { kind: 'gamble', gambles };
    }
    case 'cheer':
      return { kind: 'cheer', cheers: random() < personality.cheer };
    case 'love':
      return {
        kind: 'love',
        choice: weightedPick(
          task.options,
          (option) => loveAppeal(option, view, catalog, personality),
          random,
        ),
      };
    case 'cheerLove': {
      const [target = null] = task.confessors;
      return {
        kind: 'cheerLove',
        for: random() < personality.cheer ? target : null,
      };
    }
    case 'playMinigame':
      return {
        kind: 'play',
        score: playMinigame(view.contest?.topic ?? '', random),
      };
    case 'askForHelp': {
      const [first] = [...task.candidates].sort(
        (a, b) => Number(b.owesMe) - Number(a.owesMe),
      );
      const asks = first !== undefined && random() < personality.ask;
      return { kind: 'askForHelp', to: asks ? first.id : null };
    }
    case 'answerRequests': {
      const [request] = [...task.requests].sort(
        (a, b) => Number(b.iOwe) - Number(a.iOwe),
      );
      if (!request) return null;
      const helps = random() < personality.help && request.canHelp;
      return {
        kind: 'answer',
        from: request.from,
        answer: helps ? 'help' : 'refuse',
      };
    }
    default:
      return null;
  }
}
