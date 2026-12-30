import {
  type Character,
  type Happening,
  LIFE_PILLARS,
  type LifeCatalog,
  type LifeLength,
  type LifePillar,
  type LifePillars,
  type Path,
  SKILLS,
  type Skill,
  type Skills,
  type SquareKind,
} from '../life-catalog/types.ts';
import {
  awaited,
  type Contest,
  NO_RECORD,
  record,
  startContest,
} from '../minigame/contest.ts';
import { chooseTopic } from '../minigame/topics.ts';
import { easeOf, kindOf, passMark } from '../minigame/trial.ts';
import {
  type Milestone,
  MILESTONES,
  type Ranking,
  type SiblingId,
} from '../shared/types.ts';
import {
  answerConfessions,
  type Bond,
  compatibility,
  encounter,
  LOVE_REWARDS,
  type LoveChoice,
  loveOptions,
  prospectOf,
  ROMANCE,
} from '../romance/bond.ts';
import {
  type Card,
  CARD_EFFECT,
  draw,
  HAND,
  isForOther,
  isForWalk,
  type Play,
  type WalkPlay,
} from './cards.ts';
import {
  ALL_OUT,
  centralPillar,
  type Effort,
  failChance,
  wheelOf,
} from './effort.ts';
import { priceOf } from './price.ts';
import { type Spot, spotsFor } from './spots.ts';
import {
  DIE,
  entranceOf,
  HOME,
  type Landing,
  landingsOf,
  rollDie,
} from './board.ts';
import {
  advance,
  currentChoice,
  challengeOf,
  dreamOf,
  headFor,
  isAtTop,
  pathOptions,
} from './life-path.ts';
import { salaryOf } from './salary.ts';
import { changePillar, scoreLife } from './happiness.ts';
import { standingAt } from './standing.ts';
import { isSuccess, planUpheavals, upheavalChanges } from './upheaval.ts';
import {
  askableSiblings,
  recoverByOutsider,
  settleRequest,
  movedPillars,
  recoverAlone,
  sparePillar,
} from './help.ts';
import {
  type Answer,
  type Gratitude,
  type LastMatch,
  type LifeRecord,
  type MatchContext,
  type MatchState,
  type Occasion,
  type PhaseOf,
  type Played,
  type Reconsideration,
  RuleViolation,
  type Sibling,
  type Side,
  type Trouble,
} from './match-state.ts';
import {
  findChoice,
  findScene,
  isAvailable,
  pick,
  pickAftermath,
} from './scenes.ts';

/** 家族の行事がある節目（仮）。回数は仕様009。 */
const FAMILY_EVENTS: Readonly<Record<LifeLength, readonly Milestone[]>> = {
  short: [10, 65],
  normal: [10, 30, 65],
  long: [5, 10, 30, 65],
};
/** 始めの柱の段階（仮）。 */
const STARTING_LEVEL = 2;
/** 全員がゆずり合ったときに、きょうだい仲が深まる量（仮）。 */
const MUTUAL_YIELD = 1;
/** 追い風の柱が、余分に上がる量（仮）。 */
const TREND = 1;
/** 自分の店に、きょうだいが来たときに上がるお金（仮）。仕様035。 */
const CUSTOM = 1;
/** 店を開いたといえる段階（仮）。 */
const OPENED = 3;
/** 同じマスで会った人の、きょうだい仲が上がる量（仮）。仕様028。 */
const MEETING = 1;
/** 読みが当たった人に起きること（仮）。 */
const READ_REWARD = { siblings: 1 } as const;

export interface MatchSetup {
  readonly lifeLength: LifeLength;
  readonly siblings: readonly {
    readonly id: SiblingId;
    readonly name: string;
  }[];
  /** 直前の対戦。同じ家族と、同じ場面が続かないようにする。 */
  readonly previous?: LastMatch | undefined;
}

/** 次の対戦に伝えること。 */
export const lastMatchOf = (state: MatchState): LastMatch => ({
  familyId: state.familyId,
  scenes: state.dealtScenes,
});

export const milestoneOf = (state: MatchState): Milestone => {
  const milestone = MILESTONES[state.milestoneIndex];
  if (milestone === undefined) throw new RuleViolation('節目がありません');
  return milestone;
};

const STARTING_PILLARS: LifePillars = {
  work: STARTING_LEVEL,
  money: STARTING_LEVEL,
  love: STARTING_LEVEL,
  siblings: STARTING_LEVEL,
  freeTime: STARTING_LEVEL,
};

export function startMatch(
  setup: MatchSetup,
  context: MatchContext,
): MatchState {
  const { catalog, random } = context;
  const count = setup.siblings.length;
  if (count < 2 || count > 4) {
    throw new RuleViolation('きょうだいは2人から4人です');
  }
  if (new Set(setup.siblings.map(({ id }) => id)).size !== count) {
    throw new RuleViolation('きょうだいの識別子が重複しています');
  }
  const { previous } = setup;
  const others = catalog.families.filter(({ id }) => id !== previous?.familyId);
  const family = pick(others.length > 0 ? others : catalog.families, random);
  const skills = Object.fromEntries(
    SKILLS.map((skill) => [skill, family.startingSkills[skill] ?? 0]),
  ) as Skills;

  const siblings = setup.siblings.map(({ id, name }) => ({
    id,
    name,
    path: null,
    skills,
    pillars: STARTING_PILLARS,
    memories: [],
    hand: [],
    bond: null,
    pastLoves: [],
  }));

  const born: MatchState = {
    lifeLength: setup.lifeLength,
    familyId: family.id,
    siblings,
    milestoneIndex: 0,
    round: 0,
    upcoming: [],
    turnRounds: 0,
    support: 0,
    gratitudes: [],
    trend: null,
    dealtScenes: [],
    seenBefore: previous?.scenes ?? [],
    records: [],
    standings: [standingAt(siblings, MILESTONES[0], 0)],
    upheavals: planUpheavals(catalog, setup.lifeLength, random),
    phase: { kind: 'finished' },
  };
  return enterMilestone(born, 0, context);
}

const siblingOf = (state: MatchState, id: SiblingId): Sibling => {
  const sibling = state.siblings.find((candidate) => candidate.id === id);
  if (!sibling) throw new RuleViolation(`きょうだいがいません: ${id}`);
  return sibling;
};

function phaseOf<K extends MatchState['phase']['kind']>(
  state: MatchState,
  kind: K,
): PhaseOf<K> {
  if (state.phase.kind !== kind) {
    throw new RuleViolation(`今はできません: ${state.phase.kind}`);
  }
  return state.phase as PhaseOf<K>;
}

const once = (answers: object, id: SiblingId) => {
  if (Object.hasOwn(answers, id)) throw new RuleViolation('もう決めています');
};

function enterMilestone(
  state: MatchState,
  milestoneIndex: number,
  context: MatchContext,
): MatchState {
  const milestone = MILESTONES[milestoneIndex];
  if (milestone === undefined) return { ...state, phase: { kind: 'finished' } };

  const family = context.catalog.families.find(
    ({ id }) => id === state.familyId,
  );
  const support = state.support + (family?.support[milestone] ?? 0);
  const { random } = context;
  const siblings = state.siblings.map((sibling) => ({
    ...sibling,
    hand: draw(sibling.hand, random, milestoneIndex === 0 ? HAND.first : 1),
  }));
  const trend =
    milestoneIndex === 0
      ? null
      : pick(
          LIFE_PILLARS.filter((pillar) => pillar !== state.trend),
          random,
        );
  return {
    ...state,
    siblings,
    trend,
    milestoneIndex,
    round: 0,
    support,
    phase: {
      kind: 'choosingPath',
      options: Object.fromEntries(
        siblings.map((sibling) => [
          sibling.id,
          pathOptions(sibling, milestone, context.catalog),
        ]),
      ),
      decided: [],
    },
  };
}

/** 進路を決める。全員が決めると、番が始まる。仕様035。 */
export function choosePath(
  state: MatchState,
  id: SiblingId,
  goal: string,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'choosingPath');
  const { decided } = phase;
  const sibling = siblingOf(state, id);
  const age = milestoneOf(state);
  const { catalog } = context;
  if (decided.includes(id)) throw new RuleViolation('もう決めています');
  if (!phase.options[id]?.includes(goal)) {
    throw new RuleViolation('今は選べない進路です');
  }
  const path = headFor(sibling.path, goal, age, catalog);
  const isNew = currentChoice(sibling.path, age) !== goal;
  const next: MatchState = {
    ...changeSibling(state, id, (lived) => ({ ...lived, path })),
    ...(isNew && {
      records: [
        ...state.records,
        { milestone: age, sibling: id, type: 'headed', path },
      ],
    }),
    phase: { ...phase, decided: [...decided, id] },
  };
  return decided.length + 1 < state.siblings.length
    ? next
    : startRound(next, context);
}

/** 全員に、1回ずつ番を回す。始める人は、回ごとにずれる。 */
function startRound(state: MatchState, context: MatchContext): MatchState {
  const first = state.turnRounds % state.siblings.length;
  const upcoming = [
    ...state.siblings.slice(first),
    ...state.siblings.slice(0, first),
  ].map(({ id }) => id);
  return startTurn(
    { ...state, turnRounds: state.turnRounds + 1, upcoming },
    context,
  );
}

export const openRound = (scenes: SceneRound['scenes']): SceneRound => ({
  scenes,
  choices: {},
  efforts: {},
  plays: {},
  reads: {},
});

/** 次の人に、町のマスを見せる。 */
function startTurn(state: MatchState, context: MatchContext): MatchState {
  const [id, ...upcoming] = state.upcoming;
  if (id === undefined) throw new RuleViolation('次の番がありません');
  const { spots, kinds } = spotsFor(
    context.catalog,
    milestoneOf(state),
    state,
    siblingOf(state, id),
    context.random,
  );
  return {
    ...state,
    upcoming,
    town: kinds,
    phase: { kind: 'choosingSpot', sibling: id, spots, roll: null },
  };
}

/** 自分の番に、サイコロを振る。進むためのアイテムを1つ使える。仕様031、032。 */
export function roll(
  state: MatchState,
  id: SiblingId,
  { random }: MatchContext,
  use?: WalkPlay,
): MatchState {
  const phase = phaseOf(state, 'choosingSpot');
  if (phase.sibling !== id) throw new RuleViolation('ほかの人の番です');
  if (phase.roll !== null) throw new RuleViolation('もう振っています');
  if (!use) {
    return { ...state, phase: { ...phase, roll: rollDie(random) } };
  }
  const held = spend(state, id, use.card);
  switch (use.card) {
    case 'twin': {
      const dice = [rollDie(random), rollDie(random)];
      const sum = dice.reduce((all, each) => all + each, 0);
      return { ...held, phase: { ...phase, roll: sum, dice, used: use } };
    }
    case 'aim':
      if (!Number.isInteger(use.value) || use.value < 1 || use.value > DIE) {
        throw new RuleViolation('サイコロにない目です');
      }
      return { ...held, phase: { ...phase, roll: use.value, used: use } };
    case 'swap': {
      if (use.to === id) throw new RuleViolation('自分とは入れ替われません');
      siblingOf(state, use.to);
      const squares = {
        ...state.squares,
        [id]: squareOf(state, use.to),
        [use.to]: squareOf(state, id),
      };
      const spots = phase.spots.map((spot) => ({
        ...spot,
        meets: state.siblings.flatMap((other) =>
          other.id !== id && squareOf({ squares }, other.id) === spot.square
            ? [other.id]
            : [],
        ),
      }));
      return {
        ...held,
        squares,
        phase: { ...phase, spots, roll: rollDie(random), used: use },
      };
    }
  }
}

export const squareOf = (
  { squares }: Pick<MatchState, 'squares'>,
  id: SiblingId,
): number => squares?.[id] ?? HOME;

export type Reachable = Spot & Pick<Landing, 'path'>;

/** その目で止まれるマス。 */
export const reachableFrom = (
  spots: readonly Spot[],
  from: number,
  rolled: number,
  before?: number,
): Reachable[] =>
  landingsOf(
    spots.map(({ square, follows, calls = false, goal = false }) => ({
      square,
      passable: follows || goal,
      stayable: follows,
      calls,
    })),
    from,
    rolled,
    before,
  ).flatMap(({ square, path }) => {
    const spot = spots.find((each) => each.square === square);
    return spot ? [{ ...spot, path }] : [];
  });

/** 出た目で止まれるマス。振る前は空。 */
export const reachableSpots = (
  state: Pick<MatchState, 'squares'>,
  { sibling, spots, roll: rolled }: Omit<PhaseOf<'choosingSpot'>, 'kind'>,
): Reachable[] =>
  rolled === null ? [] : reachableFrom(spots, squareOf(state, sibling), rolled);

/** 止まるマスを選ぶ。出来事なら場面が始まり、ほかはすぐに効き目が出る。仕様028、032。 */
export function go(
  state: MatchState,
  id: SiblingId,
  square: number,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'choosingSpot');
  if (phase.sibling !== id) throw new RuleViolation('ほかの人の番です');
  if (phase.roll === null) throw new RuleViolation('まだ振っていません');
  const spot = reachableSpots(state, phase).find(
    (each) => each.square === square,
  );
  if (!spot) throw new RuleViolation('行けない場所です');
  const { sceneId, kind, meets, goal } = spot;
  const effect =
    sceneId === undefined && !goal
      ? squareEffect(state, siblingOf(state, id), kind, context)
      : null;
  const { hand } = siblingOf(state, id);
  const met: Changes = { siblings: meets.length > 0 ? MEETING : 0 };
  let next: MatchState = {
    ...state,
    squares: { ...state.squares, [id]: square },
  };
  next = changeSibling(next, id, (sibling) => ({
    ...sibling,
    pillars: addPillars(
      sibling.pillars,
      sumChanges(met, effect?.pillars ?? {}),
    ),
    skills: grow(sibling.skills, effect?.skills ?? []),
    hand: effect?.hand ?? sibling.hand,
  }));
  // 会った人との仲は、おたがいに深まる。
  for (const other of meets) {
    next = changeSibling(next, other, (sibling) => ({
      ...sibling,
      pillars: addPillars(sibling.pillars, { siblings: MEETING }),
    }));
  }
  // 自分の店に来てもらった人は、もうかる。仕様035。
  const served = keepersOf(state, square, id, context);
  for (const keeper of served) {
    next = changeSibling(next, keeper, (sibling) => ({
      ...sibling,
      pillars: addPillars(sibling.pillars, { money: CUSTOM }),
    }));
  }
  const { path } = siblingOf(state, id);
  const card = effect?.hand?.find((each) => !hand.includes(each));
  next = {
    ...next,
    records: [
      ...state.records,
      {
        milestone: milestoneOf(state),
        sibling: id,
        type: 'landed',
        square,
        kind,
        roll: phase.roll,
        ...(phase.used && { used: phase.used }),
        met: meets,
        ...(effect?.happening && {
          text: effect.happening.text,
          lucky: effect.happening.lucky,
        }),
        ...(kind === 'pay' && !goal && path?.dream && { path }),
        ...(served.length > 0 && { served }),
        ...(goal && { goal }),
        ...(card && { card }),
        changes: {
          pillars: movedPillars(
            siblingOf(state, id).pillars,
            siblingOf(next, id).pillars,
          ),
          skills: effect?.skills ?? [],
        },
      },
    ],
  };
  if (goal && path) return startTrial(next, id, context);
  if (sceneId === undefined) return proceed(next, context);
  const scenes =
    kind === 'family'
      ? Object.fromEntries(state.siblings.map((each) => [each.id, sceneId]))
      : { [id]: sceneId };
  return {
    ...next,
    dealtScenes: [...state.dealtScenes, sceneId],
    phase: { kind: 'choosing', ...openRound(scenes) },
  };
}

/** そのマスに店を開いている、ほかのきょうだい。 */
const keepersOf = (
  { siblings }: MatchState,
  square: number,
  visitor: SiblingId,
  { catalog }: MatchContext,
): SiblingId[] =>
  siblings.flatMap(({ id, path }) => {
    const dream = dreamOf(path, catalog);
    const isOpen =
      dream?.keepsShop &&
      (path?.stage ?? 0) >= OPENED &&
      entranceOf(dream.places[1]) === square;
    return isOpen && id !== visitor ? [id] : [];
  });

/** 目的地で、進路の試練に挑む。仕様035。 */
function startTrial(
  state: MatchState,
  id: SiblingId,
  context: MatchContext,
): MatchState {
  const { path, skills } = siblingOf(state, id);
  if (!path) throw new RuleViolation('進路がありません');
  const contest = contestOf(state, [id], context);
  const ease = easeOf(skills[path.skill], path.stage);
  return {
    ...state,
    phase: {
      kind: 'trial',
      sibling: id,
      ...challengeOf(path, context.catalog),
      mark: passMark(kindOf(contest.topic), ease),
      ease,
      contest,
    },
  };
}

/** 試練の結果。失敗しても何も下がらず、得意が育つ。仕様035。 */
function finishTrial(
  state: MatchState,
  { sibling: id, place, trial, mark, contest }: Omit<PhaseOf<'trial'>, 'kind'>,
  context: MatchContext,
): MatchState {
  const before = siblingOf(state, id);
  if (!before.path) throw new RuleViolation('進路がありません');
  const score = contest.scores[id] ?? NO_RECORD;
  const succeeded = score >= mark;
  const encore = succeeded && isAtTop(before.path);
  const age = milestoneOf(state);
  const path = succeeded ? advance(before.path) : before.path;
  const salary = encore
    ? salaryOf(before.path, age, context.catalog, context.random)
    : {};
  const skills = succeeded ? [] : [before.path.skill];
  const next = changeSibling(state, id, (sibling) => ({
    ...sibling,
    path,
    pillars: addPillars(sibling.pillars, salary),
    skills: grow(sibling.skills, skills),
  }));
  return proceed(
    {
      ...next,
      records: [
        ...state.records,
        {
          milestone: age,
          sibling: id,
          type: 'tried',
          place,
          trial,
          topic: contest.topic,
          score,
          mark,
          succeeded,
          path,
          ...(encore && { encore }),
          changes: {
            pillars: movedPillars(before.pillars, siblingOf(next, id).pillars),
            skills,
          },
        },
      ],
    },
    context,
  );
}

/** よいことが起きるハプニングの割合（仮）。 */
const LUCK = 0.6;

/** 四択のないマスに止まると起きること。仕様032。 */
function squareEffect(
  state: MatchState,
  sibling: Sibling,
  kind: SquareKind,
  { catalog, random }: MatchContext,
): {
  readonly pillars?: Changes;
  readonly skills?: readonly Skill[];
  readonly hand?: readonly Card[];
  readonly happening?: Happening;
} {
  const boosted = (changes: Changes) => withBoost(changes, state.trend, TREND);
  switch (kind) {
    case 'item':
      return sibling.hand.length < HAND.max
        ? { hand: draw(sibling.hand, random) }
        : { pillars: boosted({ money: 1 }) };
    case 'pay':
      return {
        pillars: boosted(
          salaryOf(sibling.path, milestoneOf(state), catalog, random),
        ),
      };
    case 'study':
      return { skills: sibling.path ? [sibling.path.skill] : [] };
    case 'happening': {
      const age = milestoneOf(state);
      const lucky = random() < LUCK;
      const candidates = catalog.happenings.filter(
        (each) => each.lucky === lucky && each.from <= age && age <= each.to,
      );
      if (candidates.length === 0) return {};
      const happening = pick(candidates, random);
      return {
        happening,
        pillars: boosted({ [happening.pillar]: lucky ? 1 : -1 }),
      };
    }
    default:
      return { pillars: boosted({ freeTime: 1 }) };
  }
}

/** 次の人の番へ進む。いなければ、次の回か、次の節目へ進む。 */
function proceed(state: MatchState, context: MatchContext): MatchState {
  if (state.upcoming.length > 0) return startTurn(state, context);
  const round = state.round + 1;
  return round < context.catalog.town.turns[state.lifeLength]
    ? startRound({ ...state, round }, context)
    : finishScenes(state, context);
}

/** 場面が終わると、大事件が起きることがある。仕様030。 */
const finishScenes = (state: MatchState, context: MatchContext): MatchState => {
  const age = milestoneOf(state);
  const next = state.upheavals?.find((each) => each.age === age);
  return next
    ? {
        ...state,
        phase: { kind: 'upheaval', upheavalId: next.id, sides: {} },
      }
    : calmDown(state, context);
};

/** 大事件で、力を合わせるか、抜け駆けするかを選ぶ。全員がそろうと公開する。 */
export function takeSide(
  state: MatchState,
  id: SiblingId,
  side: Side,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'upheaval');
  siblingOf(state, id);
  once(phase.sides, id);
  const sides = { ...phase.sides, [id]: side };
  if (state.siblings.some((other) => !Object.hasOwn(sides, other.id))) {
    return { ...state, phase: { ...phase, sides } };
  }
  const { upheavalId } = phase;
  const event = context.catalog.upheavals.find(
    (each) => each.id === upheavalId,
  );
  if (!event) throw new RuleViolation(`大事件がありません: ${upheavalId}`);
  const succeeded = isSuccess(sides);
  const siblings = state.siblings.map((sibling) => ({
    ...sibling,
    pillars: addPillars(
      sibling.pillars,
      upheavalChanges(
        sibling.pillars,
        event.pillar,
        sides[sibling.id] ?? 'join',
        succeeded,
      ),
    ),
  }));
  const changes = Object.fromEntries(
    state.siblings.map((before, i) => [
      before.id,
      movedPillars(before.pillars, siblings[i]?.pillars ?? before.pillars),
    ]),
  );
  return calmDown(
    {
      ...state,
      siblings,
      records: [
        ...state.records,
        {
          milestone: milestoneOf(state),
          sibling: state.siblings[0]?.id ?? id,
          type: 'upheaval',
          upheavalId,
          sides,
          succeeded,
          changes,
        },
      ],
    },
    context,
  );
}

const calmDown = (state: MatchState, context: MatchContext): MatchState =>
  ROMANCE.includes(milestoneOf(state))
    ? startRomance(state, context)
    : endMilestone(state, context);

const endMilestone = (state: MatchState, context: MatchContext): MatchState =>
  FAMILY_EVENTS[state.lifeLength].includes(milestoneOf(state))
    ? holdFamilyEvent(state, context)
    : enterMilestone(state, state.milestoneIndex + 1, context);

/** 縁のない人に、だれかの恋人ではない人との出会いを届ける。 */
const meet = (state: MatchState, context: MatchContext): MatchState =>
  state.siblings.reduce((next, { id }) => {
    const sibling = siblingOf(next, id);
    if (sibling.bond) return next;
    const taken = next.siblings.flatMap(({ bond }) =>
      bond && bond.stage !== 'met' ? [bond.character] : [],
    );
    const last = next.records.findLast(
      (each) => each.type === 'chose' && each.sibling === id,
    );
    const latest =
      last?.type === 'chose'
        ? findChoice(findScene(context.catalog, last.sceneId), last.choiceId)
            .grows
        : [];
    const bond = encounter(
      context.catalog,
      sibling,
      latest,
      taken,
      context.random,
    );
    return changeSibling(next, id, (lived) => ({ ...lived, bond }));
  }, state);

const startRomance = (state: MatchState, context: MatchContext): MatchState => {
  const next = meet(state, context);
  // 出会える人が残っていない人は、選ぶことがない。
  return next.siblings.every(({ bond }) => !bond)
    ? endMilestone(next, context)
    : { ...next, phase: { kind: 'romance', choices: {} } };
};

const lovers = ({ siblings }: MatchState) =>
  siblings.filter(({ bond }) => bond).map(({ id }) => id);

/** 応援できる、告白する人。 */
export const confessorsFor = (
  choices: Readonly<Record<SiblingId, LoveChoice>>,
  id: SiblingId,
): SiblingId[] =>
  Object.keys(choices).filter(
    (other) => other !== id && choices[other] === 'confess',
  );

/** 恋の場面で、することを選ぶ。全員が選ぶまで、だれにも見せない。 */
export function love(
  state: MatchState,
  id: SiblingId,
  choice: LoveChoice,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'romance');
  const { bond } = siblingOf(state, id);
  once(phase.choices, id);
  if (!bond || !loveOptions(bond, milestoneOf(state)).includes(choice)) {
    throw new RuleViolation('今は選べません');
  }
  const choices = { ...phase.choices, [id]: choice };
  if (lovers(state).some((other) => !Object.hasOwn(choices, other))) {
    return { ...state, phase: { ...phase, choices } };
  }
  return Object.values(choices).includes('confess')
    ? { ...state, phase: { kind: 'cheeringLove', choices, cheers: {} } }
    : resolveLove(state, choices, {}, context);
}

/** 告白する人を応援するか、見守る（null）かを決める。 */
export function cheerLove(
  state: MatchState,
  id: SiblingId,
  target: SiblingId | null,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'cheeringLove');
  siblingOf(state, id);
  once(phase.cheers, id);
  const canCheer = (other: SiblingId) => confessorsFor(phase.choices, other);
  if (target !== null && !canCheer(id).includes(target)) {
    throw new RuleViolation('応援する相手がいません');
  }
  const cheers = { ...phase.cheers, [id]: target };
  const waiting = state.siblings.some(
    (other) =>
      canCheer(other.id).length > 0 && !Object.hasOwn(cheers, other.id),
  );
  return waiting
    ? { ...state, phase: { ...phase, cheers } }
    : resolveLove(state, phase.choices, cheers, context);
}

/** 告白の見込み。応援が付くと上がる。 */
export const loveProspect = (
  { id, bond }: Pick<Sibling, 'id' | 'bond'>,
  records: readonly LifeRecord[],
  { characters }: Pick<LifeCatalog, 'characters'>,
  cheers = 0,
): number => {
  const character = characters.find((each) => each.id === bond?.character);
  if (!bond || !character) return 0;
  const choices = records.flatMap((each) =>
    each.type === 'chose' && each.sibling === id ? [each] : [],
  );
  return prospectOf(compatibility(character, choices), bond.closeness, cheers);
};

function resolveLove(
  state: MatchState,
  choices: Readonly<Record<SiblingId, LoveChoice>>,
  cheers: Readonly<Record<SiblingId, SiblingId | null>>,
  context: MatchContext,
): MatchState {
  const cheeredBy = (id: SiblingId) =>
    Object.keys(cheers).filter((other) => cheers[other] === id);
  const characterOf = (id: SiblingId) =>
    context.catalog.characters.find(
      (each) => each.id === siblingOf(state, id).bond?.character,
    );
  const confessors = Object.keys(choices).filter(
    (id) => choices[id] === 'confess',
  );
  const chosenOnes = [
    ...new Set(confessors.map((id) => characterOf(id)?.id)),
  ].map((character) =>
    answerConfessions(
      confessors
        .filter((id) => characterOf(id)?.id === character)
        .map((id) => ({
          sibling: id,
          prospect: loveProspect(
            siblingOf(state, id),
            state.records,
            context.catalog,
            cheeredBy(id).length,
          ),
        })),
      context.random,
    ),
  );

  let next = state;
  for (const { id, bond } of state.siblings) {
    const choice = choices[id];
    const character = characterOf(id);
    if (!choice || !bond || !character) continue;
    const refused = choice === 'confess' && !chosenOnes.includes(id);
    const supporters = cheeredBy(id);
    next = changeSibling(next, id, (sibling) => ({
      ...sibling,
      bond: refused ? null : changeBond(bond, choice),
      pastLoves:
        refused || choice === 'friends'
          ? [...sibling.pastLoves, bond.character]
          : sibling.pastLoves,
      memories: refused
        ? [...new Set([...sibling.memories, HEARTBREAK])]
        : sibling.memories,
      pillars: addPillars(sibling.pillars, refused ? {} : LOVE_REWARDS[choice]),
    }));
    // 応援した人とされた人の、きょうだい仲が深まる。
    for (const helper of supporters) {
      for (const each of [id, helper]) {
        next = changeSibling(next, each, (sibling) => ({
          ...sibling,
          pillars: addPillars(sibling.pillars, { siblings: 1 }),
        }));
      }
    }
    next = {
      ...next,
      records: [
        ...next.records,
        {
          milestone: milestoneOf(state),
          sibling: id,
          type: 'loved',
          character: character.id,
          choice,
          ...(refused ? { refused } : {}),
          cheeredBy: supporters,
          text: loveText(character, choice, refused),
        },
      ],
    };
  }
  // 好きだった人に恋人ができたら、別の出会いを届ける。
  const taken = next.siblings.flatMap(({ bond }) =>
    bond && bond.stage !== 'met' ? [bond.character] : [],
  );
  const freed: MatchState = {
    ...next,
    siblings: next.siblings.map((sibling) =>
      sibling.bond?.stage === 'met' && taken.includes(sibling.bond.character)
        ? {
            ...sibling,
            bond: null,
            pastLoves: [...sibling.pastLoves, sibling.bond.character],
          }
        : sibling,
    ),
  };
  return endMilestone(meet(freed, context), context);
}

/** かなわなかった恋の思い出。後の場面につながる。 */
export const HEARTBREAK = 'かなわなかった恋';

const changeBond = (bond: Bond, choice: LoveChoice): Bond | null => {
  switch (choice) {
    case 'deepen':
      return { ...bond, closeness: bond.closeness + 1 };
    case 'confess':
      return { ...bond, stage: 'lover' };
    case 'marry':
      return { ...bond, stage: 'married' };
    case 'friends':
      return null;
    default:
      return bond;
  }
};

const loveText = (
  character: Character,
  choice: LoveChoice,
  refused: boolean,
): string => {
  const { name } = character;
  switch (choice) {
    case 'deepen':
      return character.deepen;
    case 'confess':
      return refused ? character.no : character.yes;
    case 'marry':
      return character.marry;
    case 'friends':
      return `${name}とは、なんでも話せる友達になった。`;
    case 'together':
      return `${name}と、なんでもない一日をゆっくり過ごした。`;
    case 'gather':
      return `${name}と一緒に、きょうだいを食事に呼んだ。`;
    case 'own':
      return `${name}は「いってらっしゃい」と、送り出してくれた。`;
  }
};

const addPillars = (
  pillars: LifePillars,
  changes: Partial<LifePillars>,
): LifePillars =>
  Object.entries(changes).reduce(
    (all, [pillar, amount]) =>
      changePillar(all, pillar as keyof LifePillars, amount),
    pillars,
  );

/** 年齢に合う題材から、まだ出ていないものを先に選ぶ。 */
const contestOf = (
  state: MatchState,
  players: readonly SiblingId[],
  { random }: MatchContext,
): Contest => {
  const played = state.records.flatMap((each) =>
    each.type === 'contested' || each.type === 'tried' ? [each.topic] : [],
  );
  const { name } = chooseTopic(milestoneOf(state), played, random);
  return startContest(name, players);
};

const holdFamilyEvent = (
  state: MatchState,
  context: MatchContext,
): MatchState => {
  const everyone = state.siblings.map(({ id }) => id);
  const contest = contestOf(state, everyone, context);
  return { ...state, phase: { kind: 'familyEvent', contest } };
};

type SceneRound = Omit<PhaseOf<'choosing'>, 'kind'>;

const chosen = (
  { catalog }: MatchContext,
  { scenes, choices }: Pick<SceneRound, 'scenes' | 'choices'>,
  id: SiblingId,
) => {
  const scene = findScene(catalog, scenes[id] ?? '');
  return { scene, choice: findChoice(scene, choices[id] ?? '') };
};

const roundOf = ({
  scenes,
  choices,
  efforts,
  plays,
  reads,
}: SceneRound): SceneRound => ({
  scenes,
  choices,
  efforts,
  plays,
  reads,
});

/** 番を見ている人。家族の場面では、だれもいない。 */
export const readersOf = (
  { siblings }: Pick<MatchState, 'siblings'>,
  scenes: SceneRound['scenes'],
): SiblingId[] =>
  siblings.map(({ id }) => id).filter((id) => !Object.hasOwn(scenes, id));

/** 持っているアイテムを1つ使う。 */
const spend = (state: MatchState, id: SiblingId, card: Card): MatchState => {
  if (!siblingOf(state, id).hand.includes(card)) {
    throw new RuleViolation('持っていないアイテムです');
  }
  return changeSibling(state, id, (sibling) => ({
    ...sibling,
    hand: sibling.hand.filter((each) => each !== card),
  }));
};

/** アイテムを手札から出す。使えなければ、決まりに合わない。 */
const playCard = (
  state: MatchState,
  id: SiblingId,
  play: Play | undefined,
  targets: readonly SiblingId[],
): MatchState => {
  if (!play) return state;
  const spent = spend(state, id, play.card);
  if (
    isForWalk(play.card) ||
    (isForOther(play.card)
      ? play.to === undefined || !targets.includes(play.to)
      : play.to !== undefined)
  ) {
    throw new RuleViolation('ここでは使えません');
  }
  return spent;
};

export interface Extras {
  readonly effort?: Effort | undefined;
  readonly play?: Play | undefined;
}

export function choose(
  state: MatchState,
  id: SiblingId,
  choiceId: string,
  context: MatchContext,
  { effort = 'steady', play }: Extras = {},
): MatchState {
  const phase = phaseOf(state, 'choosing');
  const sibling = siblingOf(state, id);
  if (!Object.hasOwn(phase.scenes, id)) {
    throw new RuleViolation('ほかの人の番です');
  }
  once(phase.choices, id);
  const round: SceneRound = {
    ...roundOf(phase),
    choices: { ...phase.choices, [id]: choiceId },
    efforts: { ...phase.efforts, [id]: effort },
    plays: play ? { ...phase.plays, [id]: play } : phase.plays,
  };
  if (!isAvailable(chosen(context, round, id).choice, sibling, state.support)) {
    throw new RuleViolation('今は選べない道です');
  }
  const others = Object.keys(phase.scenes).filter((other) => other !== id);
  return settleRound(playCard(state, id, play, others), round, context);
}

/** 番の人が何を選ぶかを、こっそり読む。読まないならnull。仕様024。 */
export function read(
  state: MatchState,
  id: SiblingId,
  choiceId: string | null,
  context: MatchContext,
  play?: Play,
): MatchState {
  const phase = phaseOf(state, 'choosing');
  siblingOf(state, id);
  if (Object.hasOwn(phase.scenes, id)) {
    throw new RuleViolation('自分の番です');
  }
  once(phase.reads, id);
  const owners = Object.keys(phase.scenes);
  if (choiceId !== null) {
    const scene = findScene(
      context.catalog,
      phase.scenes[owners[0] ?? ''] ?? '',
    );
    findChoice(scene, choiceId);
  }
  if (play && !isForOther(play.card)) {
    throw new RuleViolation('ほかの人の番には使えません');
  }
  const round: SceneRound = {
    ...roundOf(phase),
    reads: { ...phase.reads, [id]: choiceId },
    plays: play ? { ...phase.plays, [id]: play } : phase.plays,
  };
  return settleRound(playCard(state, id, play, owners), round, context);
}

/** 選ぶ人と読む人が、全員決めたら公開する。 */
function settleRound(
  state: MatchState,
  round: SceneRound,
  context: MatchContext,
): MatchState {
  const members = Object.keys(round.scenes);
  if (
    members.some((other) => !Object.hasOwn(round.choices, other)) ||
    readersOf(state, round.scenes).some(
      (other) => !Object.hasOwn(round.reads, other),
    )
  ) {
    return { ...state, phase: { kind: 'choosing', ...round } };
  }

  const claimants = state.siblings
    .map(({ id }) => id)
    .filter(
      (other) =>
        members.includes(other) && chosen(context, round, other).choice.claim,
    );
  return claimants.length > state.support
    ? {
        ...state,
        phase: { kind: 'reconsidering', ...round, claimants, answers: {} },
      }
    : reflect(state, round, claimants, [], context);
}

export function reconsider(
  state: MatchState,
  id: SiblingId,
  answer: Reconsideration,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'reconsidering');
  if (!phase.claimants.includes(id)) {
    throw new RuleViolation('家の力を望んでいません');
  }
  once(phase.answers, id);
  const answers = { ...phase.answers, [id]: answer };
  if (phase.claimants.some((other) => !Object.hasOwn(answers, other))) {
    return { ...state, phase: { ...phase, answers } };
  }

  const { claimants } = phase;
  const round = roundOf(phase);
  const contenders = claimants.filter((other) => answers[other] === 'compete');
  if (contenders.length > state.support) {
    return {
      ...state,
      phase: {
        kind: 'showdown',
        ...round,
        claimants,
        contenders,
        contest: contestOf(state, contenders, context),
      },
    };
  }
  const yielders = claimants.filter((other) => answers[other] === 'yield');
  return reflect(state, round, contenders, yielders, context);
}

/** ミニゲームの記録を1人分受け取る。順位が決まると、続きへ進む。 */
export function submitScore(
  state: MatchState,
  id: SiblingId,
  score: number,
  context: MatchContext,
): MatchState {
  const { phase } = state;
  if (
    phase.kind !== 'showdown' &&
    phase.kind !== 'familyEvent' &&
    phase.kind !== 'trial'
  ) {
    throw new RuleViolation(`今はできません: ${phase.kind}`);
  }
  if (!awaited(phase.contest).includes(id)) {
    throw new RuleViolation('今は、記録を出す番ではありません');
  }
  const { contest, ranking } = record(phase.contest, id, score, context.random);
  if (!ranking) return { ...state, phase: { ...phase, contest } };
  if (phase.kind === 'trial') {
    return finishTrial(state, { ...phase, contest }, context);
  }

  const occasion: Occasion = phase.kind === 'showdown' ? 'showdown' : 'family';
  const next: MatchState = {
    ...state,
    records: [
      ...state.records,
      {
        milestone: milestoneOf(state),
        sibling: ranking[0] ?? id,
        type: 'contested',
        occasion,
        topic: contest.topic,
        ranking: ranking.map((each) => ({
          id: each,
          score: contest.scores[each] ?? 0,
          ...(Object.hasOwn(contest.replays, each)
            ? { replayScore: contest.replays[each] }
            : {}),
        })),
      },
    ],
  };
  return phase.kind === 'showdown'
    ? settleShowdown(next, ranking, context)
    : enterMilestone(
        rewardFamilyEvent(next, ranking),
        state.milestoneIndex + 1,
        context,
      );
}

/** 1位はきょうだい仲と自分の時間、間の人は自分の時間が伸びる（仮）。最下位も失わない。 */
export const eventReward = (
  place: number,
  players: number,
  age: Milestone,
): Partial<LifePillars> => {
  // 最後の行事は、逆転の機会になるように大きくする。
  const step = age === 65 ? 3 : 1;
  if (place === 0) return { siblings: step, freeTime: step };
  return place < players - 1 ? { freeTime: step } : {};
};

const rewardFamilyEvent = (state: MatchState, ranking: Ranking): MatchState =>
  ranking.reduce(
    (next, id, place) =>
      changeSibling(next, id, (sibling) => ({
        ...sibling,
        pillars: addPillars(
          sibling.pillars,
          eventReward(place, ranking.length, milestoneOf(state)),
        ),
      })),
    state,
  );

/** ミニゲームの順位を受け取り、上位から家の力を使う。 */
export function settleShowdown(
  state: MatchState,
  ranking: Ranking,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'showdown');
  const { claimants, contenders } = phase;
  if (
    ranking.length !== contenders.length ||
    contenders.some((id) => !ranking.includes(id))
  ) {
    throw new RuleViolation('勝負した人の順位ではありません');
  }
  return reflect(
    state,
    roundOf(phase),
    ranking.slice(0, state.support),
    claimants.filter((id) => !contenders.includes(id)),
    context,
  );
}

const grow = (skills: Skills, grown: readonly Skill[]): Skills =>
  grown.reduce((all, skill) => ({ ...all, [skill]: all[skill] + 1 }), skills);

/** 全力で挑んで、うまくいかなかったときの文章。 */
const FAILURES = [
  'はりきりすぎて、空回りした。',
  'あと一歩のところで、つまずいた。',
  '勢いよく飛び出して、派手に転んだ。',
  '力が入りすぎて、うまくいかなかった。',
] as const;

/** 最後の節目で、幸せ点がいちばん低い人が、余分に上がる段階（仮）。仕様023。 */
const SPRING_BACK = 3;

const weakestOf = (pillars: LifePillars): LifePillar =>
  LIFE_PILLARS.reduce((low, each) =>
    pillars[each] < pillars[low] ? each : low,
  );

/** いちばん苦労している人。並んでいれば、いないことにする。 */
const underdogOf = ({ siblings }: MatchState): SiblingId | null => {
  const totals = siblings.map(({ id, pillars, path }) => ({
    id,
    total: scoreLife(pillars, path?.stage ?? 0).total,
  }));
  const least = Math.min(...totals.map(({ total }) => total));
  const [last, ...tied] = totals.filter(({ total }) => total === least);
  return last && tied.length === 0 ? last.id : null;
};

/** 結果の中心になった柱と、その動き。 */
interface Center {
  readonly pillar: LifePillar;
  readonly change: number;
}

type Changes = Partial<Record<LifePillar, number>>;

const sumChanges = (...all: readonly Changes[]): Changes =>
  Object.fromEntries(
    LIFE_PILLARS.map((pillar) => [
      pillar,
      all.reduce((sum, each) => sum + (each[pillar] ?? 0), 0),
    ]),
  );

/** 追い風の柱は、上がるときに多く上がる。仕様025。 */
const withBoost = (
  changes: Changes,
  pillar: LifePillar | null,
  amount: number,
): Changes =>
  pillar && (changes[pillar] ?? 0) > 0
    ? sumChanges(changes, { [pillar]: amount })
    : changes;

/** 堅実か全力か、お守りがあるかを合わせて、起きることを決める。仕様023。 */
function settleOutcome(
  path: Path,
  sibling: Sibling,
  effort: Effort,
  card: Card | undefined,
  { random }: MatchContext,
) {
  const skill = path.helpfulSkill ? sibling.skills[path.helpfulSkill] : 0;
  const safe = path.aftermaths.filter(({ tone }) => tone !== 'bad');
  const isGuarded = card === 'charm';
  const way =
    isGuarded && safe.length > 0 ? { ...path, aftermaths: safe } : path;
  const fail = effort === 'all' ? (isGuarded ? 0 : failChance(skill)) : null;
  const failed = fail !== null && fail > 0 && random() < fail;
  const aftermath = pickAftermath(way, sibling, random);
  const landed = failed ? 'fail' : aftermath.tone === 'good' ? 'great' : 'good';
  return {
    aftermath,
    skill,
    failed: failed || undefined,
    pillar: centralPillar(path, aftermath),
    wheel: wheelOf(way, skill, fail, landed),
  };
}

/** 結果に、使われたアイテムを足す。 */
const addPlayed = (
  state: MatchState,
  to: SiblingId,
  played: Played,
): MatchState => {
  const at = state.records.findLastIndex(
    ({ type, sibling }) => type === 'chose' && sibling === to,
  );
  return {
    ...state,
    records: state.records.map((each, i) =>
      i === at && each.type === 'chose'
        ? { ...each, plays: [...(each.plays ?? []), played] }
        : each,
    ),
  };
};

/** ほかの人の結果に使われた、アイテムを効かせる。 */
const settlePlays = (
  state: MatchState,
  { plays }: SceneRound,
  centers: Readonly<Record<SiblingId, Center>>,
  { random }: MatchContext,
): MatchState =>
  state.siblings.reduce((next, { id: by }) => {
    const play = plays[by];
    const to = play?.to;
    const center = to === undefined ? undefined : centers[to];
    if (!play || to === undefined || !center) return next;
    const { pillar, change } = center;
    const move = (state: MatchState, id: SiblingId, changes: Changes) =>
      changeSibling(state, id, (sibling) => ({
        ...sibling,
        pillars: addPillars(sibling.pillars, changes),
      }));
    const done = (state: MatchState, amount: number) =>
      addPlayed(state, to, {
        by,
        card: play.card,
        worked: amount > 0,
        pillar,
        amount,
      });
    switch (play.card) {
      case 'share': {
        const { up, down } = CARD_EFFECT.share;
        const amount = change > 0 ? up : change < 0 ? down : 0;
        return done(move(next, by, { [pillar]: amount }), amount);
      }
      case 'yell': {
        const { siblings } = CARD_EFFECT.yell;
        const cheered = move(
          next,
          to,
          sumChanges({ [pillar]: CARD_EFFECT.yell.pillar }, { siblings }),
        );
        return done(move(cheered, by, { siblings }), siblings);
      }
      case 'steal': {
        if (change <= 0) return done(next, 0);
        const taken = move(next, to, { [pillar]: -CARD_EFFECT.steal });
        const got = move(
          taken,
          by,
          sumChanges(
            { [pillar]: CARD_EFFECT.steal },
            { siblings: CARD_EFFECT.grudge },
          ),
        );
        // 取られた人には、おわびに1枚届く。
        return done(
          changeSibling(got, to, (sibling) => ({
            ...sibling,
            hand: draw(sibling.hand, random),
          })),
          CARD_EFFECT.steal,
        );
      }
      default:
        return next;
    }
  }, state);

/** 読みが当たった人は、番の人との仲が深まる。仕様024。 */
const settleReads = (
  state: MatchState,
  { reads, choices }: SceneRound,
): MatchState => {
  const answers = Object.entries(reads).filter(([, answer]) => answer !== null);
  const [choice] = Object.values(choices);
  if (answers.length === 0) return state;
  const hits = answers.flatMap(([id, answer]) =>
    answer === choice ? [id] : [],
  );
  const misses = answers.flatMap(([id]) => (hits.includes(id) ? [] : [id]));
  const reward = (next: MatchState, id: SiblingId, changes: Changes) =>
    changeSibling(next, id, (sibling) => ({
      ...sibling,
      pillars: addPillars(sibling.pillars, changes),
    }));
  const next = hits.reduce((all, id) => reward(all, id, READ_REWARD), state);
  return {
    ...next,
    records: next.records.map((each, i) =>
      i === next.records.length - 1 && each.type === 'chose'
        ? { ...each, read: { hits, misses } }
        : each,
    ),
  };
};

/** 公開した選択を、選んだ人の人生に反映する。 */
function reflect(
  state: MatchState,
  round: SceneRound,
  users: readonly SiblingId[],
  reconsidered: readonly SiblingId[],
  context: MatchContext,
): MatchState {
  const milestone = milestoneOf(state);
  // 最後の節目では、全力の上がり下がりが大きくなる。
  const finale = milestone === 65 ? ALL_OUT.finale : 0;
  const underdog = milestone === 65 ? underdogOf(state) : null;
  const members = state.siblings
    .map(({ id }) => id)
    .filter((id) => Object.hasOwn(round.scenes, id));
  const mutual = users.length === 0 ? reconsidered : [];
  const yielders = members.filter(
    (id) =>
      mutual.includes(id) ||
      (users.length > 0 &&
        (reconsidered.includes(id) ||
          chosen(context, round, id).choice.yields)),
  );
  // ゆずった人の次に、そのおかげで使えた人が続くように並べる。仕様012。
  const order =
    yielders.length > 0
      ? [...new Set([...yielders, ...users, ...members])]
      : members;

  let next: MatchState = {
    ...state,
    support: state.support - users.length,
    gratitudes: [
      ...state.gratitudes,
      ...users.flatMap((receiver) =>
        yielders.map((giver): Gratitude => ({
          giver,
          receiver,
          milestone,
          status: 'open',
        })),
      ),
    ],
  };
  const troubles: Record<SiblingId, Trouble> = {};
  const centers: Record<SiblingId, Center> = {};
  for (const id of order) {
    const { scene, choice } = chosen(context, round, id);
    const missed = choice.claim !== undefined && !users.includes(id);
    const path = missed && choice.claim ? choice.claim.otherwise : choice;
    const sibling = siblingOf(state, id);
    const effort = round.efforts[id] ?? 'steady';
    const own = round.plays[id];
    const outcome = settleOutcome(path, sibling, effort, own?.card, context);
    const { aftermath, pillar, failed } = outcome;
    const tone = failed ? 'bad' : aftermath.tone;
    const text = failed ? pick(FAILURES, context.random) : aftermath.text;
    if (tone === 'bad') {
      troubles[id] = {
        sceneId: scene.id,
        pillar,
        // 「どうする？」と続けて読めるように、終わりの句点を除く。
        text:
          (failed ? undefined : aftermath.trouble?.text) ??
          text.replace(/。$/, ''),
      };
    }
    const earned: Changes = failed
      ? { [pillar]: ALL_OUT.fail - finale }
      : sumChanges(
          aftermath.pillars,
          effort === 'all' ? { [pillar]: ALL_OUT.up + finale } : {},
          priceOf(path),
          id === underdog ? { [weakestOf(sibling.pillars)]: SPRING_BACK } : {},
          mutual.includes(id) ? { siblings: MUTUAL_YIELD } : {},
        );
    const changes = withBoost(earned, state.trend, TREND);
    // 柱が上限か下限で止まった分は、アイテムの相手にしない。
    centers[id] = {
      pillar,
      change:
        addPillars(sibling.pillars, changes)[pillar] - sibling.pillars[pillar],
    };
    next = {
      ...changeSibling(next, id, (lived) => ({
        ...lived,
        pillars: addPillars(lived.pillars, changes),
        skills: grow(lived.skills, path.grows),
        memories: path.memory
          ? [...lived.memories, path.memory]
          : lived.memories,
      })),
      records: [
        ...next.records,
        ...(yielders.includes(id)
          ? [{ milestone, sibling: id, type: 'yielded' as const, to: users }]
          : []),
        {
          milestone,
          sibling: id,
          type: 'chose',
          sceneId: scene.id,
          choiceId: choice.id,
          path: path.label,
          tone,
          text,
          support: missed ? 'missed' : choice.claim ? 'used' : 'none',
          effort,
          ...(failed && { failed }),
          ...(outcome.wheel && { wheel: outcome.wheel }),
          ...(own &&
            !isForOther(own.card) && {
              plays: [{ by: id, card: own.card, worked: true }],
            }),
          changes: {
            pillars: {},
            skills: [...new Set(path.grows)],
            ...(id === underdog && !failed && { sprang: true as const }),
          },
        },
      ],
    };
  }
  next = settlePlays(next, round, centers, context);
  next = settleReads(next, round);
  const before = state.siblings;
  next = {
    ...next,
    // ほかの人のアイテムと読みの分まで足した後で、実際に動いた分を残す。
    records: next.records.map((each, i) =>
      i >= state.records.length && each.type === 'chose'
        ? {
            ...each,
            changes: {
              pillars: movedPillars(
                before.find(({ id }) => id === each.sibling)?.pillars ??
                  STARTING_PILLARS,
                siblingOf(next, each.sibling).pillars,
              ),
              skills: each.changes?.skills ?? [],
              ...(each.changes?.sprang && { sprang: true as const }),
            },
          }
        : each,
    ),
  };
  return faceTroubles(next, troubles, context);
}

const changeSibling = (
  state: MatchState,
  id: SiblingId,
  change: (sibling: Sibling) => Sibling,
): MatchState => ({
  ...state,
  siblings: state.siblings.map((sibling) =>
    sibling.id === id ? change(sibling) : sibling,
  ),
});

/** 困った人がいれば、だれに頼るかを聞く。いなければ、そのまま次へ進む。 */
function faceTroubles(
  state: MatchState,
  troubles: Readonly<Record<SiblingId, Trouble>>,
  context: MatchContext,
): MatchState {
  return Object.keys(troubles).length === 0
    ? proceed(state, context)
    : {
        ...state,
        phase: { kind: 'askingHelp', troubles, asked: {}, alone: [] },
      };
}

/** だれに頼むか、だれにも頼らないか（null）を決める。 */
export function askForHelp(
  state: MatchState,
  id: SiblingId,
  to: SiblingId | null,
  context: MatchContext,
): MatchState {
  const { troubles, asked, alone } = phaseOf(state, 'askingHelp');
  if (!Object.hasOwn(troubles, id)) throw new RuleViolation('困っていません');
  once(asked, id);
  const askable = askableSiblings(
    id,
    state.siblings,
    Object.keys(troubles),
    state.gratitudes,
  );
  if (to !== null && !askable.includes(to)) {
    throw new RuleViolation('この相手には頼めません');
  }
  return deliverRequests(
    state,
    { troubles, asked: { ...asked, [id]: to }, alone },
    context,
  );
}

/** だれにも頼らず、ほかの柱を使って自分で立て直す。仕様026。 */
export function standAlone(
  state: MatchState,
  id: SiblingId,
  context: MatchContext,
): MatchState {
  const { troubles, asked, alone } = phaseOf(state, 'askingHelp');
  const trouble = troubles[id];
  if (!trouble) throw new RuleViolation('困っていません');
  once(asked, id);
  if (!sparePillar(siblingOf(state, id).pillars, trouble.pillar)) {
    throw new RuleViolation('自分で立て直す余裕がありません');
  }
  return deliverRequests(
    state,
    { troubles, asked: { ...asked, [id]: null }, alone: [...alone, id] },
    context,
  );
}

function deliverRequests(
  state: MatchState,
  { troubles, asked, alone }: Omit<PhaseOf<'askingHelp'>, 'kind'>,
  context: MatchContext,
): MatchState {
  if (Object.keys(troubles).some((id) => !Object.hasOwn(asked, id))) {
    return { ...state, phase: { kind: 'askingHelp', troubles, asked, alone } };
  }
  let next = state;
  for (const [id, trouble] of Object.entries(troubles)) {
    if (asked[id] === null) {
      next = {
        ...next,
        ...(alone.includes(id) ? recoverAlone : recoverByOutsider)(
          next,
          milestoneOf(next),
          id,
          trouble,
        ),
      };
    }
  }
  const requests = Object.entries(asked).flatMap(([from, to]) =>
    to === null ? [] : [{ from, to }],
  );
  return requests.length === 0
    ? proceed(next, context)
    : { ...next, phase: { kind: 'answeringHelp', troubles, requests } };
}

/** 頼みが届いた人が、あと何回助けられるか。 */
export const helpsLeft = (state: MatchState, id: SiblingId): number => {
  const { requests } = phaseOf(state, 'answeringHelp');
  const promised = requests.filter(
    ({ to, answer }) => to === id && answer === 'help',
  ).length;
  const { money, freeTime } = siblingOf(state, id).pillars;
  return money + freeTime - promised;
};

/** 全員が答え終えるまで、答えは公開しない。 */
export function answerRequest(
  state: MatchState,
  id: SiblingId,
  from: SiblingId,
  answer: Answer,
  context: MatchContext,
): MatchState {
  const phase = phaseOf(state, 'answeringHelp');
  const target = phase.requests.find(
    (request) => request.to === id && request.from === from,
  );
  if (!target) throw new RuleViolation('頼まれていません');
  if (target.answer) throw new RuleViolation('もう決めています');
  if (answer === 'help' && helpsLeft(state, id) <= 0) {
    throw new RuleViolation('助ける余裕がありません');
  }
  const forced =
    answer === 'refuse' && helpsLeft(state, id) <= 0
      ? { forced: true as const }
      : {};
  const requests = phase.requests.map((request) =>
    request === target ? { ...request, answer, ...forced } : request,
  );
  if (requests.some((request) => !request.answer)) {
    return { ...state, phase: { ...phase, requests } };
  }

  let next = state;
  for (const request of requests) {
    const trouble = phase.troubles[request.from];
    if (!trouble) throw new RuleViolation('困っていません');
    next = {
      ...next,
      ...settleRequest(next, milestoneOf(next), request, trouble),
    };
  }
  return proceed(next, context);
}
