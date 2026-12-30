import { DIE } from '../match/board.ts';
import {
  HAND,
  isForOther,
  isForWalk,
  type Play,
  type WalkPlay,
} from '../match/cards.ts';
import { priceOf } from '../match/price.ts';
import type { Effort } from '../match/effort.ts';
import {
  type Choice,
  type LifeCatalog,
  type LifeGoal,
  LIFE_PILLARS,
  type LifePillar,
  type Path,
} from '../life-catalog/types.ts';
import type { Action } from '../match/action.ts';
import { loveProspect, reachableFrom } from '../match/match.ts';
import { findScene, isAvailable, pick } from '../match/scenes.ts';
import type { Spot } from '../match/spots.ts';
import type { MatchView } from '../match/view.ts';
import { TOPICS } from '../minigame/topics.ts';
import { LOVE_REWARDS, type LoveChoice } from '../romance/bond.ts';
import { type Random, type SiblingId } from '../shared/types.ts';
import type { Personality } from './personality.ts';

/** 大きいほど、性格に合う道へ選択が集まる（仮）。 */
const FOCUS = 1.2;
const GOAL_PILLAR = 0.6;
const GOAL_SKILL = 0.8;
/** 今年がんばる柱に合う道、前の続き、きょうだいに会えることの、うれしさ（仮）。 */
const FOCUS_PILLAR = 0.8;
const FOLLOW_UP = 1;
const MEETING = 0.8;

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
  personality: Pick<Personality, 'likes'>,
  goal: LifeGoal | undefined,
  focus: LifePillar | null = null,
): number => {
  const price = priceOf(way);
  const total = way.aftermaths.reduce(
    (sum, { pillars }) =>
      sum +
      LIFE_PILLARS.reduce((inner, pillar) => {
        const wish =
          (goal?.pillar === pillar ? GOAL_PILLAR : 0) +
          (focus === pillar ? FOCUS_PILLAR : 0);
        return (
          inner +
          ((pillars[pillar] ?? 0) + (price[pillar] ?? 0)) *
            (personality.likes[pillar] + wish)
        );
      }, 0),
    0,
  );
  const skill = goal && way.grows.includes(goal.skill) ? GOAL_SKILL : 0;
  return total / way.aftermaths.length + skill;
};

/** 四択のないマスの、うれしさ（仮）。柱が動くものは、好みで決まる。仕様032。 */
const SQUARE_APPEAL = { item: 2, study: 2, happening: 0.4 } as const;

/** そのマスに止まりたい気持ち。 */
const spotAppeal = (
  { kind, sceneId, follows, meets }: Spot,
  view: MatchView,
  catalog: LifeCatalog,
  personality: Personality,
): number => {
  const { me } = view;
  const goal = catalog.goals.find(({ id }) => id === me.goalId);
  const meeting = meets.length > 0 ? MEETING * personality.likes.siblings : 0;
  if (sceneId !== undefined) {
    const ways = findScene(catalog, sceneId)
      .choices.filter((choice) => isAvailable(choice, me, view.support))
      .map((choice) => attraction(choice, personality, goal, me.focus));
    return Math.max(...ways) + (follows ? FOLLOW_UP : 0) + meeting;
  }
  if (kind === 'item' || kind === 'study' || kind === 'happening') {
    return SQUARE_APPEAL[kind] + meeting;
  }
  const pillar = kind === 'pay' ? 'money' : 'freeTime';
  const wish =
    (goal?.pillar === pillar ? GOAL_PILLAR : 0) +
    (me.focus === pillar ? FOCUS_PILLAR : 0) +
    (view.trend === pillar ? 1 : 0);
  return personality.likes[pillar] + wish + meeting;
};

/** 番の始めに使うアイテムを選ぶ。使わないならnull。 */
const walkWith = (
  view: MatchView,
  catalog: LifeCatalog,
  personality: Personality,
  random: Random,
): WalkPlay | null => {
  const { task, me, board, others } = view;
  const cards = me.hand.filter(isForWalk);
  if (task.kind !== 'chooseSpot' || cards.length === 0) return null;
  if (me.hand.length < HAND.max && random() >= PLAYS) return null;
  switch (pick(cards, random)) {
    case 'twin':
      return { card: 'twin' };
    case 'swap':
      return { card: 'swap', to: pick(others, random).id };
    default: {
      const bestOf = (value: number) =>
        Math.max(
          ...reachableFrom(task.spots, board.squares[me.id] ?? 0, value).map(
            (spot) => spotAppeal(spot, view, catalog, personality),
          ),
        );
      const [value = 1] = Array.from({ length: DIE }, (_, i) => i + 1).sort(
        (a, b) => bestOf(b) - bestOf(a),
      );
      return { card: 'aim', value };
    }
  }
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

/** 好みに偏りのない見方。 */
const EVEN = {
  likes: { work: 1, money: 1, love: 1, siblings: 1, freeTime: 1 },
};
/** アイテムを使う割合（仮）。手札がいっぱいなら、もったいないので使う。 */
const PLAYS = 0.4;

/** ほかの人に使うアイテムを選ぶ。家族思いはエール、負けず嫌いはちゃっかりを好む。 */
const cardFor = (
  { me }: MatchView,
  targets: readonly SiblingId[],
  { yield: warmth, claim }: Personality,
  random: Random,
): Play | null => {
  const cards = me.hand.filter(isForOther);
  if (cards.length === 0 || targets.length === 0) return null;
  if (me.hand.length < HAND.max && random() >= PLAYS) return null;
  const card = weightedPick(
    cards,
    (each) => (each === 'yell' ? warmth : each === 'steal' ? claim : 0),
    random,
  );
  return { card, to: pick(targets, random) };
};

/** 全力で挑むかと、付けるアイテムを決める。 */
export function exertion(
  view: MatchView,
  choice: Path,
  personality: Personality,
  random: Random,
): { readonly effort: Effort; readonly play?: Play } {
  const { me, others, turn } = view;
  const skill = choice.helpfulSkill ? me.skills[choice.helpfulSkill] : 0;
  const isBold = random() < personality.bold * (0.5 + 0.3 * skill);
  const effort = isBold ? 'all' : 'steady';
  if (isBold && me.hand.includes('charm')) {
    return { effort, play: { card: 'charm' } };
  }
  const targets = turn ? [] : others.map(({ id }) => id);
  const play = cardFor(view, targets, personality, random);
  return { effort, ...(play && { play }) };
}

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
    case 'chooseFocus': {
      const goal = catalog.goals.find(({ id }) => id === me.goalId);
      const pillar = weightedPick(
        task.options,
        (option) =>
          personality.likes[option] +
          (goal?.pillar === option ? GOAL_PILLAR : 0),
        random,
      );
      return { kind: 'chooseFocus', pillar };
    }
    case 'chooseSpot': {
      if (task.reachable.length === 0) {
        const use = walkWith(view, catalog, personality, random);
        return { kind: 'roll', ...(use && { use }) };
      }
      const spot = weightedPick(
        task.reachable,
        (each) => spotAppeal(each, view, catalog, personality),
        random,
      );
      return { kind: 'go', square: spot.square };
    }
    case 'chooseScene': {
      const goal = catalog.goals.find(({ id }) => id === me.goalId);
      const choices = findScene(catalog, task.sceneId).choices.filter(
        (choice) => isAvailable(choice, me, view.support),
      );
      const score = (choice: Choice) =>
        attraction(choice, personality, goal, me.focus) +
        (choice.claim ? personality.claim : 0) +
        (choice.yields ? personality.yield : 0);
      const choice = weightedPick(choices, score, random);
      return {
        kind: 'choose',
        choiceId: choice.id,
        ...exertion(view, choice, personality, random),
      };
    }
    case 'read': {
      // ほかの人の得意や目標は見えないので、だれにでもよさそうな道から読む。
      const { choices } = findScene(catalog, task.sceneId);
      const guess = weightedPick(
        choices.filter(({ requires }) => !requires),
        (choice) => attraction(choice, EVEN, undefined),
        random,
      );
      const play = cardFor(view, [task.sibling], personality, random);
      return { kind: 'read', choiceId: guess.id, ...(play && { play }) };
    }
    case 'reconsider':
      return {
        kind: 'reconsider',
        answer: random() < personality.compete ? 'compete' : 'yield',
      };
    case 'upheaval':
      return {
        kind: 'side',
        side: random() < personality.join ? 'join' : 'slip',
      };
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
      if (asks) return { kind: 'askForHelp', to: first.id };
      // 頼らないときは、立ち直りたい柱のほうが大事なら、自分で立て直す。
      const { pillar, spare } = task;
      const { likes } = personality;
      return spare && likes[pillar] >= likes[spare]
        ? { kind: 'standAlone' }
        : { kind: 'askForHelp', to: null };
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
