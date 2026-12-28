import type { Action } from '../domain/match/action.ts';
import { NO_RECORD } from '../domain/minigame/contest.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import type { Game } from './game.ts';
import type {
  ClientMessage,
  Pace,
  PlayView,
  Reaction,
  RoomView,
  ServerMessage,
} from './room-protocol.ts';

/** 部屋とのつながり。つなぎ直しは、つながりの側で受け持つ。 */
export interface RoomLink {
  readonly room: () => RoomView | null;
  readonly isConnected: () => boolean;
  readonly send: (message: ClientMessage) => void;
  /** 部屋の様子か、つながりが変わった。戻り値で、聞くのをやめる。 */
  readonly onChange: (listener: () => void) => () => void;
  /** 部屋の様子のほかに、届いた言葉。 */
  readonly onTold: (listener: (message: ServerMessage) => void) => () => void;
}

/** 時間切れの記録は、そのままでは文字にして送れない。 */
const sendable = (action: Action): Action =>
  action.kind === 'play' && !Number.isFinite(action.score)
    ? { ...action, score: NO_RECORD }
    : action;

/** 部屋で進んでいる対戦を、画面から使う形にする。 */
export function onlineGame(link: RoomLink, clock: () => number): Game {
  const roomNow = (): { room: RoomView; play: PlayView } => {
    const room = link.room();
    if (!room?.play) throw new Error('対戦していません');
    return { room, play: room.play };
  };
  const first = roomNow();
  const me = first.room.me;

  // 途中で部屋の対戦が終わっても、最後に見えていたものを返す。
  let last = first;
  let receivedAt = clock();
  let arrived = '';
  let wasLost = false;
  let myPace: Pace | null = null;
  let present: readonly SiblingId[] = [];
  const paces = new Map<string, number>();
  const changed: (() => void)[] = [];
  const paced: (() => void)[] = [];
  const reacted: ((from: SiblingId, reaction: Reaction) => void)[] = [];

  const presentIn = ({ room }: typeof first) =>
    room.members
      .filter(({ presence }) => presence === 'here')
      .map(({ id }) => id);

  const stops = [
    link.onChange(() => {
      const room = link.room();
      if (room?.play && room !== last.room) {
        last = { room, play: room.play };
        receivedAt = clock();
      }
      // 部屋は、つなぎ直した人の時間を数え直すので、選択肢が出ていることをもう一度伝える。
      if (!link.isConnected()) wasLost = true;
      else if (wasLost) {
        wasLost = false;
        const { mark } = last.play;
        if (mark !== '' && mark === arrived)
          link.send({ type: 'arrive', mark });
      }
      // つなぎ直した人にも、今どこを見ているかがわかるようにする。
      const now = presentIn(last);
      if (myPace && now.some((id) => id !== me && !present.includes(id))) {
        link.send({ type: 'pace', pace: myPace });
      }
      present = now;
      for (const listener of changed) listener();
      // いなくなった人を、待ち続けない。
      for (const listener of paced) listener();
    }),
    link.onTold((message) => {
      if (message.type === 'pace') {
        const { from, pace } = message;
        const key = `${from} ${pace.talk}`;
        paces.set(key, Math.max(paces.get(key) ?? 0, pace.line));
        for (const listener of paced) listener();
      } else if (message.type === 'reacted') {
        for (const listener of reacted) {
          listener(message.from, message.reaction);
        }
      }
    }),
  ];
  present = presentIn(last);

  const memberOf = (id: SiblingId) =>
    last.room.members.find((member) => member.id === id);

  return {
    me,
    avatarOf: (id) => {
      const avatar = last.play.avatars[id];
      if (!avatar) throw new Error(`分身がありません: ${id}`);
      return avatar;
    },
    personalityOf: () => null,
    view: () => last.play.view,
    act: (action) =>
      link.send({
        type: 'act',
        mark: last.play.mark,
        action: sendable(action),
      }),
    results: () => last.play.results,
    entrusted: () => last.play.entrusted,
    onChange: (listener) => changed.push(listener),
    stop: () => {
      for (const stop of stops) stop();
    },
    friends: {
      present: () => presentIn(last),
      presenceOf: (id) => memberOf(id)?.presence ?? 'quit',
      isEntrusted: (id) => memberOf(id)?.entrusted ?? true,
      isConnected: link.isConnected,
      arrive: () => {
        const { mark } = last.play;
        if (mark === '' || mark === arrived) return;
        arrived = mark;
        link.send({ type: 'arrive', mark });
      },
      timeLeft: () => {
        const { left } = last.play;
        return left === null
          ? null
          : Math.max(0, left - (clock() - receivedAt));
      },
      tellPace: (pace) => {
        myPace = pace;
        link.send({ type: 'pace', pace });
      },
      paceOf: (id, talk) => paces.get(`${id} ${talk}`) ?? 0,
      react: (reaction) => link.send({ type: 'react', reaction }),
      onPace: (listener) => paced.push(listener),
      onReact: (listener) => reacted.push(listener),
      absentees: () => last.play.absentees,
      vote: (absentee, vote) => link.send({ type: 'vote', absentee, vote }),
      again: () =>
        last.room.members.filter(({ again }) => again).map(({ id }) => id),
      playAgain: () => link.send({ type: 'again' }),
      leave: () => link.send({ type: 'leave' }),
    },
  };
}
