import { decide } from '../domain/computer/computer.ts';
import {
  PERSONALITIES,
  type Personality,
} from '../domain/computer/personality.ts';
import { lifeCatalog } from '../domain/life-catalog/catalog.ts';
import { act, type Action } from '../domain/match/action.ts';
import { progressOf } from '../domain/match/goal-progress.ts';
import {
  type GoalProgress,
  type LifeScore,
  rankByHappiness,
  scoreLife,
} from '../domain/match/happiness.ts';
import { settleShowdown, startMatch } from '../domain/match/match.ts';
import type { MatchState } from '../domain/match/match-state.ts';
import { type MatchView, viewFor } from '../domain/match/view.ts';
import type { Random, SiblingId } from '../domain/shared/types.ts';

export const ME: SiblingId = 'me';

const COMPUTER_NAMES = ['はる', 'なつ', 'ふゆ', 'あき'];
const COMPUTERS = 2;
const THINK_FROM = 2000;
const THINK_TO = 5000;
const SAVE_VERSION = 1;

export interface Computer {
  readonly id: SiblingId;
  readonly name: string;
  readonly personality: Personality;
}

export interface LifeResult extends LifeScore {
  readonly id: SiblingId;
  readonly name: string;
  readonly goalId: string;
  readonly progress: GoalProgress;
  readonly rank: number;
}

interface SavedSoloGame {
  readonly version: typeof SAVE_VERSION;
  readonly state: MatchState;
  readonly computers: readonly {
    readonly id: SiblingId;
    readonly name: string;
    readonly personality: string;
  }[];
}

export interface SoloGame {
  readonly computers: readonly Computer[];
  readonly view: () => MatchView;
  readonly act: (action: Action) => void;
  /** 対戦が終わるまではnull。 */
  readonly results: () => readonly LifeResult[] | null;
  readonly onChange: (listener: () => void) => void;
  readonly save: () => SavedSoloGame;
  readonly stop: () => void;
}

const shuffled = <T>(items: readonly T[], random: Random): T[] =>
  items
    .map((item) => ({ item, key: random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);

function resultsOf(state: MatchState): LifeResult[] | null {
  if (state.phase.kind !== 'finished') return null;
  const scores = state.siblings.map((sibling) => {
    const goal = lifeCatalog.goals.find(({ id }) => id === sibling.goalId);
    if (!goal) throw new Error('目標がありません');
    const progress = progressOf(goal, sibling, state.lifeLength);
    return {
      id: sibling.id,
      name: sibling.name,
      goalId: goal.id,
      progress,
      ...scoreLife(sibling.pillars, progress),
    };
  });
  const ranks = rankByHappiness(scores.map(({ total }) => total));
  return scores.map((score, i) => ({ ...score, rank: ranks[i] ?? 0 }));
}

function run(
  initial: MatchState,
  computers: readonly Computer[],
  random: Random,
): SoloGame {
  const context = { catalog: lifeCatalog, random };
  const thinking = new Map<SiblingId, ReturnType<typeof setTimeout>>();
  const listeners: (() => void)[] = [];
  let state = initial;
  let stopped = false;

  const update = (next: MatchState) => {
    state = next;
    // ミニゲームができるまでは、決着を偶然で決める。
    if (state.phase.kind === 'showdown') {
      const ranking = shuffled(state.phase.contenders, random);
      state = settleShowdown(state, ranking, context);
    }
    think();
    for (const listener of listeners) listener();
  };

  const think = () => {
    if (stopped) return;
    for (const { id, personality } of computers) {
      const { task } = viewFor(state, id);
      const busy = task.kind === 'wait' || task.kind === 'finished';
      if (busy || thinking.has(id)) continue;
      const delay = THINK_FROM + random() * (THINK_TO - THINK_FROM);
      const timer = setTimeout(() => {
        thinking.delete(id);
        const view = viewFor(state, id);
        const action = decide(view, lifeCatalog, personality, random);
        if (action) update(act(state, id, action, context));
      }, delay);
      thinking.set(id, timer);
    }
  };

  think();
  return {
    computers,
    view: () => viewFor(state, ME),
    act: (action) => update(act(state, ME, action, context)),
    results: () => resultsOf(state),
    onChange: (listener) => listeners.push(listener),
    save: () => ({
      version: SAVE_VERSION,
      state,
      computers: computers.map(({ id, name, personality }) => ({
        id,
        name,
        personality: personality.id,
      })),
    }),
    stop: () => {
      stopped = true;
      for (const timer of thinking.values()) clearTimeout(timer);
      thinking.clear();
    },
  };
}

export function startSoloGame({
  name,
  random,
}: {
  readonly name: string;
  readonly random: Random;
}): SoloGame {
  const names = COMPUTER_NAMES.filter((other) => other !== name);
  const computers = shuffled(PERSONALITIES, random)
    .slice(0, COMPUTERS)
    .map((personality, i) => ({
      id: `computer-${i + 1}`,
      name: names[i] ?? '',
      personality,
    }));
  const siblings = [{ id: ME, name }, ...computers].map((sibling) => ({
    id: sibling.id,
    name: sibling.name,
  }));
  const state = startMatch(
    { lifeLength: 'short', siblings },
    { catalog: lifeCatalog, random },
  );
  return run(state, computers, random);
}

const isSaved = (saved: unknown): saved is SavedSoloGame =>
  typeof saved === 'object' &&
  saved !== null &&
  'version' in saved &&
  saved.version === SAVE_VERSION &&
  'state' in saved &&
  'computers' in saved &&
  Array.isArray(saved.computers);

/** 端末に残した対戦の続きから始める。使えない保存ならnull。 */
export function resumeSoloGame(
  saved: unknown,
  random: Random,
): SoloGame | null {
  if (!isSaved(saved)) return null;
  const computers = saved.computers.flatMap(({ id, name, personality }) => {
    const found = PERSONALITIES.find((other) => other.id === personality);
    return found ? [{ id, name, personality: found }] : [];
  });
  return computers.length === COMPUTERS
    ? run(saved.state, computers, random)
    : null;
}
