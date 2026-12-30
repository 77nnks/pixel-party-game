import {
  type Avatar,
  editAvatar,
  initialAvatar,
} from '../domain/avatar/index.ts';
import { decide } from '../domain/computer/computer.ts';
import {
  PERSONALITIES,
  type Personality,
} from '../domain/computer/personality.ts';
import { lifeCatalog } from '../domain/life-catalog/catalog.ts';
import type { LifeLength } from '../domain/life-catalog/types.ts';
import { act } from '../domain/match/action.ts';
import { lastMatchOf, renewTurn, startMatch } from '../domain/match/match.ts';
import type { LastMatch, MatchState } from '../domain/match/match-state.ts';
import { viewFor } from '../domain/match/view.ts';
import type { Random, SiblingId } from '../domain/shared/types.ts';
import type { Game } from './game.ts';
import { resultsOf } from './results.ts';

export const ME: SiblingId = 'me';

const COMPUTER_NAMES = ['はる', 'なつ', 'ふゆ', 'あき'];
const COMPUTERS = 2;
const THINK_FROM = 2000;
const THINK_TO = 5000;
/** 恋を応援するかは、流れを止めないように短く決める（仮）。 */
const QUICK_FROM = 800;
const QUICK_TO = 1800;
/** 行き先は、待たせないように、少し早く決める（仮）。 */
const ROAM_FROM = 1200;
const ROAM_TO = 2400;
const SAVE_VERSION = 9;

export interface Computer {
  readonly id: SiblingId;
  readonly name: string;
  readonly personality: Personality;
  readonly avatar: Avatar;
}

interface SavedSoloGame {
  readonly version: typeof SAVE_VERSION;
  readonly state: MatchState;
  readonly avatar: Avatar;
  readonly computers: readonly {
    readonly id: SiblingId;
    readonly name: string;
    readonly personality: string;
    readonly avatar: Avatar;
  }[];
}

export interface SoloGame extends Game {
  /** 遊ぶ人の分身。 */
  readonly avatar: Avatar;
  readonly computers: readonly Computer[];
  readonly save: () => SavedSoloGame;
  /** 次の対戦で、同じ家族や場面が続かないようにするための控え。 */
  readonly last: () => LastMatch;
}

const shuffled = <T>(items: readonly T[], random: Random): T[] =>
  items
    .map((item) => ({ item, key: random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);

function run(
  initial: MatchState,
  avatar: Avatar,
  computers: readonly Computer[],
  random: Random,
): SoloGame {
  const context = { catalog: lifeCatalog, random };
  const thinking = new Map<SiblingId, ReturnType<typeof setTimeout>>();
  const listeners: (() => void)[] = [];
  let state = renewTurn(initial, context);
  let stopped = false;

  const update = (next: MatchState) => {
    state = next;
    think();
    for (const listener of listeners) listener();
  };

  const think = () => {
    if (stopped) return;
    for (const { id, personality } of computers) {
      const { task } = viewFor(state, id);
      const busy = task.kind === 'wait' || task.kind === 'finished';
      if (busy || thinking.has(id)) continue;
      const [from, to] =
        task.kind === 'cheerLove'
          ? [QUICK_FROM, QUICK_TO]
          : task.kind === 'chooseSpot'
            ? [ROAM_FROM, ROAM_TO]
            : [THINK_FROM, THINK_TO];
      const delay = from + random() * (to - from);
      const timer = setTimeout(() => {
        thinking.delete(id);
        const view = viewFor(state, id);
        const action = decide(view, lifeCatalog, personality, random);
        if (action) update(act(state, id, action, context));
      }, delay);
      thinking.set(id, timer);
    }
  };

  const computerOf = (id: SiblingId) =>
    computers.find((computer) => computer.id === id);

  think();
  return {
    me: ME,
    avatar,
    computers,
    avatarOf: (id) => computerOf(id)?.avatar ?? avatar,
    personalityOf: (id) => computerOf(id)?.personality ?? null,
    entrusted: () => [],
    friends: null,
    view: () => viewFor(state, ME),
    act: (action) => update(act(state, ME, action, context)),
    results: () => resultsOf(state),
    onChange: (listener) => listeners.push(listener),
    last: () => lastMatchOf(state),
    save: () => ({
      version: SAVE_VERSION,
      state,
      avatar,
      computers: computers.map(({ id, name, personality, avatar: look }) => ({
        id,
        name,
        personality: personality.id,
        avatar: look,
      })),
    }),
    stop: () => {
      stopped = true;
      for (const timer of thinking.values()) clearTimeout(timer);
      thinking.clear();
    },
  };
}

/** 自分の色が、すでにいる人と重ならない姿を作る。 */
function randomAvatar(
  name: string,
  others: readonly Avatar[],
  random: Random,
): Avatar {
  const taken = Object.fromEntries(others.map((o) => [o.own, o.name]));
  const editor = editAvatar({ ...initialAvatar, name }, taken);
  editor.randomize(random);
  // 三つ子なので、肌の色はそろえる。
  return { ...editor.current, skin: others[0]?.skin ?? editor.current.skin };
}

export function startSoloGame({
  avatar,
  random,
  lifeLength = 'short',
  previous,
}: {
  readonly avatar: Avatar;
  readonly random: Random;
  readonly lifeLength?: LifeLength;
  readonly previous?: LastMatch | undefined;
}): SoloGame {
  const name = avatar.name;
  const names = COMPUTER_NAMES.filter((other) => other !== name);
  const computers = shuffled(PERSONALITIES, random)
    .slice(0, COMPUTERS)
    .map((personality, i) => ({
      id: `computer-${i + 1}`,
      name: names[i] ?? '',
      personality,
    }))
    .reduce<Computer[]>((made, computer) => {
      const others = [avatar, ...made.map((other) => other.avatar)];
      const look = randomAvatar(computer.name, others, random);
      return [...made, { ...computer, avatar: look }];
    }, []);
  const siblings = [{ id: ME, name }, ...computers].map((sibling) => ({
    id: sibling.id,
    name: sibling.name,
  }));
  const state = startMatch(
    { lifeLength, siblings, previous },
    { catalog: lifeCatalog, random },
  );
  return run(state, avatar, computers, random);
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
  const computers = saved.computers.flatMap(
    ({ id, name, personality, avatar }) => {
      const found = PERSONALITIES.find((other) => other.id === personality);
      return found ? [{ id, name, personality: found, avatar }] : [];
    },
  );
  return computers.length === COMPUTERS
    ? run(saved.state, saved.avatar, computers, random)
    : null;
}
