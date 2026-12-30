import type { Avatar } from '../avatar/index.ts';
import { entrust } from '../computer/autopilot.ts';
import type { LifeLength } from '../life-catalog/types.ts';
import { act, type Action } from '../match/action.ts';
import { lastMatchOf, startMatch } from '../match/match.ts';
import {
  type MatchContext,
  type MatchState,
  RuleViolation,
} from '../match/match-state.ts';
import { type Task, viewFor } from '../match/view.ts';
import type { SiblingId } from '../shared/types.ts';
import { deadlineFor, KEEP, limitOf, PATIENCE } from './time.ts';

export const SEATS = 4;
const NAMES = ['あき', 'はる', 'なつ', 'ふゆ'];
export const NAME_LENGTH = 8;

/** 今の時刻も、偶然と同じように外から渡す。 */
export interface RoomContext extends MatchContext {
  readonly now: number;
}

/** 部屋にいる1人。きょうだいと同じ値で見分ける。 */
export interface Member {
  readonly id: SiblingId;
  /** 決めるまではnull。 */
  readonly avatar: Avatar | null;
  readonly ready: boolean;
  readonly presence: 'here' | 'away' | 'quit';
  readonly awaySince: number | null;
  /** おまかせで進めることになっている。戻ると、自分で選べる。 */
  readonly entrusted: boolean;
  /** 結果発表の後で「もう一度」を選んだ。 */
  readonly again: boolean;
}

/** 1人が今することと、その時間。 */
interface Clock {
  readonly task: string;
  readonly given: number;
  /** 選択肢が出た時刻。会話を見ている間はnull。 */
  readonly from: number | null;
}

export type Vote = 'wait' | 'entrust';
type BySibling<T> = Readonly<Record<SiblingId, T>>;

/** 部屋で進んでいる対戦。 */
export interface Play {
  /** 部屋で何回目の対戦か。 */
  readonly number: number;
  readonly state: MatchState;
  readonly avatars: BySibling<Avatar>;
  readonly clocks: BySibling<Clock>;
  /** 通信が切れた人ごとの、残った人の答え。 */
  readonly votes: BySibling<BySibling<Vote>>;
  /** おまかせで選んだ場面。 */
  readonly entrusted: readonly EntrustedChoice[];
}

export interface EntrustedChoice {
  readonly sibling: SiblingId;
  readonly sceneId: string;
}

/** 部屋（集約ルート）。保存できるよう、ただのデータだけで表す。 */
export interface Room {
  readonly code: string;
  readonly hostId: SiblingId | null;
  readonly lifeLength: LifeLength;
  /** 入った順に並べる。 */
  readonly members: readonly Member[];
  /** これまでに入った人の数。 */
  readonly joined: number;
  readonly plays: number;
  readonly play: Play | null;
  /** だれもいなくなった時刻。いる間はnull。 */
  readonly emptySince: number | null;
}

export type Closed = 'full' | 'playing';

export const createRoom = (code: string, now: number): Room => ({
  code,
  hostId: null,
  lifeLength: 'short',
  members: [],
  joined: 0,
  plays: 0,
  play: null,
  emptySince: now,
});

const findMember = (room: Room, id: SiblingId): Member => {
  const member = room.members.find((each) => each.id === id);
  if (!member) throw new RuleViolation('この部屋にいません');
  return member;
};

const changeMember = (
  room: Room,
  id: SiblingId,
  change: Partial<Member>,
): Room => ({
  ...room,
  members: room.members.map((member) =>
    member.id === id ? { ...member, ...change } : member,
  ),
});

const isHere = ({ presence }: Member) => presence === 'here';
const isPlaying = ({ play }: Room) =>
  play !== null && play.state.phase.kind !== 'finished';

/** 外れた人が部屋を作った人なら、いちばん先に入った人が引き継ぐ。 */
const remove = (room: Room, id: SiblingId): Room => {
  const members = room.members.filter((member) => member.id !== id);
  const hostId = room.hostId === id ? (members[0]?.id ?? null) : room.hostId;
  return { ...room, members, hostId };
};

/** 対戦が始まる前だけ、できること。 */
const assertLobby = (room: Room) => {
  if (room.play) throw new RuleViolation('対戦が始まっています');
};
const assertHost = (room: Room, id: SiblingId) => {
  if (room.hostId !== id) {
    throw new RuleViolation('部屋を作った人だけが決められます');
  }
};

/** 新しい人が入れない理由。入れるならnull。 */
export const closedTo = (room: Room): Closed | null => {
  if (room.play) return 'playing';
  return room.members.length >= SEATS ? 'full' : null;
};

export function join(
  room: Room,
  context: RoomContext,
): { readonly room: Room; readonly id: SiblingId } {
  const current = tick(room, context);
  const closed = closedTo(current);
  if (closed) throw new RuleViolation(closed);
  const joined = current.joined + 1;
  const id = `p${joined}`;
  const member: Member = {
    id,
    avatar: null,
    ready: false,
    presence: 'here',
    awaySince: null,
    entrusted: false,
    again: false,
  };
  const next = {
    ...current,
    joined,
    hostId: current.hostId ?? id,
    members: [...current.members, member],
  };
  return { room: tick(next, context), id };
}

export function decideAvatar(room: Room, id: SiblingId, avatar: Avatar): Room {
  assertLobby(room);
  findMember(room, id);
  const others = room.members.filter((member) => member.id !== id);
  if (others.some((other) => other.avatar?.own === avatar.own)) {
    throw new RuleViolation('その色は、ほかの人が使っています');
  }
  const names = others.map((other) => other.avatar?.name);
  const name =
    [...avatar.name.trim()].slice(0, NAME_LENGTH).join('') ||
    (NAMES.find((each) => !names.includes(each)) ?? '');
  return changeMember(room, id, { avatar: { ...avatar, name }, ready: false });
}

export function setReady(room: Room, id: SiblingId, ready: boolean): Room {
  assertLobby(room);
  if (!findMember(room, id).avatar) {
    throw new RuleViolation('先に、自分の分身を決めてください');
  }
  return changeMember(room, id, { ready });
}

export function chooseLength(
  room: Room,
  id: SiblingId,
  lifeLength: LifeLength,
): Room {
  assertLobby(room);
  assertHost(room, id);
  return { ...room, lifeLength };
}

export const canStart = ({ members, play }: Room): boolean =>
  !play && members.length >= 2 && members.every(({ ready }) => ready);

const startPlay = (room: Room, context: RoomContext): Room => {
  const siblings = room.members.flatMap(({ id, avatar }) =>
    avatar ? [{ id, name: avatar.name, avatar }] : [],
  );
  const number = room.plays + 1;
  const state = startMatch(
    {
      lifeLength: room.lifeLength,
      siblings,
      previous: room.play ? lastMatchOf(room.play.state) : undefined,
    },
    context,
  );
  return settle(
    {
      ...room,
      plays: number,
      members: room.members.map((member) => ({ ...member, again: false })),
      play: {
        number,
        state,
        avatars: Object.fromEntries(
          siblings.map(({ id, avatar }) => [id, avatar]),
        ),
        clocks: {},
        votes: {},
        entrusted: [],
      },
    },
    context,
  );
};

export function start(room: Room, id: SiblingId, context: RoomContext): Room {
  const current = room.play ? room : tick(room, context);
  assertHost(current, id);
  if (!canStart(current))
    throw new RuleViolation('まだ、全員の準備がそろっていません');
  return startPlay(current, context);
}

/** 今することを見分ける値。同じことをしている間は変わらない。 */
const markOf = (
  { milestoneIndex, round, records }: MatchState,
  task: Task,
): string => {
  // 勝負のすぐ後に家族の行事が始まることがあるので、何回目のミニゲームかも見る。
  const contests =
    task.kind === 'playMinigame'
      ? [records.filter(({ type }) => type === 'contested').length]
      : [];
  // マスの一覧まで入れると、端末から届く通信の長さの上限を超える。番は、1回に1人1度だけ来る。
  const what =
    task.kind === 'chooseSpot'
      ? { kind: task.kind, rolled: task.reachable.length > 0 }
      : task;
  return JSON.stringify([milestoneIndex, round, what, ...contests]);
};

/** 保存済みの時計は変えず、端末とやり取りする印で対戦を区別する。 */
export const taskMark = ({ play }: Room, id: SiblingId): string => {
  const clock = play?.clocks[id];
  return play && clock ? `${play.number}:${clock.task}` : '';
};

const deadlineOf = (state: MatchState, id: SiblingId, clock: Clock) => {
  const { task } = viewFor(state, id);
  return deadlineFor(task, clock.given, clock.from);
};

/** 残り時間。まだ数え始めていないか、することがないときはnull。 */
export const timeLeft = (
  { play }: Room,
  id: SiblingId,
  now: number,
): number | null => {
  const clock = play?.clocks[id];
  if (!play || !clock || clock.from === null) return null;
  return Math.max(0, deadlineOf(play.state, id, clock) - now);
};

/** することが変わった人の時間を、数え直す。 */
const wind = (room: Room, play: Play, now: number): Play => ({
  ...play,
  clocks: Object.fromEntries(
    play.state.siblings.flatMap(({ id }) => {
      const { task } = viewFor(play.state, id);
      if (limitOf(task) === null) return [];
      const mark = markOf(play.state, task);
      const clock = play.clocks[id];
      if (clock?.task === mark) return [[id, clock]];
      const isWatching = room.members.some(
        (member) => member.id === id && isHere(member),
      );
      return [[id, { task: mark, given: now, from: isWatching ? null : now }]];
    }),
  ),
});

/** いない人の代わりに、1つ選ぶ。 */
const chooseFor = (play: Play, id: SiblingId, context: RoomContext): Play => {
  const view = viewFor(play.state, id);
  const action = entrust(view, context.catalog, context.random);
  if (!action) return play;
  const { task } = view;
  return {
    ...play,
    state: act(play.state, id, action, context),
    entrusted:
      task.kind === 'chooseScene'
        ? [...play.entrusted, { sibling: id, sceneId: task.sceneId }]
        : play.entrusted,
  };
};

/** おまかせの人と、時間が過ぎた人の分を決めて、進めるところまで進める。 */
const settle = (room: Room, context: RoomContext): Room => {
  if (!room.play) return room;
  let play = wind(room, room.play, context.now);
  for (;;) {
    const { state, clocks } = play;
    const isEntrusted = (id: SiblingId) =>
      room.members.some((member) => member.id === id && member.entrusted);
    // 全員で選ぶ間は、途中で戻れば自分で選べるよう、ほかの人が決めるまで待つ。
    const isTheirTurn = Object.keys(clocks).every(isEntrusted);
    const next = Object.entries(clocks).find(
      ([id, clock]) =>
        (isTheirTurn && isEntrusted(id)) ||
        deadlineOf(state, id, clock) <= context.now,
    );
    if (!next) return { ...room, play };
    play = wind(room, chooseFor(play, next[0], context), context.now);
  }
};

const shift = (time: number | null, by: number) =>
  time === null ? null : time + by;

/** だれもいなかった間は、時間がたたなかったことにする。 */
const resume = (room: Room, now: number): Room => {
  const { emptySince, play } = room;
  if (emptySince === null) return room;
  const by = now - emptySince;
  return {
    ...room,
    emptySince: null,
    members: room.members.map((member) => ({
      ...member,
      awaySince: shift(member.awaySince, by),
    })),
    play: play && {
      ...play,
      clocks: Object.fromEntries(
        Object.entries(play.clocks).map(([id, clock]) => [
          id,
          {
            ...clock,
            given: clock.given + by,
            from: shift(clock.from, by),
          },
        ]),
      ),
    },
  };
};

const startClock = (room: Room, id: SiblingId, now: number): Room => {
  const { play } = room;
  const clock = play?.clocks[id];
  if (!play || !clock || clock.from !== null) return room;
  const clocks = { ...play.clocks, [id]: { ...clock, from: now } };
  return { ...room, play: { ...play, clocks } };
};

const isLate = ({ awaySince }: Member, now: number) =>
  awaySince !== null && now >= awaySince + PATIENCE;

/** 残った人が、おまかせで進めるかを決められる相手。 */
export const absentees = (room: Room, now: number): SiblingId[] =>
  isPlaying(room)
    ? room.members
        .filter(
          (member) =>
            member.presence === 'away' &&
            !member.entrusted &&
            isLate(member, now),
        )
        .map(({ id }) => id)
    : [];

/** 残った人の半分以上が選んだら、おまかせにする。 */
const countVotes = (room: Room, now: number): Room => {
  const here = room.members.filter(isHere);
  return absentees(room, now).reduce((next, id) => {
    const votes = room.play?.votes[id] ?? {};
    const count = here.filter((voter) => votes[voter.id] === 'entrust').length;
    return count > 0 && count * 2 >= here.length
      ? changeMember(next, id, { entrusted: true })
      : next;
  }, room);
};

/** 結果発表の後、いる人の全員が「もう一度」を選んだか。 */
const everyoneAgain = (room: Room): boolean => {
  const here = room.members.filter(isHere);
  return (
    room.play?.state.phase.kind === 'finished' &&
    here.length >= 2 &&
    here.every(({ again }) => again)
  );
};
const withoutGone = (room: Room): Room =>
  room.members
    .filter((member) => !isHere(member))
    .reduce((rest, { id }) => remove(rest, id), room);

/** 時間がたったことによる変化を、すべて済ませる。 */
export function tick(room: Room, context: RoomContext): Room {
  const { now } = context;
  if (!room.members.some(isHere)) {
    // 始まる前の部屋からは、だれもいなくても外れる。
    const left = room.play
      ? room
      : room.members
          .filter((member) => isLate(member, now))
          .reduce((next, { id }) => remove(next, id), room);
    return { ...left, emptySince: room.emptySince ?? now };
  }
  const present = resume(room, now);
  if (everyoneAgain(present)) return startPlay(withoutGone(present), context);
  if (present.play) return settle(countVotes(present, now), context);
  return present.members
    .filter((member) => isLate(member, now))
    .reduce((next, { id }) => remove(next, id), present);
}

/** 次に、時間がたったことで変わるとき。なければnull。 */
export const nextChange = (room: Room, now: number): number | null => {
  const lobby = room.play === null;
  if (room.emptySince !== null) {
    const removals = lobby
      ? room.members.map(({ awaySince }) => (awaySince ?? now) + PATIENCE)
      : [];
    return Math.min(...removals, room.emptySince + KEEP);
  }
  const { play } = room;
  const times = [
    ...room.members.flatMap(({ presence, awaySince }) =>
      presence === 'away' && awaySince !== null ? [awaySince + PATIENCE] : [],
    ),
    ...(play
      ? Object.entries(play.clocks).map(([id, clock]) =>
          deadlineOf(play.state, id, clock),
        )
      : []),
  ].filter((time) => time > now);
  return times.length > 0 ? Math.min(...times) : null;
};

export const isExpired = ({ emptySince }: Room, now: number): boolean =>
  emptySince !== null && now >= emptySince + KEEP;

export function disconnect(
  room: Room,
  id: SiblingId,
  context: RoomContext,
): Room {
  if (!isHere(findMember(room, id))) return room;
  const away = changeMember(room, id, {
    presence: 'away',
    awaySince: context.now,
  });
  // 会話を見ている途中だった人も、ここから時間を数える。
  return tick(startClock(away, id, context.now), context);
}

/** 同じ端末から戻る。おまかせは終わり、次の選択から自分で選ぶ。 */
export function comeBack(
  room: Room,
  id: SiblingId,
  context: RoomContext,
): Room {
  findMember(room, id);
  const back = changeMember(resume(room, context.now), id, {
    presence: 'here',
    awaySince: null,
    entrusted: false,
  });
  const { play } = back;
  if (!play) return tick(back, context);
  const votes = { ...play.votes, [id]: {} };
  // いない間に過ぎた時間は数えず、選択肢が出てから数え直す。
  const clock = play.clocks[id];
  const clocks = clock
    ? { ...play.clocks, [id]: { ...clock, given: context.now, from: null } }
    : play.clocks;
  return tick({ ...back, play: { ...play, votes, clocks } }, context);
}

/** 自分から部屋を出る。対戦の途中なら、きょうだいはおまかせで最後まで進む。 */
export function leave(room: Room, id: SiblingId, context: RoomContext): Room {
  findMember(room, id);
  if (!isPlaying(room)) {
    const rest = remove(room, id);
    const play = rest.members.length > 0 ? rest.play : null;
    return tick({ ...rest, play }, context);
  }
  const left = changeMember(room, id, {
    presence: 'quit',
    awaySince: null,
    entrusted: true,
  });
  if (left.members.every(({ presence }) => presence === 'quit')) {
    return {
      ...left,
      members: [],
      hostId: null,
      play: null,
      emptySince: context.now,
    };
  }
  return tick(left, context);
}

const playOf = ({ play }: Room): Play => {
  if (!play) throw new RuleViolation('対戦は始まっていません');
  return play;
};

/** 自分で選ぶ。markは、何に対する選択かを表す。過ぎたことへの選択は使わない。 */
export function choose(
  room: Room,
  id: SiblingId,
  action: Action,
  mark: string,
  context: RoomContext,
): Room {
  const current = tick(room, context);
  const play = playOf(current);
  if (taskMark(current, id) !== mark) return current;
  const state = act(play.state, id, action, context);
  return settle({ ...current, play: { ...play, state } }, context);
}

/** 会話が終わり、選択肢が出た。ここから時間を数える。 */
export const arrive = (
  room: Room,
  id: SiblingId,
  mark: string,
  context: RoomContext,
): Room => {
  if (taskMark(room, id) !== mark) return room;
  const current = tick(room, context);
  // 期限で次の選択に移ったら、前の表示通知は使わない。
  return taskMark(current, id) === mark
    ? startClock(current, id, context.now)
    : current;
};

export function vote(
  room: Room,
  voter: SiblingId,
  absentee: SiblingId,
  answer: Vote,
  context: RoomContext,
): Room {
  const play = playOf(room);
  if (!absentees(room, context.now).includes(absentee)) return room;
  const votes = {
    ...play.votes,
    [absentee]: { ...play.votes[absentee], [voter]: answer },
  };
  return tick({ ...room, play: { ...play, votes } }, context);
}

/** 結果発表の後、いる人の全員が選んだら、同じ部屋で新しい対戦を始める。 */
export function playAgain(
  room: Room,
  id: SiblingId,
  context: RoomContext,
): Room {
  if (playOf(room).state.phase.kind !== 'finished') {
    throw new RuleViolation('まだ、対戦の途中です');
  }
  return tick(changeMember(room, id, { again: true }), context);
}
