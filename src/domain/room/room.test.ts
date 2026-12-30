import { describe, expect, it } from 'vitest';
import { type Avatar, initialAvatar } from '../avatar/index.ts';
import { entrust } from '../computer/autopilot.ts';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import type { LifeRecord } from '../match/match-state.ts';
import { viewFor } from '../match/view.ts';
import {
  absentees,
  arrive,
  canStart,
  choose,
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
  setReady,
  start,
  taskMark,
  tick,
  timeLeft,
  vote,
} from './room.ts';
import { KEEP, PATIENCE } from './time.ts';

const MINUTE = 60_000;
const COLORS = ['藍', '朱', '若草', '藤'] as const;
const seeded = (seed: number) => {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value / 2147483648;
  };
};
const random = seeded(3);
const at = (now: number) => ({ catalog: lifeCatalog, random, now });
const look = (more: Partial<Avatar>): Avatar => ({ ...initialAvatar, ...more });

const lobby = (count: number): Room => {
  let room = createRoom('123456', 0);
  for (const own of COLORS.slice(0, count)) {
    const joined = join(room, at(0));
    room = decideAvatar(joined.room, joined.id, look({ name: '', own }));
  }
  return room;
};
const playing = (count: number): Room =>
  start(
    lobby(count).members.reduce(
      (room, { id }) => setReady(room, id, true),
      lobby(count),
    ),
    'p1',
    at(0),
  );

const stateOf = ({ play }: Room) => {
  if (!play) throw new Error('対戦していない');
  return play.state;
};
const presenceOf = (room: Room, id: string) =>
  room.members.find((member) => member.id === id)?.presence;

/** 指定の人のうち、することがある人が1つ選ぶ。だれもいなければ、そのまま返す。 */
const step = (room: Room, ids: readonly string[], now: number): Room => {
  const id = ids.find((each) => taskMark(room, each) !== '');
  if (!id) return room;
  const action = entrust(viewFor(stateOf(room), id), lifeCatalog, random);
  if (!action) throw new Error('することがない');
  return choose(room, id, action, taskMark(room, id), at(now));
};
const finish = (room: Room, ids: readonly string[]): Room => {
  let next = room;
  for (let i = 0; i < 1000; i += 1) {
    const after = step(next, ids, 0);
    if (after === next) break;
    next = after;
  }
  return next;
};

describe('集まる', () => {
  it('名前がないときは、まだ使っていない名前になる', () => {
    expect(lobby(4).members.map(({ avatar }) => avatar?.name)).toEqual([
      'あき',
      'はる',
      'なつ',
      'ふゆ',
    ]);
  });

  it('長い名前は8文字までになる', () => {
    const room = decideAvatar(
      lobby(1),
      'p1',
      look({ name: ' あいうえおかきくけこ ' }),
    );
    expect(room.members[0]?.avatar?.name).toBe('あいうえおかきく');
  });

  it('ほかの人の色は使えない', () => {
    expect(() => decideAvatar(lobby(2), 'p2', look({ own: '藍' }))).toThrow(
      '色',
    );
  });

  it('分身を決め直すと、準備もやり直す', () => {
    const ready = setReady(lobby(2), 'p1', true);
    expect(decideAvatar(ready, 'p1', look({})).members[0]?.ready).toBe(false);
  });

  it('分身を決めるまでは、準備を終えられない', () => {
    const { room, id } = join(createRoom('1', 0), at(0));
    expect(() => setReady(room, id, true)).toThrow('分身');
  });

  it('部屋にいない人は、何もできない', () => {
    expect(() => setReady(lobby(2), 'p9', true)).toThrow('いません');
  });

  it('部屋を作った人だけが始められる', () => {
    const room = ['p1', 'p2'].reduce(
      (next, id) => setReady(next, id, true),
      lobby(2),
    );
    expect(canStart(room)).toBe(true);
    expect(() => start(room, 'p2', at(0))).toThrow('部屋を作った人');
    expect(canStart(start(room, 'p1', at(0)))).toBe(false);
  });

  it('全員が閉じても、1分たてば席が空く', () => {
    const away = lobby(4).members.reduce(
      (room, { id }) => disconnect(room, id, at(0)),
      lobby(4),
    );
    expect(closedTo(away)).toBe('full');
    expect(nextChange(away, 0)).toBe(PATIENCE);
    const { room, id } = join(away, at(PATIENCE));
    expect(room.members.map((member) => member.id)).toEqual([id]);
    expect(room.hostId).toBe(id);
  });
});

describe('選ぶ時間', () => {
  it('選択肢が出たと知らせるまで数えず、届かなくても、やがて進む', () => {
    const room = playing(2);
    expect(timeLeft(room, 'p1', 0)).toBeNull();
    const deadline = nextChange(room, 0) ?? 0;
    expect(deadline).toBe(7 * MINUTE);
    expect(stateOf(tick(room, at(deadline - 1))).phase.kind).toBe(
      'choosingGoals',
    );
    expect(stateOf(tick(room, at(deadline))).phase.kind).toBe('choosingFocus');
  });

  it('知らせてから数え、2回目の知らせでは延びない', () => {
    const mark = taskMark(playing(2), 'p1');
    const once = arrive(playing(2), 'p1', mark, at(1000));
    const twice = arrive(once, 'p1', mark, at(5000));
    expect(timeLeft(twice, 'p1', 5000)).toBe(2 * MINUTE - 4000);
    expect(arrive(once, 'p2', '前のこと', at(0))).toBe(once);
  });

  it('過ぎたことへの選択は使わない', () => {
    const room = playing(2);
    const [goalId = ''] = stateOf(room).siblings[0]?.goalCandidates ?? [];
    const action = { kind: 'chooseGoal', goalId } as const;
    const late = choose(room, 'p1', action, '前のこと', at(0));
    expect(stateOf(late).siblings[0]?.goalId).toBeNull();
  });
});

describe('いなくなった人', () => {
  it('だれもいない間は、時間がたたない', () => {
    const room = playing(2);
    const mark = taskMark(room, 'p1');
    const started = arrive(room, 'p1', mark, at(0));
    const empty = disconnect(
      disconnect(started, 'p1', at(MINUTE)),
      'p2',
      at(MINUTE),
    );
    expect(tick(empty, at(MINUTE + KEEP - 1)).play).toEqual(empty.play);
    expect(nextChange(empty, MINUTE)).toBe(MINUTE + KEEP);

    const back = comeBack(empty, 'p2', at(10 * MINUTE));
    expect(timeLeft(back, 'p1', 10 * MINUTE)).toBe(MINUTE);
    expect(absentees(back, 10 * MINUTE)).toEqual([]);
    expect(absentees(back, 11 * MINUTE)).toEqual(['p1']);
  });

  it('24時間たつと、続きは残らない', () => {
    const [a, b] = ['p1', 'p2'];
    const empty = disconnect(disconnect(playing(2), a, at(0)), b, at(0));
    expect(isExpired(empty, KEEP - 1)).toBe(false);
    expect(isExpired(empty, KEEP)).toBe(true);
    expect(isExpired(playing(2), KEEP)).toBe(false);
  });

  it('いる人や、1分たっていない人は、おまかせにできない', () => {
    const away = disconnect(playing(3), 'p3', at(0));
    expect(vote(away, 'p1', 'p3', 'entrust', at(MINUTE - 1))).toBe(away);
    expect(vote(away, 'p1', 'p2', 'entrust', at(MINUTE))).toBe(away);
  });

  it('いなくなった人が増えて半分に届いたら、おまかせになる', () => {
    let room = disconnect(playing(4), 'p4', at(0));
    room = vote(room, 'p1', 'p4', 'entrust', at(MINUTE));
    expect(absentees(room, MINUTE)).toEqual(['p4']);
    room = disconnect(room, 'p3', at(MINUTE));
    expect(room.members.find(({ id }) => id === 'p4')?.entrusted).toBe(true);
  });

  it('全員で選ぶ間は、ほかの人が決めるまで、おまかせで決めない', () => {
    const left = leave(playing(2), 'p2', at(0));
    expect(stateOf(left).siblings[1]?.goalId).toBeNull();
    const chosen = step(left, ['p1'], 0);
    expect(stateOf(chosen).siblings[1]?.goalId).not.toBeNull();
    expect(stateOf(chosen).phase.kind).toBe('choosingFocus');
  });

  it('1人が残れば、ほかの人がやめても最後まで進む', () => {
    let room = playing(4);
    for (const id of ['p2', 'p3', 'p4']) room = leave(room, id, at(0));
    const end = finish(room, ['p1']);
    expect(stateOf(end).phase.kind).toBe('finished');
    expect(presenceOf(end, 'p2')).toBe('quit');
    // やめた3人が選んだ道は、すべておまかせになる。
    expect(end.play?.entrusted).toHaveLength(
      stateOf(end).records.filter(
        ({ type, sibling }) => type === 'chose' && sibling !== 'p1',
      ).length,
    );
    // おまかせの人は、だれにも頼らない。
    expect(
      stateOf(end).records.filter(
        ({ type, sibling }) => type === 'helped' && sibling === 'p1',
      ),
    ).toEqual([]);
  });

  it('ミニゲームが2つ続いても、前の残り時間を引き継がない', () => {
    const room = playing(2);
    const play = room.play ?? expect.fail();
    const contest = {
      ...{ topic: 'stopwatch', players: ['p1', 'p2'] },
      ...{ scores: {}, tied: [], replays: {} },
    };
    const phase = { kind: 'familyEvent', contest } as const;
    const first = tick(
      { ...room, play: { ...play, state: { ...play.state, phase } } },
      at(0),
    );
    const started = first.play ?? expect.fail();
    const contested = {
      ...{ type: 'contested', milestone: 5, sibling: 'p1' },
      ...{ occasion: 'showdown', topic: 'stopwatch', ranking: [] },
    } as unknown as LifeRecord;
    const state = { ...started.state, records: [contested] };
    const second = tick({ ...first, play: { ...started, state } }, at(1000));

    expect(taskMark(second, 'p1')).not.toBe(taskMark(first, 'p1'));
  });

  it('同じ通信が2回切れても、時間は延びない', () => {
    const away = disconnect(playing(2), 'p2', at(0));
    expect(disconnect(away, 'p2', at(5000))).toBe(away);
  });
});

describe('もう一度', () => {
  it('対戦の途中では選べない', () => {
    expect(() => playAgain(playing(2), 'p1', at(0))).toThrow('途中');
    expect(() => playAgain(lobby(2), 'p1', at(0))).toThrow('始まって');
  });

  it('いない人を待たずに、残った全員で始める', () => {
    let room = finish(playing(3), ['p1', 'p2', 'p3']);
    room = disconnect(room, 'p3', at(0));
    room = playAgain(playAgain(room, 'p1', at(0)), 'p2', at(0));
    expect(room.play?.number).toBe(2);
    expect(room.members.map(({ id }) => id)).toEqual(['p1', 'p2']);
    expect(room.members.every(({ again }) => !again)).toBe(true);
  });

  it('まだ選んでいない人が出ていくと、残りの全員で始まる', () => {
    let room = finish(playing(3), ['p1', 'p2', 'p3']);
    room = playAgain(playAgain(room, 'p1', at(0)), 'p2', at(0));
    expect(room.play?.number).toBe(1);
    expect(leave(room, 'p3', at(0)).play?.number).toBe(2);
  });

  it('全員が出ると、その部屋の対戦は残らない', () => {
    let room = finish(playing(2), ['p1', 'p2']);
    for (const id of ['p1', 'p2']) room = leave(room, id, at(0));
    expect(room.play).toBeNull();
    expect(closedTo(room)).toBeNull();
  });
});

describe('退室と開始の順序', () => {
  it.each([PATIENCE - 1, PATIENCE, PATIENCE + 1])(
    '切断から%iミリ秒で開始する',
    (now) => {
      const initial = lobby(3);
      const ready = initial.members.reduce(
        (room, { id }) => setReady(room, id, true),
        initial,
      );
      const away = disconnect(ready, 'p3', at(0));
      for (const room of [away, tick(away, at(now))]) {
        const result = start(room, 'p1', at(now));
        expect(stateOf(result).siblings.map(({ id }) => id)).toEqual(
          now < PATIENCE ? ['p1', 'p2', 'p3'] : ['p1', 'p2'],
        );
      }
    },
  );
});

describe('表示の遅れ', () => {
  it.each([5 * MINUTE - 1, 5 * MINUTE, 5 * MINUTE + 1, 6 * MINUTE])(
    '%iミリ秒で届いても猶予を超えない',
    (now) => {
      const room = playing(2);
      const shown = arrive(room, 'p1', taskMark(room, 'p1'), at(now));
      expect(timeLeft(shown, 'p1', now)).toBe(
        Math.min(2 * MINUTE, 7 * MINUTE - now),
      );
    },
  );
  it('期限ちょうどに届いた表示で次の選択の時計を始めない', () => {
    const room = playing(2);
    const next = arrive(room, 'p1', taskMark(room, 'p1'), at(7 * MINUTE));
    expect(stateOf(next).phase.kind).toBe('choosingFocus');
    expect(timeLeft(next, 'p1', 7 * MINUTE)).toBeNull();
  });
  it('猶予後の切断でも期限を延ばさない', () => {
    const away = disconnect(playing(2), 'p1', at(6 * MINUTE));
    expect(timeLeft(away, 'p1', 6 * MINUTE)).toBe(MINUTE);
  });
});

it('保存した部屋で再戦しても前の対戦の印で表示や選択はできない', () => {
  const first = playing(2);
  const old = taskMark(first, 'p1');
  const finished = finish(first, ['p1', 'p2']);
  const again = playAgain(playAgain(finished, 'p1', at(0)), 'p2', at(0));
  const current = taskMark(again, 'p1');
  const restored = structuredClone(again);
  const back = comeBack(disconnect(restored, 'p1', at(1)), 'p1', at(2));
  expect(taskMark(back, 'p1')).toBe(current);
  expect(timeLeft(arrive(back, 'p1', old, at(3)), 'p1', 3)).toBeNull();
  const goalId = stateOf(back).siblings[0]?.goalCandidates[0] ?? '';
  const action = { kind: 'chooseGoal', goalId } as const;
  expect(
    stateOf(choose(back, 'p1', action, old, at(4))).siblings[0]?.goalId,
  ).toBeNull();
  expect(
    stateOf(choose(back, 'p1', action, current, at(4))).siblings[0]?.goalId,
  ).toBe(goalId);
});
