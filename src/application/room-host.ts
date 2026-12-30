import { lifeCatalog } from '../domain/life-catalog/catalog.ts';
import type { LifeCatalog } from '../domain/life-catalog/types.ts';
import { renewTurn } from '../domain/match/match.ts';
import { RuleViolation } from '../domain/match/match-state.ts';
import { viewFor } from '../domain/match/view.ts';
import {
  absentees,
  arrive,
  canStart,
  choose,
  chooseLength,
  closedTo,
  comeBack,
  createRoom,
  decideAvatar,
  disconnect,
  isExpired,
  join,
  leave,
  nextChange,
  playAgain,
  type Room,
  type RoomContext,
  setReady,
  start,
  taskMark,
  tick,
  timeLeft,
  vote,
} from '../domain/room/room.ts';
import type { Random, SiblingId } from '../domain/shared/types.ts';
import { resultsOf } from './results.ts';
import type {
  ClientMessage,
  Refusal,
  RoomView,
  ServerMessage,
} from './room-protocol.ts';

const VERSION = 4;

/** 部屋の保存。鍵は、本人の端末のほかには渡さない。 */
export interface SavedRoom {
  readonly version: typeof VERSION;
  readonly room: Room;
  /** 端末の鍵ごとの、部屋にいる人。 */
  readonly tokens: Readonly<Record<string, SiblingId>>;
}

export interface Delivery {
  readonly to: SiblingId;
  readonly message: ServerMessage;
}

export type Entrance =
  | { readonly id: SiblingId; readonly token: string }
  | { readonly refused: Refusal };

export interface RoomTools {
  readonly random: Random;
  /** 推測できない文字を作る。 */
  readonly newToken: () => string;
  readonly catalog?: LifeCatalog;
}

const isSaved = (saved: unknown): saved is SavedRoom =>
  typeof saved === 'object' &&
  saved !== null &&
  'version' in saved &&
  saved.version === VERSION;

export const openRoom = (code: string, now: number): SavedRoom => ({
  version: VERSION,
  room: createRoom(code, now),
  tokens: {},
});

const viewOf = (
  room: Room,
  me: SiblingId,
  now: number,
  catalog: LifeCatalog,
): RoomView => {
  const { play } = room;
  const isBorn = play?.state.siblings.some(({ id }) => id === me);
  const results = play && resultsOf(play.state, catalog);
  return {
    code: room.code,
    me,
    hostId: room.hostId,
    lifeLength: room.lifeLength,
    canStart: canStart(room),
    members: room.members.map(
      ({ id, avatar, ready, presence, entrusted, again }) => ({
        id,
        avatar,
        ready,
        presence,
        entrusted,
        again,
      }),
    ),
    play:
      play && isBorn
        ? {
            number: play.number,
            view: viewFor(play.state, me),
            avatars: play.avatars,
            mark: taskMark(room, me),
            left: timeLeft(room, me, now),
            absentees: absentees(room, now)
              .filter((id) => id !== me)
              .map((id) => ({ id, myVote: play.votes[id]?.[me] ?? null })),
            results,
            entrusted: results ? play.entrusted : [],
          }
        : null,
  };
};

const presentIn = (room: Room | undefined): SiblingId[] =>
  (room?.members ?? [])
    .filter(({ presence }) => presence === 'here')
    .map(({ id }) => id);

export interface RoomHost {
  /** 保存するもの。部屋がなければnull。 */
  readonly saved: () => SavedRoom | null;
  /** 次に起こしてほしい時刻。 */
  readonly nextChange: (now: number) => number | null;
  readonly enter: (token: string | null, now: number) => Entrance;
  readonly receive: (
    from: SiblingId,
    message: ClientMessage,
    now: number,
  ) => readonly Delivery[];
  /** 通信が切れた。 */
  readonly drop: (id: SiblingId, now: number) => void;
  /** 時間がたった。 */
  readonly wake: (now: number) => void;
  /** いる人の全員に、それぞれの見え方を配る。 */
  readonly everyone: (now: number) => readonly Delivery[];
}

/** 部屋を1つ動かす。通信や保存の方法は知らず、届けるものを返すだけにする。 */
export function hostRoom(
  initial: unknown,
  { random, newToken, catalog = lifeCatalog }: RoomTools,
): RoomHost {
  let saved = isSaved(initial) ? initial : null;
  const play = saved?.room.play;
  if (saved && play) {
    const state = renewTurn(play.state, { catalog, random });
    saved = { ...saved, room: { ...saved.room, play: { ...play, state } } };
  }
  const at = (now: number): RoomContext => ({ catalog, random, now });
  const update = (room: Room) => {
    if (saved) saved = { ...saved, room };
  };

  const everyone = (now: number): Delivery[] => {
    const room = saved?.room;
    if (!room) return [];
    return presentIn(room).map((id) => ({
      to: id,
      message: { type: 'room', room: viewOf(room, id, now, catalog) },
    }));
  };

  /** 部屋の状態は変えず、いる人に伝えるだけのこと。 */
  const tell = (message: ServerMessage): Delivery[] =>
    presentIn(saved?.room).map((to) => ({ to, message }));

  const change = (
    room: Room,
    from: SiblingId,
    message: ClientMessage,
    now: number,
  ): Room => {
    const context = at(now);
    switch (message.type) {
      case 'avatar':
        return decideAvatar(room, from, message.avatar);
      case 'ready':
        return setReady(room, from, message.ready);
      case 'length':
        return chooseLength(room, from, message.lifeLength);
      case 'start':
        return start(room, from, context);
      case 'leave':
        return leave(room, from, context);
      case 'arrive':
        return arrive(room, from, message.mark, context);
      case 'act':
        return choose(room, from, message.action, message.mark, context);
      case 'vote':
        return vote(room, from, message.absentee, message.vote, context);
      case 'again':
        return playAgain(room, from, context);
      default:
        return room;
    }
  };

  return {
    saved: () => saved,
    nextChange: (now) => saved && nextChange(saved.room, now),
    enter: (token, now) => {
      if (!saved || isExpired(saved.room, now)) return { refused: 'unknown' };
      update(tick(saved.room, at(now)));
      const { room, tokens } = saved;
      const known = token === null ? undefined : tokens[token];
      if (token !== null && room.members.some(({ id }) => id === known)) {
        const id = known ?? '';
        update(comeBack(room, id, at(now)));
        return { id, token };
      }
      const closed = closedTo(room);
      if (closed) return { refused: closed };
      const joined = join(room, at(now));
      const fresh = newToken();
      saved = {
        ...saved,
        room: joined.room,
        tokens: { ...tokens, [fresh]: joined.id },
      };
      return { id: joined.id, token: fresh };
    },
    receive: (from, message, now) => {
      if (!saved || !presentIn(saved.room).includes(from)) return [];
      if (message.type === 'pace') {
        return tell({ type: 'pace', from, pace: message.pace });
      }
      if (message.type === 'react') {
        return tell({ type: 'reacted', from, reaction: message.reaction });
      }
      try {
        // 操作を断る場合にも、待合中の退室と役目の引き継ぎは保存する。
        if (!saved.room.play) update(tick(saved.room, at(now)));
        update(change(saved.room, from, message, now));
      } catch (error) {
        if (!(error instanceof RuleViolation)) throw error;
        return [
          { to: from, message: { type: 'sorry', text: error.message } },
          ...everyone(now),
        ];
      }
      return everyone(now);
    },
    drop: (id, now) => {
      if (saved?.room.members.some((member) => member.id === id)) {
        update(disconnect(saved.room, id, at(now)));
      }
    },
    wake: (now) => {
      if (!saved) return;
      if (isExpired(saved.room, now)) saved = null;
      else update(tick(saved.room, at(now)));
    },
    everyone,
  };
}
