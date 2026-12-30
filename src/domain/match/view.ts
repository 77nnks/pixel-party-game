import { awaited, type Contest } from '../minigame/contest.ts';
import { type Bond, type LoveChoice, loveOptions } from '../romance/bond.ts';
import type { LifePillar, SquareKind } from '../life-catalog/types.ts';
import type { Place } from '../life-catalog/script.ts';
import { MILESTONES, type Milestone, type SiblingId } from '../shared/types.ts';
import { askableSiblings, owes, sparePillar } from './help.ts';
import {
  confessorsFor,
  helpsLeft,
  type Reachable,
  reachableSpots,
  squareOf,
} from './match.ts';
import type { WalkPlay } from './cards.ts';
import { currentChoice, type LifePath } from './life-path.ts';
import type { Spot } from './spots.ts';
import { neededFor } from './upheaval.ts';
import {
  type LifeRecord,
  type MatchState,
  type Occasion,
  type Phase,
  RuleViolation,
  type Sibling,
  type Standing,
  type Turn,
} from './match-state.ts';

/** 今、その人がすること。 */
export type Task =
  | {
      readonly kind: 'choosePath';
      /** 子どもは方向（得意）、18歳からは夢。 */
      readonly options: readonly string[];
      /** 今のまま進むときの選び方。まだ決めていなければnull。 */
      readonly current: string | null;
    }
  | {
      readonly kind: 'chooseSpot';
      readonly spots: readonly Spot[];
      /** 出た目で止まれる所。空なら、まだサイコロを振っていない。 */
      readonly reachable: readonly Reachable[];
    }
  | { readonly kind: 'chooseScene'; readonly sceneId: string }
  /** 番の人が、何を選ぶかを読む。 */
  | {
      readonly kind: 'read';
      readonly sibling: SiblingId;
      readonly sceneId: string;
    }
  | { readonly kind: 'reconsider' }
  | {
      readonly kind: 'playMinigame';
      readonly replay: boolean;
      /** 試練に成功するために必要な記録と、易しさ。順位を決める勝負にはない。 */
      readonly trial?: { readonly mark: number; readonly ease: number };
    }
  | {
      readonly kind: 'askForHelp';
      readonly trouble: string;
      /** 立ち直ると上がる柱。 */
      readonly pillar: LifePillar;
      /** 自分で立て直すときに下がる柱。余裕がなければnull。 */
      readonly spare: LifePillar | null;
      readonly candidates: readonly {
        readonly id: SiblingId;
        readonly owesMe: boolean;
      }[];
    }
  | {
      readonly kind: 'answerRequests';
      readonly requests: readonly {
        readonly from: SiblingId;
        readonly trouble: string;
        readonly iOwe: boolean;
        readonly canHelp: boolean;
      }[];
    }
  | {
      readonly kind: 'love';
      readonly options: readonly LoveChoice[];
      /** 同じ人を好きなきょうだい。 */
      readonly rivals: readonly SiblingId[];
    }
  | {
      readonly kind: 'cheerLove';
      readonly confessors: readonly SiblingId[];
    }
  | {
      readonly kind: 'upheaval';
      readonly upheavalId: string;
      /** うまくいくために、力を合わせる必要がある人数。 */
      readonly needed: number;
    }
  | { readonly kind: 'wait' }
  | { readonly kind: 'finished' };

export interface OtherSibling {
  readonly id: SiblingId;
  readonly name: string;
  /** 今することを終えたか。何を選んだかは含めない。 */
  readonly decided: boolean;
  /** 持っているアイテムの枚数。何かは見せない。 */
  readonly cards: number;
  readonly path: LifePath | null;
  readonly bond: Bond | null;
}

/** 1人の遊ぶ人に渡してよいことだけを集めたもの。画面もコンピューターもこれを使う。 */
export interface MatchView {
  readonly familyId: string;
  readonly age: Milestone;
  readonly support: number;
  /** 今の節目で伸びやすい柱。 */
  readonly trend: LifePillar | null;
  readonly me: Sibling & { readonly decided: boolean };
  readonly others: readonly OtherSibling[];
  /** 自分も含めた並び順。どの端末でも同じになる。 */
  readonly order: readonly SiblingId[];
  readonly records: readonly LifeRecord[];
  /** 点が変わるたびの、全員の幸せ点。画面は、見終わったところまでを出す。 */
  readonly standings: readonly Standing[];
  /** 望みが重なって、まだ反映できていない、公開済みの選択。ほかのときは空。 */
  readonly revealed: readonly RevealedChoice[];
  /** 1人ずつの場面で、今選んでいる人。ほかのときはnull。 */
  readonly turn: Turn | null;
  /** 地図で行き先を選んでいる人。ほかのときはnull。 */
  readonly onMap: SiblingId | null;
  /** 町のすごろく。だれにでも見える。仕様031。 */
  readonly board: BoardView;
  /** 悪い結果から、立ち直ろうとしている人。ほかのときは空。 */
  readonly inTrouble: readonly SiblingId[];
  /** 今起きている大事件。ほかのときはnull。 */
  readonly upheavalId: string | null;
  /** 今行っているミニゲーム。ほかのときはnull。 */
  readonly contest: ContestView | null;
  readonly task: Task;
}

export interface BoardView {
  readonly squares: Readonly<Record<SiblingId, number>>;
  /** マスの種類。まだ町に出ていなければ空。 */
  readonly kinds: readonly SquareKind[];
  /** 今の番の人が出した目。振る前はnull。 */
  readonly roll: number | null;
  /** 2つ振ったときの、それぞれの目。 */
  readonly dice: readonly number[];
  readonly used: WalkPlay | null;
}

/** 順位が決まるまで、記録は見せない。 */
export interface ContestView {
  /** trialは、目的地で1人が挑む試練。 */
  readonly occasion: Occasion | 'trial';
  /** 試練の場所と名前と、成功するために必要な記録。 */
  readonly trial?: {
    readonly place: Place;
    readonly name: string;
    readonly mark: number;
  };
  readonly topic: string;
  readonly players: readonly SiblingId[];
  /** まだ記録を出していない人。 */
  readonly playing: readonly SiblingId[];
}

export interface RevealedChoice {
  readonly sibling: SiblingId;
  readonly sceneId: string;
  readonly choiceId: string;
  /** 家の力を望んだか。 */
  readonly claims: boolean;
}

/** 考え直しへの答えは、全員がそろうまで含めない。 */
const revealedChoices = ({ phase, siblings }: MatchState): RevealedChoice[] =>
  phase.kind === 'reconsidering' || phase.kind === 'showdown'
    ? siblings.map(({ id }) => ({
        sibling: id,
        sceneId: phase.scenes[id] ?? '',
        choiceId: phase.choices[id] ?? '',
        claims: phase.claimants.includes(id),
      }))
    : [];

const contestIn = (phase: Phase): Contest | null =>
  phase.kind === 'showdown' ||
  phase.kind === 'familyEvent' ||
  phase.kind === 'trial'
    ? phase.contest
    : null;

const contestView = ({ phase }: MatchState): ContestView | null => {
  const contest = contestIn(phase);
  return (
    contest && {
      occasion:
        phase.kind === 'showdown' || phase.kind === 'trial'
          ? phase.kind
          : 'family',
      ...(phase.kind === 'trial' && {
        trial: { place: phase.place, name: phase.trial, mark: phase.mark },
      }),
      topic: contest.topic,
      players: contest.players,
      playing: awaited(contest),
    }
  );
};

const pendingTask = (state: MatchState, me: Sibling): Task => {
  const { phase } = state;
  const wait: Task = { kind: 'wait' };
  switch (phase.kind) {
    case 'choosingPath': {
      const age = MILESTONES[state.milestoneIndex] ?? 65;
      return phase.decided.includes(me.id)
        ? wait
        : {
            kind: 'choosePath',
            options: phase.options[me.id] ?? [],
            current: currentChoice(me.path, age),
          };
    }
    case 'choosingSpot':
      return phase.sibling === me.id
        ? {
            kind: 'chooseSpot',
            spots: phase.spots,
            reachable: reachableSpots(state, phase),
          }
        : wait;
    case 'choosing':
      if (!Object.hasOwn(phase.scenes, me.id)) {
        const [turn] = Object.entries(phase.scenes);
        return turn && !Object.hasOwn(phase.reads, me.id)
          ? { kind: 'read', sibling: turn[0], sceneId: turn[1] }
          : wait;
      }
      return Object.hasOwn(phase.choices, me.id)
        ? wait
        : { kind: 'chooseScene', sceneId: phase.scenes[me.id] ?? '' };
    case 'reconsidering':
      return phase.claimants.includes(me.id) &&
        !Object.hasOwn(phase.answers, me.id)
        ? { kind: 'reconsider' }
        : wait;
    case 'showdown':
    case 'familyEvent':
      return awaited(phase.contest).includes(me.id)
        ? { kind: 'playMinigame', replay: phase.contest.tied.length > 0 }
        : wait;
    case 'trial': {
      const { mark, ease } = phase;
      return phase.sibling === me.id
        ? { kind: 'playMinigame', replay: false, trial: { mark, ease } }
        : wait;
    }
    case 'upheaval':
      return Object.hasOwn(phase.sides, me.id)
        ? wait
        : {
            kind: 'upheaval',
            upheavalId: phase.upheavalId,
            needed: neededFor(state.siblings.length),
          };
    case 'romance': {
      const { bond } = me;
      if (!bond || Object.hasOwn(phase.choices, me.id)) return wait;
      return {
        kind: 'love',
        options: loveOptions(bond, MILESTONES[state.milestoneIndex] ?? 65),
        rivals: state.siblings
          .filter(
            (other) => other !== me && other.bond?.character === bond.character,
          )
          .map(({ id }) => id),
      };
    }
    case 'cheeringLove': {
      const confessors = confessorsFor(phase.choices, me.id);
      return confessors.length === 0 || Object.hasOwn(phase.cheers, me.id)
        ? wait
        : { kind: 'cheerLove', confessors };
    }
    case 'askingHelp': {
      const trouble = phase.troubles[me.id];
      if (!Object.hasOwn(phase.troubles, me.id) || !trouble) return wait;
      if (Object.hasOwn(phase.asked, me.id)) return wait;
      const candidates = askableSiblings(
        me.id,
        state.siblings,
        Object.keys(phase.troubles),
        state.gratitudes,
      ).map((id) => ({ id, owesMe: owes(state.gratitudes, id, me.id) }));
      return {
        kind: 'askForHelp',
        trouble: trouble.text,
        pillar: trouble.pillar,
        spare: sparePillar(me.pillars, trouble.pillar),
        candidates,
      };
    }
    case 'answeringHelp': {
      const requests = requestsTo(phase, me.id).map(({ from }) => ({
        from,
        trouble: phase.troubles[from]?.text ?? '',
        iOwe: owes(state.gratitudes, me.id, from),
        canHelp: helpsLeft(state, me.id) > 0,
      }));
      return requests.length > 0 ? { kind: 'answerRequests', requests } : wait;
    }
    case 'finished':
      return { kind: 'finished' };
  }
};

const boardOf = (state: MatchState): BoardView => {
  const map = state.phase.kind === 'choosingSpot' ? state.phase : null;
  return {
    squares: Object.fromEntries(
      state.siblings.map(({ id }) => [id, squareOf(state, id)]),
    ),
    kinds: state.town ?? [],
    roll: map?.roll ?? null,
    dice: map?.dice ?? (map?.roll ? [map.roll] : []),
    used: map?.used ?? null,
  };
};

/** 家族の場面では全員が選ぶので、番はない。 */
const turnOf = ({ phase, siblings }: MatchState): Turn | null => {
  if (phase.kind !== 'choosing') return null;
  const [turn, ...others] = Object.entries(phase.scenes);
  return turn && others.length < siblings.length - 1
    ? { sibling: turn[0], sceneId: turn[1] }
    : null;
};

const requestsTo = (
  phase: Extract<Phase, { kind: 'answeringHelp' }>,
  id: SiblingId,
) => phase.requests.filter(({ to, answer }) => to === id && !answer);

/** 断るしかなかったことと、柱や得意の変化は、本人の記録だけに残す。 */
const hidePrivate = (record: LifeRecord, viewer: SiblingId): LifeRecord => {
  if (record.type === 'upheaval') {
    return { ...record, changes: { [viewer]: record.changes[viewer] ?? {} } };
  }
  if (record.sibling === viewer) return record;
  if (record.type === 'refused') {
    const { milestone, sibling, type, to, owed } = record;
    return { milestone, sibling, type, to, owed };
  }
  if (record.type === 'landed') {
    const shown = { ...record };
    delete shown.changes;
    delete shown.card;
    return shown;
  }
  if (record.type === 'recovered' || record.type === 'tried') {
    const shown = { ...record };
    delete shown.changes;
    return shown;
  }
  if (record.type === 'chose') {
    const shown = { ...record };
    delete shown.changes;
    return {
      ...shown,
      ...(record.plays && {
        plays: record.plays.map((play) =>
          play.by === viewer
            ? play
            : { by: play.by, card: play.card, worked: play.worked },
        ),
      }),
    };
  }
  return record;
};

/** 全員が決めるまでは、出したアイテムも、まだ持っているように見せる。AC-024-2。 */
const publicCards = ({ phase }: MatchState, { id, hand }: Sibling): number =>
  hand.length + ('plays' in phase && Object.hasOwn(phase.plays, id) ? 1 : 0);

export function viewFor(state: MatchState, viewer: SiblingId): MatchView {
  const me = state.siblings.find(({ id }) => id === viewer);
  if (!me) throw new RuleViolation(`きょうだいがいません: ${viewer}`);
  const decided = (sibling: Sibling) =>
    pendingTask(state, sibling).kind === 'wait';

  return {
    familyId: state.familyId,
    age: MILESTONES[state.milestoneIndex] ?? 65,
    support: state.support,
    trend: state.trend,
    me: { ...me, decided: decided(me) },
    others: state.siblings
      .filter((sibling) => sibling !== me)
      .map((sibling) => ({
        id: sibling.id,
        name: sibling.name,
        cards: publicCards(state, sibling),
        bond: sibling.bond,
        path: sibling.path,
        decided: decided(sibling),
      })),
    order: state.siblings.map(({ id }) => id),
    records: state.records.map((record) => hidePrivate(record, viewer)),
    standings: state.standings ?? [],
    revealed: revealedChoices(state),
    turn: turnOf(state),
    onMap: state.phase.kind === 'choosingSpot' ? state.phase.sibling : null,
    board: boardOf(state),
    inTrouble:
      'troubles' in state.phase ? Object.keys(state.phase.troubles) : [],
    upheavalId: state.phase.kind === 'upheaval' ? state.phase.upheavalId : null,
    contest: contestView(state),
    task: pendingTask(state, me),
  };
}
