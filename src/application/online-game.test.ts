import { describe, expect, it } from 'vitest';
import { NO_RECORD } from '../domain/minigame/contest.ts';
import { onlineGame, type RoomLink } from './online-game.ts';
import type { ClientMessage, RoomView } from './room-protocol.ts';

/** 送った言葉を覚えておく、にせのつながり。 */
const fakeLink = () => {
  const sent: ClientMessage[] = [];
  const listeners: (() => void)[] = [];
  let connected = true;
  const roomAt = (mark: string) =>
    ({ me: 'あき', members: [], play: { mark } }) as unknown as RoomView;
  let room = roomAt('1');
  const link: RoomLink = {
    room: () => room,
    isConnected: () => connected,
    send: (message) => {
      if (connected) sent.push(message);
    },
    onChange: (listener) => {
      listeners.push(listener);
      return () => undefined;
    },
    onTold: () => () => undefined,
  };
  const change = (isConnected: boolean, mark = '1') => {
    connected = isConnected;
    if (isConnected) room = roomAt(mark);
    for (const listener of listeners) listener();
  };
  return { sent, link, change };
};
const arrivals = (sent: readonly ClientMessage[]) =>
  sent.filter(({ type }) => type === 'arrive');

describe('部屋で進む対戦', () => {
  it('選択肢が出たことは、1回だけ伝える', () => {
    const { sent, link, change } = fakeLink();
    const { friends } = onlineGame(link, () => 0);
    friends?.arrive();
    change(true);
    friends?.arrive();
    expect(arrivals(sent)).toEqual([{ type: 'arrive', mark: '1' }]);
  });

  it('同じ選択肢が出ている間につなぎ直すと、もう一度伝える', () => {
    const { sent, link, change } = fakeLink();
    onlineGame(link, () => 0).friends?.arrive();
    change(false);
    change(true);
    change(true);
    expect(arrivals(sent)).toHaveLength(2);
  });

  it('つなぎ直した後で、まだ出ていない選択肢のことは伝えない', () => {
    const { sent, link, change } = fakeLink();
    onlineGame(link, () => 0).friends?.arrive();
    change(false);
    change(true, '2');
    expect(arrivals(sent)).toHaveLength(1);
  });

  it('ミニゲームの時間切れは、送れる数にして伝える', () => {
    const { sent, link } = fakeLink();
    onlineGame(link, () => 0).act({ kind: 'play', score: -Infinity });
    expect(sent).toEqual([
      { type: 'act', mark: '1', action: { kind: 'play', score: NO_RECORD } },
    ]);
  });
});
