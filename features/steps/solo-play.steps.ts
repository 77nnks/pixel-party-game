import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { After, Before, Given, Then, When, World } from '@cucumber/cucumber';
import {
  resumeSoloGame,
  type SoloGame,
  startSoloGame,
} from '../../src/application/solo-game.ts';
import { initialAvatar } from '../../src/domain/avatar/index.ts';
import { decide } from '../../src/domain/computer/computer.ts';
import { PERSONALITIES } from '../../src/domain/computer/personality.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';

interface SoloWorld extends World {
  game: SoloGame;
  saved: string;
}

/** 遊ぶ人の代わりに、マイペースな選び方で1つ選ぶ。 */
const playOnce = (game: SoloGame) => {
  const easygoing = PERSONALITIES.find(({ id }) => id === 'easygoing');
  if (!easygoing) throw new Error('マイペースがありません');
  const action = decide(game.view(), lifeCatalog, easygoing, seededRandom(1));
  if (action) game.act(action);
};

const playUntil = (game: SoloGame, isThere: () => boolean) => {
  for (let i = 0; i < 200 && !isThere(); i += 1) {
    playOnce(game);
    if (!isThere()) mock.timers.tick(5000);
  }
  assert.ok(isThere());
};

const start = (world: SoloWorld, name: string) => {
  world.game = startSoloGame({
    avatar: { ...initialAvatar, name },
    random: seededRandom(1),
  });
};

const othersDecided = ({ game }: SoloWorld) =>
  game.view().others.map(({ decided }) => decided);

Before({ tags: '@solo' }, () => {
  mock.timers.enable({ apis: ['setTimeout'] });
});
After({ tags: '@solo' }, function (this: Partial<SoloWorld>) {
  this.game?.stop();
  mock.timers.reset();
});

When('{string} が「ひとりで遊ぶ」を選ぶ', function (this: SoloWorld, name) {
  start(this, String(name));
});
Then(
  '合言葉を入れずに、コンピューターのきょうだい {int} 人との対戦を始められる',
  function (this: SoloWorld, count: number) {
    assert.equal(this.game.computers.length, count);
    assert.equal(this.game.view().task.kind, 'chooseGoal');
  },
);

When(
  '{string} のひとりの対戦が始まる',
  function (this: SoloWorld, name: string) {
    start(this, name);
  },
);
Then(
  '{string} と {string} がコンピューターであることと、それぞれの性格が見える',
  function (this: SoloWorld, first: string, second: string) {
    const { computers } = this.game;
    assert.deepEqual(
      computers.map(({ name }) => name),
      [first, second],
    );
    assert.ok(computers.every(({ personality }) => personality.name));
  },
);
Then('{int} 人の性格は違う', function (this: SoloWorld, count: number) {
  const ids = this.game.computers.map(({ personality }) => personality.id);
  assert.equal(new Set(ids).size, count);
});

When(
  '{int} 人が、がんばることを選ぶところになる',
  function (this: SoloWorld, count: number) {
    start(this, 'あき');
    assert.equal(this.game.view().others.length + 1, count);
    playUntil(this.game, () => this.game.view().task.kind === 'chooseFocus');
  },
);
Then(
  '{string} と {string} は、{int} 秒から {int} 秒の間に選び終える',
  function (
    this: SoloWorld,
    first: string,
    second: string,
    from: number,
    to: number,
  ) {
    const names = this.game.view().others.map(({ name }) => name);
    assert.deepEqual(names, [first, second]);
    mock.timers.tick(from * 1000 - 1);
    assert.deepEqual(othersDecided(this), [false, false]);
    mock.timers.tick((to - from) * 1000 + 1);
    assert.deepEqual(othersDecided(this), [true, true]);
  },
);
Then(
  '{string} が選び終えるまで、{int} 人が何を選んだかは見えない',
  function (this: SoloWorld, name: string, count: number) {
    const { me, records, others } = this.game.view();
    assert.equal(me.name, name);
    assert.equal(others.length, count);
    assert.deepEqual(records, []);
    for (const other of others) {
      assert.equal(other.focus, null);
    }
  },
);

When(
  '{string} が場面を {int} 分間読んでいる',
  function (this: SoloWorld, name: string, minutes: number) {
    start(this, name);
    playUntil(this.game, () => this.game.view().task.kind === 'chooseScene');
    mock.timers.tick(minutes * 60_000);
  },
);
Then(
  'おまかせで決まらず、{string} は自分で選べる',
  function (this: SoloWorld, name: string) {
    assert.equal(this.game.view().me.name, name);
    assert.equal(this.game.view().task.kind, 'chooseScene');
    playOnce(this.game);
    // 待っていた2人とそろい、すぐ公開される。
    assert.ok(this.game.view().records.some(({ type }) => type === 'chose'));
  },
);

Given(
  '{string} は {int} 歳の節目で画面を閉じた',
  function (this: SoloWorld, name: string, age: number) {
    start(this, name);
    playUntil(this.game, () => this.game.view().age === age);
    this.saved = JSON.stringify(this.game.save());
    this.game.stop();
  },
);
When('同じ端末で開き直す', function (this: SoloWorld) {
  const game = resumeSoloGame(JSON.parse(this.saved), seededRandom(2));
  assert.ok(game);
  // 恩や記録など、画面に出ないことも残っている。
  assert.deepEqual(game.save(), JSON.parse(this.saved));
  this.game = game;
});
Then('{int} 歳の節目から続きを遊べる', function (this: SoloWorld, age: number) {
  assert.equal(this.game.view().age, age);
  playUntil(this.game, () => this.game.view().task.kind === 'finished');
});

When(
  'コンピューターが「{word}」を決めるところから{word}で再開する',
  function (this: SoloWorld, choice: string, speed: string) {
    start(this, 'あき');
    const saved = this.game.save();
    this.game.stop();
    const sibling = saved.computers[0]?.id ?? assert.fail();
    const sceneId = lifeCatalog.scenes[0]?.id ?? assert.fail();
    const phase =
      choice === '行き先'
        ? {
            kind: 'choosingSpot',
            sibling,
            roll: 1,
            spots: lifeCatalog.town.squares.map((_, square) => ({
              square,
              kind: 'event',
              sceneId,
              follows: false,
              meets: [],
            })),
          }
        : {
            kind: 'cheeringLove',
            choices: { [sibling]: 'confess', me: 'confess' },
            cheers: {},
          };
    this.game =
      resumeSoloGame({ ...saved, state: { ...saved.state, phase } }, () =>
        speed === '最短' ? 0 : 0.999999,
      ) ?? assert.fail();
  },
);
Then(
  '{int} ミリ秒から {int} ミリ秒の間に最初のコンピューターが決める',
  function (this: SoloWorld, from: number, to: number) {
    const initial = this.game.save().state.phase;
    mock.timers.tick(from - 1);
    assert.equal(this.game.save().state.phase, initial);
    mock.timers.tick(to - from + 1);
    const phase = this.game.save().state.phase;
    if (initial.kind === 'choosingSpot') assert.equal(phase.kind, 'choosing');
    else {
      assert.equal(phase.kind, 'cheeringLove');
      assert.ok(
        Object.hasOwn(
          phase.cheers,
          this.game.computers[0]?.id ?? assert.fail(),
        ),
      );
    }
  },
);
