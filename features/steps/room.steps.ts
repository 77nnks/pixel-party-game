import { openRound } from '../../src/domain/match/match.ts';
import assert from 'node:assert/strict';
import { Before, Given, Then, When, World } from '@cucumber/cucumber';
import { pacingOf } from '../../src/application/pacing.ts';
import {
  type Beat,
  finishBeat,
  nextBeat,
  nothingSeen,
  type Progress,
} from '../../src/application/playback.ts';
import {
  type Delivery,
  hostRoom,
  openRoom,
  type RoomHost,
  type SavedRoom,
} from '../../src/application/room-host.ts';
import {
  type ClientMessage,
  type PlayView,
  readClientMessage,
  type RoomView,
} from '../../src/application/room-protocol.ts';
import type { LifeResult } from '../../src/application/results.ts';
import {
  resumeSoloGame,
  startSoloGame,
} from '../../src/application/solo-game.ts';
import { type Avatar, initialAvatar } from '../../src/domain/avatar/index.ts';
import { entrust } from '../../src/domain/computer/autopilot.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import type { Choice } from '../../src/domain/life-catalog/types.ts';
import { reviewLives } from '../../src/domain/life-review/life-review.ts';
import type { Action } from '../../src/domain/match/action.ts';
import type {
  LifeRecord,
  MatchState,
} from '../../src/domain/match/match-state.ts';
import type { MatchView } from '../../src/domain/match/view.ts';
import { HURRY } from '../../src/domain/room/time.ts';
import { findScene } from '../../src/domain/match/scenes.ts';
import { type Milestone, MILESTONES } from '../../src/domain/shared/types.ts';

const CODE = '123456';
const NAMES = ['あき', 'はる', 'なつ', 'ふゆ'];
const COLORS: readonly Avatar['own'][] = ['藍', '朱', '若草', '藤'];
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

interface RoomWorld extends World {
  host: RoomHost;
  now: number;
  /** 端末に残る鍵と、部屋の中での値。 */
  tokens: Record<string, string>;
  ids: Record<string, string>;
  refused: string | null;
  sent: readonly Delivery[];
  before: string;
  since: number;
  leaving: boolean;
  closedAt: number;
  noticed: readonly string[];
}

const seeded = (seed: number) => {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value / 2147483648;
  };
};
const tools = () => {
  let count = 0;
  return {
    random: seeded(7),
    newToken: () => {
      count += 1;
      return `鍵${count}`;
    },
  };
};

Before(function (this: RoomWorld) {
  this.now = 1_000_000;
  this.tokens = {};
  this.ids = {};
  this.refused = null;
  this.sent = [];
  this.leaving = false;
  this.host = hostRoom(openRoom(CODE, this.now), tools());
});

const idOf = (world: RoomWorld, name: string) =>
  world.ids[name] ?? assert.fail(`${name}は部屋にいない`);

const enter = (world: RoomWorld, name: string) => {
  const entrance = world.host.enter(world.tokens[name] ?? null, world.now);
  if ('refused' in entrance) {
    world.refused = entrance.refused;
    return;
  }
  world.refused = null;
  world.tokens[name] = entrance.token;
  world.ids[name] = entrance.id;
};

/** 端末から届いたときと同じ形にしてから渡す。 */
const send = (world: RoomWorld, name: string, message: ClientMessage) => {
  const read = readClientMessage(JSON.stringify(message)) ?? assert.fail();
  world.sent = world.host.receive(idOf(world, name), read, world.now);
};

const roomOf = (world: RoomWorld, name: string): RoomView => {
  const id = idOf(world, name);
  const found = world.host
    .everyone(world.now)
    .find((delivery) => delivery.to === id);
  if (found?.message.type !== 'room') assert.fail(`${name}に届いていない`);
  return found.message.room;
};
const playOf = (world: RoomWorld, name: string): PlayView =>
  roomOf(world, name).play ?? assert.fail('対戦していない');
const viewOf = (world: RoomWorld, name: string): MatchView =>
  playOf(world, name).view;

const stateOf = (world: RoomWorld): MatchState =>
  world.host.saved()?.room.play?.state ?? assert.fail('対戦していない');

/** 時間をたたせる。部屋は、頼んだ時刻に起こされる。 */
const pass = (world: RoomWorld, milliseconds: number) => {
  const end = world.now + milliseconds;
  for (;;) {
    const next = world.host.nextChange(world.now);
    if (next === null || next > end) break;
    world.now = Math.max(next, world.now);
    world.host.wake(world.now);
  }
  world.now = end;
};

const dress = (world: RoomWorld, name: string) => {
  const own = COLORS[NAMES.indexOf(name)] ?? '鼠';
  send(world, name, {
    type: 'avatar',
    avatar: { ...initialAvatar, name, own },
  });
};

const gather = (world: RoomWorld, names: readonly string[]) => {
  for (const name of names) {
    enter(world, name);
    dress(world, name);
  }
};

const begin = (world: RoomWorld, names: readonly string[]) => {
  gather(world, names);
  for (const name of names) send(world, name, { type: 'ready', ready: true });
  send(world, names[0] ?? '', { type: 'start' });
};

const perform = (world: RoomWorld, name: string, action: Action) =>
  send(world, name, { type: 'act', mark: playOf(world, name).mark, action });

const isHere = (world: RoomWorld, name: string) =>
  world.host
    .saved()
    ?.room.members.some(
      ({ id, presence }) => id === world.ids[name] && presence === 'here',
    ) ?? false;

/** つながっている人が、無難に選びながら進める。 */
const playUntil = (
  world: RoomWorld,
  isReached: () => boolean,
  except: readonly string[] = [],
) => {
  for (let i = 0; i < 2000 && !isReached(); i += 1) {
    const ready = Object.keys(world.ids).find(
      (name) =>
        !except.includes(name) &&
        isHere(world, name) &&
        !['wait', 'finished'].includes(viewOf(world, name).task.kind),
    );
    if (!ready) {
      // 通信が切れた人を待っている間は、時間がたつ。
      const isWaiting = Object.keys(world.ids).some(
        (name) => !isHere(world, name),
      );
      if (!isWaiting) break;
      pass(world, 30 * SECOND);
      continue;
    }
    const view = viewOf(world, ready);
    const action = entrust(view, lifeCatalog, seeded(i)) ?? assert.fail();
    perform(world, ready, action);
  }
  assert.ok(isReached(), '目当ての場面に着かない');
};
const ageOf = (world: RoomWorld) => {
  const name = Object.keys(world.ids).find((each) => isHere(world, each));
  return viewOf(world, name ?? '').age;
};
const reach = (world: RoomWorld, age: Milestone, except?: readonly string[]) =>
  playUntil(world, () => ageOf(world) >= age, except);

const drop = (world: RoomWorld, name: string) =>
  world.host.drop(idOf(world, name), world.now);

const memberOf = (world: RoomWorld, seenBy: string, name: string) =>
  roomOf(world, seenBy).members.find(({ id }) => id === world.ids[name]);

/** 決まった場面を試すために、対戦の一部だけを差し替える。 */
const replaceState = (world: RoomWorld, change: Partial<MatchState>) => {
  const saved = world.host.saved() ?? assert.fail();
  const { play } = saved.room;
  assert.ok(play);
  const changed: SavedRoom = {
    ...saved,
    room: {
      ...saved.room,
      play: { ...play, state: { ...play.state, ...change } },
    },
  };
  world.host = hostRoom(changed, tools());
  world.host.wake(world.now);
};

const hasChosen = (world: RoomWorld, name: string, age: number) =>
  stateOf(world).records.some(
    ({ type, sibling, milestone }) =>
      type === 'chose' && sibling === world.ids[name] && milestone === age,
  );
const isEntrusted = (world: RoomWorld, name: string, age: number) =>
  stateOf(world).records.some(
    (record) =>
      record.type === 'chose' &&
      record.sibling === world.ids[name] &&
      record.milestone === age &&
      world.host
        .saved()
        ?.room.play?.entrusted.some(
          ({ sibling, sceneId }) =>
            sibling === record.sibling && sceneId === record.sceneId,
        ),
  );

/** その年齢の番で、出来事のマスに止まって、四択が始まったことにする。 */
const landOnEvent = (world: RoomWorld, name: string, age: Milestone) => {
  playUntil(world, () => {
    const { phase } = stateOf(world);
    return (
      ageOf(world) === age &&
      phase.kind === 'choosingSpot' &&
      phase.sibling === world.ids[name]
    );
  }, []);
  const { phase } = stateOf(world);
  const spot =
    phase.kind === 'choosingSpot' &&
    phase.spots.find(({ kind }) => kind === 'event');
  assert.ok(spot && spot.sceneId !== undefined);
  const scenes = { [idOf(world, name)]: spot.sceneId };
  replaceState(world, { phase: { kind: 'choosing', ...openRound(scenes) } });
};

// ---- 010 集まる ----

Given(
  '{string} が部屋を作り、合言葉が決まっている',
  function (this: RoomWorld, name: string) {
    enter(this, name);
    assert.equal(roomOf(this, name).code, CODE);
  },
);
When('{string} がその合言葉を入れる', function (this: RoomWorld, name: string) {
  enter(this, name);
});
Then(
  '{string} は登録なしで {string} と同じ部屋に入る',
  function (this: RoomWorld, name: string, other: string) {
    assert.equal(this.refused, null);
    assert.ok(memberOf(this, other, name));
  },
);
When('{string} が部屋に入る', function (this: RoomWorld, name: string) {
  enter(this, name);
});
Then('名前、見た目、兄弟か姉妹かを選べる', function (this: RoomWorld) {
  const [name = ''] = Object.keys(this.ids);
  const avatar: Avatar = {
    ...initialAvatar,
    name: 'ゆき',
    call: '兄弟',
    hair: '長い',
  };
  send(this, name, { type: 'avatar', avatar });
  assert.deepEqual(memberOf(this, name, name)?.avatar, avatar);
});
When('5 人目が合言葉を入れる', function (this: RoomWorld) {
  for (const name of NAMES) enter(this, name);
  enter(this, 'そら');
});
Then('満員であることが伝わり、部屋には入らない', function (this: RoomWorld) {
  assert.equal(this.refused, 'full');
  assert.equal(roomOf(this, 'あき').members.length, 4);
});
Given(
  '{string} が作った部屋に {string} がいる',
  function (this: RoomWorld, host: string, guest: string) {
    gather(this, [host, guest]);
  },
);
Given(
  '{string} は長さを「短め」にした',
  function (this: RoomWorld, name: string) {
    send(this, name, { type: 'length', lifeLength: 'short' });
  },
);
When('2 人とも準備を終える', function (this: RoomWorld) {
  for (const name of Object.keys(this.ids)) {
    send(this, name, { type: 'ready', ready: true });
  }
});
Then('{string} は対戦を始められる', function (this: RoomWorld, name: string) {
  assert.ok(roomOf(this, name).canStart);
  send(this, name, { type: 'start' });
  assert.equal(viewOf(this, name).task.kind, 'choosePath');
});
Given(
  '部屋に {int} 人いて、{int} 人が準備を終えている',
  function (this: RoomWorld, count: number, ready: number) {
    const names = NAMES.slice(0, count);
    gather(this, names);
    for (const name of names.slice(0, ready)) {
      send(this, name, { type: 'ready', ready: true });
    }
  },
);
When('部屋を作った人が対戦を始めようとする', function (this: RoomWorld) {
  send(this, 'あき', { type: 'start' });
});
Then('対戦は始まらない', function (this: RoomWorld) {
  assert.equal(this.sent[0]?.message.type, 'sorry');
  assert.equal(roomOf(this, 'あき').play, null);
});
Given(
  '{int} 人の対戦が始まっている',
  function (this: RoomWorld, count: number) {
    begin(this, NAMES.slice(0, count));
  },
);
When('{string} が合言葉を入れる', function (this: RoomWorld, name: string) {
  enter(this, name);
});
Then('対戦中であることが伝わり、部屋には入らない', function (this: RoomWorld) {
  assert.equal(this.refused, 'playing');
  assert.equal(roomOf(this, 'あき').members.length, 2);
});

Given(
  '{string} が作った部屋に、{string}、{string} の順に入っている',
  function (this: RoomWorld, a: string, b: string, c: string) {
    gather(this, [a, b, c]);
  },
);
When(
  /^対戦が始まる前に、"(.+)" が (部屋を出る|通信が切れて 1 分たつ)$/,
  function (this: RoomWorld, name: string, how: string) {
    if (how === '部屋を出る') send(this, name, { type: 'leave' });
    else {
      drop(this, name);
      pass(this, MINUTE);
    }
  },
);
Then(
  '{string} が、人生の長さを決めて対戦を始められるようになる',
  function (this: RoomWorld, name: string) {
    send(this, name, { type: 'length', lifeLength: 'long' });
    assert.equal(roomOf(this, name).lifeLength, 'long');
    for (const each of ['はる', 'なつ']) {
      send(this, each, { type: 'ready', ready: true });
    }
    assert.ok(roomOf(this, name).canStart);
    assert.equal(roomOf(this, name).hostId, this.ids[name]);
  },
);
Then('合言葉は変わらない', function (this: RoomWorld) {
  assert.equal(roomOf(this, 'はる').code, CODE);
});
Given(
  '{string} が部屋を出て、{string} が引き継いだ',
  function (this: RoomWorld, host: string, next: string) {
    gather(this, [host, next]);
    send(this, host, { type: 'leave' });
    assert.equal(roomOf(this, next).hostId, this.ids[next]);
  },
);
When(
  '{string} が同じ合言葉で入り直す',
  function (this: RoomWorld, name: string) {
    enter(this, name);
  },
);
Then('{string} は同じ部屋に入る', function (this: RoomWorld, name: string) {
  assert.equal(this.refused, null);
  assert.equal(roomOf(this, name).members.length, 2);
});
Then(
  '人生の長さを決められるのは {string} である',
  function (this: RoomWorld, name: string) {
    send(this, 'あき', { type: 'length', lifeLength: 'long' });
    assert.equal(roomOf(this, name).lifeLength, 'short');
    send(this, name, { type: 'length', lifeLength: 'normal' });
    assert.equal(roomOf(this, name).lifeLength, 'normal');
  },
);
Given('{string} は藍色を使っている', function (this: RoomWorld, name: string) {
  gather(this, [name, 'はる']);
  assert.equal(memberOf(this, 'はる', name)?.avatar?.own, '藍');
});
When(
  '対戦が始まる前に {string} が部屋を出る',
  function (this: RoomWorld, name: string) {
    send(this, name, { type: 'leave' });
  },
);
Then('{string} は藍色を選べる', function (this: RoomWorld, name: string) {
  const avatar = { ...initialAvatar, name, own: '藍' as const };
  send(this, name, { type: 'avatar', avatar });
  assert.equal(memberOf(this, name, name)?.avatar?.own, '藍');
});

// ---- 010 通信が切れたとき ----

Given(
  '{string} は 15 歳までの選択を終えている',
  function (this: RoomWorld, name: string) {
    begin(this, NAMES.slice(0, 3));
    landOnEvent(this, name, 15);
    reach(this, 18);
    assert.ok(hasChosen(this, name, 15));
  },
);
When('{string} の通信が切れる', function (this: RoomWorld, name: string) {
  if (!this.ids[name]) begin(this, NAMES.slice(0, 3));
  drop(this, name);
});
Given('{string} の通信が切れた', function (this: RoomWorld, name: string) {
  this.before = JSON.stringify(viewOf(this, name).me);
  drop(this, name);
});
When('{string} が同じ端末で開き直す', function (this: RoomWorld, name: string) {
  pass(this, 20 * SECOND);
  enter(this, name);
});
Then('対戦の続きに戻る', function (this: RoomWorld) {
  assert.equal(viewOf(this, 'はる').age, 18);
});
Then(
  '{string} の進路と選択は元のままである',
  function (this: RoomWorld, name: string) {
    assert.equal(JSON.stringify(viewOf(this, name).me), this.before);
  },
);
Then(
  'ほかの人に、{string} の通信が切れたことが見える',
  function (this: RoomWorld, name: string) {
    assert.equal(memberOf(this, 'あき', name)?.presence, 'away');
  },
);
Given(
  '{string} が作った部屋で対戦している',
  function (this: RoomWorld, name: string) {
    begin(this, NAMES.slice(0, 3));
    assert.equal(roomOf(this, name).hostId, this.ids[name]);
  },
);
Then('ほかの人の対戦は終わらない', function (this: RoomWorld) {
  reach(this, 10);
});
Given('30 歳の節目で全員が画面を閉じた', function (this: RoomWorld) {
  begin(this, NAMES.slice(0, 3));
  reach(this, 30);
  this.before = JSON.stringify(stateOf(this));
  for (const name of Object.keys(this.ids)) drop(this, name);
});
When('24 時間以内に全員が同じ端末で開き直す', function (this: RoomWorld) {
  pass(this, 23 * HOUR);
  for (const name of Object.keys(this.ids)) enter(this, name);
});
Then('30 歳の節目から、全員で続きを遊べる', function (this: RoomWorld) {
  assert.equal(JSON.stringify(stateOf(this)), this.before);
  reach(this, 45);
});
When(
  '別の夢を載せた人生カタログの部屋で2人が最後まで遊ぶ',
  function (this: RoomWorld) {
    const catalog = {
      ...lifeCatalog,
      dreams: lifeCatalog.dreams.map((dream) => ({
        ...dream,
        id: '別-' + dream.id,
      })),
    };
    this.host = hostRoom(openRoom(CODE, this.now), { ...tools(), catalog });
    begin(this, NAMES.slice(0, 2));
    playUntil(this, () => viewOf(this, 'あき').task.kind === 'finished');
  },
);
Then('2人にそのカタログの夢が載った順位表が届く', function (this: RoomWorld) {
  const results = playOf(this, 'あき').results;
  assert.equal(results?.length, 2);
  assert.ok(results?.every((result) => result.path.dream?.startsWith('別-')));
  assert.deepEqual(playOf(this, 'はる').results, results);
});

Given('結果発表が終わった', function (this: RoomWorld) {
  begin(this, NAMES.slice(0, 2));
  playUntil(this, () => viewOf(this, 'あき').task.kind === 'finished');
  assert.ok(playOf(this, 'あき').results);
});
When('全員が「もう一度」を選ぶ', function (this: RoomWorld) {
  for (const name of Object.keys(this.ids)) send(this, name, { type: 'again' });
});
Then('同じ部屋で新しい対戦が始まる', function (this: RoomWorld) {
  assert.equal(roomOf(this, 'あき').code, CODE);
  assert.equal(playOf(this, 'あき').number, 2);
  assert.equal(viewOf(this, 'はる').task.kind, 'choosePath');
});

Given(
  '{int} 人の対戦で、{string} の通信が切れて 1 分たった',
  function (this: RoomWorld, count: number, name: string) {
    begin(this, NAMES.slice(0, count));
    // 残った人が選び終え、切れた人だけを待っている。
    drop(this, name);
    for (const other of NAMES.slice(0, count)) {
      if (other === name) continue;
      perform(this, other, { kind: 'choosePath', goal: 'craft' });
    }
    pass(this, MINUTE);
  },
);
When(
  '{string} が「おまかせで進める」を選ぶ',
  function (this: RoomWorld, name: string) {
    const [absentee] = playOf(this, name).absentees;
    send(this, name, {
      type: 'vote',
      absentee: absentee?.id ?? '',
      vote: 'entrust',
    });
  },
);
Then(
  '{string} の選択が自動で決まり、対戦が進む',
  function (this: RoomWorld, name: string) {
    assert.ok(memberOf(this, 'あき', name)?.entrusted);
    assert.equal(stateOf(this).phase.kind, 'choosingSpot');
  },
);
When(
  '{string} が「もう少し待つ」を選ぶ',
  function (this: RoomWorld, name: string) {
    const [absentee] = playOf(this, name).absentees;
    const id = absentee?.id ?? '';
    send(this, name, { type: 'vote', absentee: id, vote: 'wait' });
  },
);
Then(
  '選ぶ時間が残っている間は、{string} の選択は決まらず、対戦は進まない',
  function (this: RoomWorld, name: string) {
    pass(this, 59 * SECOND);
    assert.equal(stateOf(this).phase.kind, 'choosingPath');
    assert.equal(memberOf(this, 'あき', name)?.entrusted, false);
    pass(this, SECOND);
    assert.equal(stateOf(this).phase.kind, 'choosingSpot');
  },
);
When(
  '残った人のうち {int} 人が「おまかせで進める」を選ぶ',
  function (this: RoomWorld, count: number) {
    const left = Object.keys(this.ids).filter((name) => isHere(this, name));
    const absentee = this.ids['はる'] ?? '';
    for (const name of left.slice(0, count)) {
      send(this, name, { type: 'vote', absentee, vote: 'entrust' });
    }
  },
);
Then(/^対戦は (進む|進まない)$/, function (this: RoomWorld, how: string) {
  assert.equal(
    stateOf(this).phase.kind,
    how === '進む' ? 'choosingSpot' : 'choosingPath',
  );
});

/** 指定の年齢の間だけ通信が切れて、その年齢の選択がおまかせで決まる。 */
const missMilestone = (world: RoomWorld, name: string, age: Milestone) => {
  begin(world, NAMES.slice(0, 3));
  landOnEvent(world, name, age);
  drop(world, name);
  pass(world, MINUTE);
  const absentee = world.ids[name] ?? '';
  send(world, 'あき', { type: 'vote', absentee, vote: 'entrust' });
  playUntil(world, () => hasChosen(world, name, age));
  assert.ok(isEntrusted(world, name, age));
};
Given(
  '{string} の {int} 歳の選択が、おまかせで決まった',
  function (this: RoomWorld, name: string, age: Milestone) {
    missMilestone(this, name, age);
  },
);
When('{string} が 30 歳の節目で戻る', function (this: RoomWorld, name: string) {
  landOnEvent(this, 'あき', 30);
  enter(this, name);
});
Then(
  /^"(.+)" は (\d+) 歳の選択を自分で選べる$/,
  function (this: RoomWorld, name: string, age: string) {
    landOnEvent(this, name, Number(age) as Milestone);
    const { task } = viewOf(this, name);
    assert.ok(task.kind === 'chooseScene');
    assert.equal(viewOf(this, name).age, Number(age));
    const action = entrust(viewOf(this, name), lifeCatalog, () => 0);
    perform(this, name, action ?? assert.fail());
    playUntil(this, () => hasChosen(this, name, Number(age)), [name]);
    // いない間に、家族の場面がおまかせで決まっていることはある。
    const entrusted = this.host.saved()?.room.play?.entrusted ?? [];
    assert.ok(!entrusted.some(({ sceneId }) => sceneId === task.sceneId));
  },
);
Given(
  '{string} の 22 歳の選択だけが、おまかせで決まった',
  function (this: RoomWorld, name: string) {
    missMilestone(this, name, 22);
    enter(this, name);
    playUntil(this, () => viewOf(this, name).task.kind === 'finished');
    // 「タイプを出す」は、人生の評価の手順と同じ言葉を使う。
    Object.assign(this, { records: [] });
  },
);
Then('22 歳の選択は判定に使われない', function (this: RoomWorld) {
  const id = idOf(this, 'はる');
  const { view, entrusted } = playOf(this, 'はる');
  const mine = entrusted.filter(({ sibling }) => sibling === id);
  assert.equal(mine.length, 1);
  const own = view.records.filter(
    (record) =>
      record.type === 'chose' &&
      record.sibling === id &&
      record.sceneId !== mine[0]?.sceneId,
  );
  assert.equal(
    reviewLives(view.records, [id], entrusted)[0]?.type.id,
    reviewLives(own, [id])[0]?.type.id,
  );
});

// ---- 010 自分からやめたとき ----

Given('3 人の対戦で、30 歳の節目を迎えている', function (this: RoomWorld) {
  begin(this, NAMES.slice(0, 3));
  landOnEvent(this, 'なつ', 30);
});
When(
  '{string} が「やめる」を選び、確認でもう一度押す',
  function (this: RoomWorld, name: string) {
    send(this, name, { type: 'leave' });
  },
);
Then(
  '{string} の 30 歳の選択は、待たずにおまかせで決まる',
  function (this: RoomWorld, name: string) {
    const start = this.now;
    playUntil(this, () => isEntrusted(this, name, 30));
    assert.equal(this.now, start);
  },
);
Then(
  '{string} と {string} に、{string} がやめたことが見える',
  function (this: RoomWorld, a: string, b: string, name: string) {
    for (const each of [a, b]) {
      assert.equal(memberOf(this, each, name)?.presence, 'quit');
    }
  },
);
Then(
  '65 歳まで、{string} のきょうだいも一緒に年をとる',
  function (this: RoomWorld, name: string) {
    playUntil(this, () => viewOf(this, 'あき').task.kind === 'finished');
    const id = idOf(this, name);
    assert.ok(
      stateOf(this).records.some(
        ({ type, sibling, milestone }) =>
          type === 'landed' && sibling === id && milestone === 65,
      ),
    );
  },
);
When(
  '{string} が「やめる」を 1 回だけ押す',
  function (this: RoomWorld, name: string) {
    assert.ok(NAMES.includes(name));
    begin(this, NAMES.slice(0, 3));
    // 1回目は端末の中で確認を出すだけで、部屋には何も届かない。
    this.leaving = true;
  },
);
Then(
  '確認が見え、{string} は対戦に残っている',
  function (this: RoomWorld, name: string) {
    assert.ok(this.leaving);
    assert.equal(memberOf(this, 'あき', name)?.presence, 'here');
  },
);
Given(
  '{string} は 30 歳の節目でやめた',
  function (this: RoomWorld, name: string) {
    begin(this, NAMES.slice(0, 3));
    reach(this, 30);
    send(this, name, { type: 'leave' });
  },
);
When(
  '{string} が 45 歳の節目の間に、同じ端末で戻る',
  function (this: RoomWorld, name: string) {
    reach(this, 45);
    enter(this, name);
  },
);
Then(
  '{string} は次の選択から自分で選べる',
  function (this: RoomWorld, name: string) {
    playUntil(
      this,
      () => !['wait', 'finished'].includes(viewOf(this, name).task.kind),
      [name],
    );
  },
);
Given(
  '{string} と {string} はもうやめていて、{string} だけが残っている',
  function (this: RoomWorld, a: string, b: string, last: string) {
    begin(this, NAMES.slice(0, 3));
    for (const name of [a, b]) send(this, name, { type: 'leave' });
    assert.ok(isHere(this, last));
  },
);
When('{string} もやめる', function (this: RoomWorld, name: string) {
  send(this, name, { type: 'leave' });
});
Then('対戦は終わり、前回の記録には残らない', function (this: RoomWorld) {
  // 前回の記録は、結果が届いたときだけ端末に残す。
  assert.equal(this.host.saved()?.room.play, null);
  assert.deepEqual(this.sent, []);
});

// ---- 002 選ぶ時間 ----

const FAMILY_AT_5 =
  lifeCatalog.scenes.find(({ milestone, family }) => milestone === 5 && family)
    ?.id ?? '';
/** だれかが家族のマスに止まって、全員の四択が始まったことにする。 */
const startFamilyScene = (world: RoomWorld, sceneId: string) => {
  playUntil(world, () => stateOf(world).phase.kind === 'choosingSpot');
  const scenes = Object.fromEntries(
    stateOf(world).siblings.map(({ id }) => [id, sceneId]),
  );
  replaceState(world, { phase: { kind: 'choosing', ...openRound(scenes) } });
};
const SITUATIONS: Readonly<Record<string, (world: RoomWorld) => void>> = {
  進路: () => undefined,
  場面の選択: (world) => {
    startFamilyScene(world, FAMILY_AT_5);
  },
  勝負するかゆずるか: (world) => {
    reach(world, 18);
    // 18歳の家族の場面は何種類もあるので、貯金の場面にそろえる。
    startFamilyScene(world, 'savings-18');
    replaceState(world, { support: 1 });
    const claim =
      findScene(lifeCatalog, 'savings-18').choices.find((each) => each.claim) ??
      assert.fail();
    for (const name of Object.keys(world.ids)) {
      perform(world, name, { kind: 'choose', choiceId: claim.id });
    }
  },
  助けるか断るか: (world) => {
    playUntil(world, () => stateOf(world).phase.kind === 'choosing');
    const from = idOf(world, 'あき');
    replaceState(world, {
      phase: {
        kind: 'answeringHelp',
        troubles: {
          [from]: { sceneId: 'savings-18', text: '店が苦しい', pillar: 'work' },
        },
        requests: [{ from, to: idOf(world, 'なつ') }],
      },
    });
  },
};
Given(
  /^"(.+)" と "(.+)" は選び終え、"(.+)" は (.+) をまだ決めていない$/,
  function (
    this: RoomWorld,
    _a: string,
    _b: string,
    late: string,
    what: string,
  ) {
    begin(this, NAMES.slice(0, 3));
    SITUATIONS[what]?.(this);
    playUntil(
      this,
      () =>
        ['あき', 'はる'].every(
          (name) => viewOf(this, name).task.kind === 'wait',
        ),
      [late],
    );
    this.before = playOf(this, late).mark;
    send(this, late, { type: 'arrive', mark: this.before });
  },
);
When(
  '選び始めてから {int} 分 がたつ',
  function (this: RoomWorld, minutes: number) {
    pass(this, minutes * MINUTE - 1);
    assert.equal(playOf(this, 'なつ').mark, this.before);
    pass(this, 1);
  },
);
Then(
  '{string} の選択がおまかせで決まり、対戦が進む',
  function (this: RoomWorld, name: string) {
    assert.notEqual(playOf(this, name).mark, this.before);
  },
);
Given(
  '{string} は場面の選択をまだ決めていない',
  function (this: RoomWorld, name: string) {
    begin(this, NAMES.slice(0, 3));
    SITUATIONS['場面の選択']?.(this);
    send(this, name, { type: 'arrive', mark: playOf(this, name).mark });
  },
);
When('残り時間が {int} 秒になる', function (this: RoomWorld, seconds: number) {
  pass(this, 2 * MINUTE - seconds * SECOND);
  assert.equal(playOf(this, 'なつ').left, seconds * SECOND);
});
Then(
  /^"(.+)" に残り時間は (見える|見えない)$/,
  function (this: RoomWorld, name: string, how: string) {
    const left = playOf(this, name).left ?? Infinity;
    assert.equal(left <= HURRY, how === '見える');
  },
);
Given(
  '{string} の 18 歳の選択が、時間切れでおまかせに決まった',
  function (this: RoomWorld, name: string) {
    begin(this, NAMES.slice(0, 3));
    landOnEvent(this, name, 18);
    send(this, name, { type: 'arrive', mark: playOf(this, name).mark });
    playUntil(this, () => viewOf(this, 'あき').task.kind === 'wait', [name]);
    playUntil(this, () => viewOf(this, 'はる').task.kind === 'wait', [name]);
    pass(this, 2 * MINUTE);
    assert.ok(isEntrusted(this, name, 18));
  },
);

// ---- 018 番と会話 ----

/** その人の番で、まだ選んでいない所まで進める。 */
const waitForTurn = (world: RoomWorld, name: string, age: Milestone) => {
  begin(world, NAMES.slice(0, 3));
  landOnEvent(world, name, age);
};
/** 見る人が、今見ている会話。 */
const talkSeenBy = (world: RoomWorld, name: string) => {
  const view = viewOf(world, name);
  let progress = nothingSeen;
  for (;;) {
    const beat = nextBeat(view, progress, lifeCatalog);
    const isNow =
      beat.kind === 'now' ||
      (beat.kind === 'talk' && beat.sceneId === view.turn?.sceneId);
    if (isNow) return beat;
    progress = finishBeat(progress, beat);
  }
};
const present = (world: RoomWorld) => Object.values(world.ids);

Given(
  '22 歳の節目で、{string} の番である',
  function (this: RoomWorld, name: string) {
    waitForTurn(this, name, 22);
  },
);
When('{string} の出来事が進む', function (this: RoomWorld, name: string) {
  send(this, name, { type: 'pace', pace: { talk: '22', line: 1 } });
});
Then('{string} にも同じ会話が見える', function (this: RoomWorld, name: string) {
  assert.deepEqual(talkSeenBy(this, name), talkSeenBy(this, 'はる'));
  const told = this.sent.filter(
    ({ to, message }) =>
      to === this.ids[name] &&
      message.type === 'pace' &&
      message.pace.line === 1,
  );
  assert.equal(told.length, 1);
});
Then(
  '{string} は会話を進めることも、選ぶこともできない',
  function (this: RoomWorld, name: string) {
    const view = viewOf(this, name);
    const { lead } = pacingOf(talkSeenBy(this, name), view, present(this));
    assert.equal(lead, 'owner');
    assert.equal(view.task.kind, 'read');
  },
);
Given('{string} の番である', function (this: RoomWorld, name: string) {
  waitForTurn(this, name, 15);
  this.before = JSON.stringify(stateOf(this));
});
When('{string} が「笑う」を送る', function (this: RoomWorld, name: string) {
  send(this, name, { type: 'react', reaction: '笑う' });
});
Then(
  '3 人の画面に、{string} が笑ったことが見える',
  function (this: RoomWorld, name: string) {
    assert.deepEqual(
      this.sent.map(({ to }) => to),
      present(this),
    );
    for (const { message } of this.sent) {
      assert.deepEqual(message, {
        type: 'reacted',
        from: this.ids[name],
        reaction: '笑う',
      });
    }
  },
);
Then(
  '{string} の結果の起きやすさは変わらない',
  function (this: RoomWorld, name: string) {
    assert.equal(viewOf(this, 'あき').turn?.sibling, this.ids[name]);
    assert.equal(JSON.stringify(stateOf(this)), this.before);
  },
);
let paced: { beat: Beat; view: MatchView; ids: readonly string[] } | null =
  null;
Given(
  /^(家族の場面|"はる" の番) で、"(.+)" が会話を進めていない$/,
  function (this: RoomWorld, where: string, name: string) {
    if (where === '家族の場面') {
      begin(this, NAMES.slice(0, 3));
      SITUATIONS['場面の選択']?.(this);
      const beat: Beat = { kind: 'talk', sceneId: 'cake-5', owner: null };
      paced = { beat, view: viewOf(this, name), ids: present(this) };
      return;
    }
    waitForTurn(this, name, 15);
    const beat = talkSeenBy(this, name);
    paced = { beat, view: viewOf(this, name), ids: present(this) };
  },
);
When('{int} 秒 がたつ', function (this: RoomWorld, seconds: number) {
  this.since = seconds * SECOND;
});
Then('会話が次へ進む', function (this: RoomWorld) {
  assert.ok(paced);
  const { after } = pacingOf(paced.beat, paced.view, paced.ids);
  assert.equal(after, this.since);
});
Given(
  '{string} は会話を 50 秒読んでいる',
  function (this: RoomWorld, name: string) {
    waitForTurn(this, name, 15);
    pass(this, 50 * SECOND);
    assert.equal(playOf(this, name).left, null);
  },
);
When('選択肢が出る', function (this: RoomWorld) {
  send(this, 'はる', { type: 'arrive', mark: playOf(this, 'はる').mark });
});
Then(
  '{string} には、選ぶ時間が 2 分残っている',
  function (this: RoomWorld, name: string) {
    assert.equal(playOf(this, name).left, 2 * MINUTE);
  },
);

// ---- 016 ひとりの対戦との違い ----

Given(
  'ひとりの対戦と友達との対戦で、柱と夢の進み具合が同じである',
  function (this: RoomWorld) {
    begin(this, NAMES.slice(0, 3));
    const { siblings } = stateOf(this);
    replaceState(this, {
      siblings: siblings.map((sibling, i) => ({
        ...sibling,
        path: {
          skill: 'craft',
          dream: 'architect',
          stage: i + 1,
          encores: 0,
        } as const,
        pillars: { ...sibling.pillars, work: 4 + i, love: 7 - i },
        skills: { ...sibling.skills, craft: 1 + i },
      })),
    });
  },
);
When('どちらの対戦も終わる', function (this: RoomWorld) {
  replaceState(this, { phase: { kind: 'finished' } });
});
Then('どちらの対戦でも、幸せ点は同じである', function (this: RoomWorld) {
  const alone = startSoloGame({ avatar: initialAvatar, random: seeded(1) });
  alone.stop();
  // 部屋とひとりの対戦では、人を見分ける値だけが違う。
  const saved = alone.save();
  const ids = saved.state.siblings.map(({ id }) => id);
  const state = stateOf(this);
  const solo = resumeSoloGame(
    {
      ...saved,
      state: {
        ...state,
        siblings: state.siblings.map((each, i) => ({ ...each, id: ids[i] })),
      },
    },
    seeded(1),
  );
  const scores = (results: readonly LifeResult[] | null | undefined) =>
    results?.map(({ name, pillars, dream, total, rank }) => ({
      name,
      pillars,
      dream,
      total,
      rank,
    }));
  assert.equal(solo?.results()?.length, 3);
  assert.deepEqual(
    scores(solo.results()),
    scores(playOf(this, 'あき').results),
  );
});

Given(
  '{string} と {string} が部屋にいる',
  function (this: RoomWorld, a: string, b: string) {
    gather(this, [a, b]);
  },
);
When('2 人で対戦を始める', function (this: RoomWorld) {
  const names = Object.keys(this.ids);
  for (const name of names) send(this, name, { type: 'ready', ready: true });
  send(this, names[0] ?? '', { type: 'start' });
});
Then(
  'きょうだいは {string} と {string} の 2 人だけである',
  function (this: RoomWorld, a: string, b: string) {
    assert.deepEqual(
      stateOf(this).siblings.map(({ name }) => name),
      [a, b],
    );
  },
);

// ---- 012 みんなの結果 ----

/** 18歳の進学の場面を、部屋の全員に届ける。 */
const openSavings = (world: RoomWorld) => {
  begin(world, NAMES.slice(0, 3));
  playUntil(world, () => stateOf(world).phase.kind === 'choosing');
  const everyone = stateOf(world).siblings.map(({ id }) => id);
  replaceState(world, {
    milestoneIndex: MILESTONES.indexOf(18),
    support: 1,
    records: [],
    phase: {
      kind: 'choosing',
      ...openRound(
        Object.fromEntries(everyone.map((id) => [id, 'savings-18'])),
      ),
    },
  });
};
const chooseSavings = (
  world: RoomWorld,
  isWanted: Readonly<Record<string, (choice: Choice) => boolean>>,
) => {
  const { choices } = findScene(lifeCatalog, 'savings-18');
  for (const name of NAMES.slice(0, 3)) {
    const plain = (choice: Choice) => !choice.claim && !choice.yields;
    const picked = choices.find(isWanted[name] ?? plain) ?? assert.fail();
    perform(world, name, { kind: 'choose', choiceId: picked.id });
  }
};
/** その人の画面に出る結果を、順に集める。 */
const resultsSeenBy = (world: RoomWorld, name: string) => {
  const view = viewOf(world, name);
  const results: (readonly LifeRecord[])[] = [];
  let progress: Progress = { ...nothingSeen, age: 18 };
  for (;;) {
    const beat = nextBeat(view, progress, lifeCatalog);
    if (beat.kind === 'now' || beat.kind === 'years') return results;
    if (beat.kind === 'result') {
      results.push(beat.records.flatMap((i) => view.records[i] ?? []));
    }
    progress = finishBeat(progress, beat);
  }
};
const ownersOf = (
  world: RoomWorld,
  results: readonly (readonly LifeRecord[])[],
) =>
  results.map(
    ([record]) =>
      Object.keys(world.ids).find(
        (name) => world.ids[name] === record?.sibling,
      ) ?? '',
  );

When('3 人が家族の場面を選び終える', function (this: RoomWorld) {
  openSavings(this);
  chooseSavings(this, {});
});
Then('3 人の結果が、1 人ずつ大きく見える', function (this: RoomWorld) {
  const owners = ownersOf(this, resultsSeenBy(this, 'あき'));
  assert.deepEqual([...owners].sort(), NAMES.slice(0, 3).sort());
});
Then('どの人の画面でも順番は同じである', function (this: RoomWorld) {
  const [first, ...rest] = NAMES.slice(0, 3).map((name) =>
    ownersOf(this, resultsSeenBy(this, name)),
  );
  for (const order of rest) assert.deepEqual(order, first);
});

Given('{string} の結果が見えている', function (this: RoomWorld, name: string) {
  openSavings(this);
  chooseSavings(this, {});
  assert.ok(ownersOf(this, resultsSeenBy(this, name)).includes(name));
});
When(
  '{int} 秒たつ前に、全員が「次へ」を押す',
  function (this: RoomWorld, seconds: number) {
    const view = viewOf(this, 'あき');
    const result: Beat = { kind: 'result', records: [0] };
    assert.deepEqual(pacingOf(result, view, Object.values(this.ids)), {
      lead: 'everyone',
      after: seconds * SECOND,
    });
    const talk = '18:result:0';
    for (const name of NAMES.slice(0, 3)) {
      send(this, name, { type: 'pace', pace: { talk, line: 0 } });
    }
  },
);
Then('すぐに次の人の結果が見える', function (this: RoomWorld) {
  // 全員が押したことが、全員に伝わる。
  assert.equal(
    this.sent.filter(({ message }) => message.type === 'pace').length,
    3,
  );
});

Given(
  '{string} がゆずり、{string} が貯金を使って進学した',
  function (this: RoomWorld, giver: string, receiver: string) {
    openSavings(this);
    chooseSavings(this, {
      [giver]: ({ yields }) => yields === true,
      [receiver]: ({ claim }) => claim !== undefined,
    });
  },
);
When('18 歳のみんなの結果が始まる', function (this: RoomWorld) {});
Then(
  '{string} の結果の次に {string} の結果が見える',
  function (this: RoomWorld, giver: string, receiver: string) {
    for (const name of NAMES.slice(0, 3)) {
      const owners = ownersOf(this, resultsSeenBy(this, name));
      assert.equal(owners.indexOf(receiver), owners.indexOf(giver) + 1);
    }
  },
);
Then(
  '{string} の結果には、{string} にゆずったことが見える',
  function (this: RoomWorld, giver: string, receiver: string) {
    const seen = resultsSeenBy(this, receiver)
      .flat()
      .filter(({ sibling }) => sibling === this.ids[giver]);
    const yielded = seen.find(({ type }) => type === 'yielded');
    assert.ok(yielded?.type === 'yielded');
    assert.deepEqual(yielded.to, [idOf(this, receiver)]);
  },
);

// ---- 009 決着を見ている人 ----

Given(
  '{string} は決着に参加していない',
  function (this: RoomWorld, watcher: string) {
    openSavings(this);
    const claims = ({ claim }: Choice) => claim !== undefined;
    const rivals = NAMES.slice(0, 3).filter((name) => name !== watcher);
    chooseSavings(
      this,
      Object.fromEntries(rivals.map((name) => [name, claims])),
    );
    for (const name of rivals) {
      perform(this, name, { kind: 'reconsider', answer: 'compete' });
    }
    assert.equal(stateOf(this).phase.kind, 'showdown');
    assert.equal(viewOf(this, watcher).task.kind, 'wait');
    this.before = JSON.stringify(stateOf(this));
  },
);
When(
  '{string} が決着の間に拍手を送る',
  function (this: RoomWorld, watcher: string) {
    send(this, watcher, { type: 'react', reaction: '拍手' });
  },
);
Then('拍手が、ほかの全員に見える', function (this: RoomWorld) {
  const reactions = this.sent.filter(
    ({ message }) => message.type === 'reacted',
  );
  assert.equal(reactions.length, 3);
});
Then('順位は変わらない', function (this: RoomWorld) {
  assert.equal(JSON.stringify(stateOf(this)), this.before);
});

Given(
  '{string} の切断からちょうど1分で、まだ退室処理が届いていない',
  function (this: RoomWorld, name: string) {
    drop(this, name);
    this.now += MINUTE;
  },
);
Then(
  '部屋に残っているのは {string} だけである',
  function (this: RoomWorld, name: string) {
    assert.deepEqual(
      roomOf(this, name).members.map(({ id }) => id),
      [idOf(this, name)],
    );
  },
);
When(
  '{string} が引き継いで開始を求める',
  function (this: RoomWorld, name: string) {
    send(this, name, { type: 'start' });
  },
);
Then(
  '{string} と {string} だけで進路を選び始める',
  function (this: RoomWorld, one: string, two: string) {
    assert.deepEqual(
      stateOf(this).siblings.map(({ id }) => id),
      [idOf(this, one), idOf(this, two)],
    );
    for (const name of [one, two])
      assert.equal(viewOf(this, name).task.kind, 'choosePath');
  },
);
When(
  '対戦開始から6分後に {string} の進路の表示が初めて届く',
  function (this: RoomWorld, name: string) {
    pass(this, 6 * MINUTE);
    send(this, name, { type: 'arrive', mark: playOf(this, name).mark });
  },
);
Then(
  'さらに1分で全員の進路が決まり、サイコロを振る番になる',
  function (this: RoomWorld) {
    pass(this, MINUTE);
    assert.equal(stateOf(this).phase.kind, 'choosingSpot');
  },
);

Given(
  '{string} の進路選択の印を控えて結果発表まで進める',
  function (this: RoomWorld, name: string) {
    this.before = playOf(this, name).mark;
    playUntil(this, () => viewOf(this, name).task.kind === 'finished');
  },
);
When(
  '{string} が再接続し、前の対戦の印で進路の表示と選択が届く',
  function (this: RoomWorld, name: string) {
    drop(this, name);
    enter(this, name);
    send(this, name, { type: 'arrive', mark: this.before });
    send(this, name, {
      type: 'act',
      mark: this.before,
      action: { kind: 'choosePath', goal: 'craft' },
    });
  },
);
Then(
  '{string} の進路は未選択で、今回の表示から時間を数えて選べる',
  function (this: RoomWorld, name: string) {
    assert.equal(playOf(this, name).number, 2);
    assert.equal(viewOf(this, name).me.path, null);
    assert.equal(playOf(this, name).left, null);
    send(this, name, { type: 'arrive', mark: playOf(this, name).mark });
    assert.equal(playOf(this, name).left, 2 * MINUTE);
    perform(this, name, { kind: 'choosePath', goal: 'craft' });
    assert.equal(viewOf(this, name).me.path?.skill, 'craft');
  },
);
