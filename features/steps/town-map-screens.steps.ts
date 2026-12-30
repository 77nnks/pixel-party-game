import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import type { Locator } from 'playwright-core';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import type { Spot } from '../../src/domain/match/spots.ts';
import { distancesTo, neighborsOf } from '../../src/domain/match/board.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  open,
  savedAt,
  type ScreenWorld,
  seenAll,
  SLOW,
} from './screens.steps.ts';

// 町の地図の画面。`npm run test:screens` のときだけ動く。

const ME = 'me';

/** 全部のマスで、同じ出来事が待っていることにする。 */
const allEvents = (spots: readonly Spot[]): Spot[] => {
  const { sceneId } =
    spots.find(({ kind }) => kind === 'event') ?? assert.fail('出来事がない');
  return spots.map(({ square, follows }) => ({
    square,
    follows,
    meets: [],
    kind: 'event',
    ...(sceneId !== undefined && { sceneId }),
  }));
};

/** 番の人のいるマスを変える。 */
const standAt = (
  state: MatchState,
  find: (spots: readonly Spot[]) => number | undefined,
): MatchState => {
  assert.ok(state.phase.kind === 'choosingSpot');
  const square = find(state.phase.spots) ?? assert.fail('マスがない');
  return { ...state, squares: { ...state.squares, [ME]: square } };
};

/** 画面の外に出たり、ほかと重なったりしているものの数。 */
const misplaced = async (
  { page, size }: ScreenWorld,
  selector: string,
): Promise<number> => {
  const { width, height } = size ?? { width: 1024, height: 768 };
  const boxes = await Promise.all(
    (await page.locator(selector).all()).map(
      async (item) => (await item.boundingBox()) ?? assert.fail('見えていない'),
    ),
  );
  return boxes.filter(
    (a, i) =>
      a.x < 0 ||
      a.y < 0 ||
      a.x + a.width > width ||
      a.y + a.height > height ||
      boxes.some(
        (b, j) =>
          i !== j &&
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height,
      ),
  ).length;
};

Given(
  '{int}×{int} の画面に、町のすごろくが出ている',
  SLOW,
  async function (this: ScreenWorld, width: number, height: number) {
    this.size = { width, height };
    const game = savedAt(
      (state) =>
        viewFor(state, ME).age === 15 && viewFor(state, ME).onMap === ME,
      // どの目が出ても、出来事のマスに止まれるようにする。
      (state) =>
        state.phase.kind === 'choosingSpot'
          ? {
              ...state,
              squares: {},
              phase: { ...state.phase, spots: allEvents(state.phase.spots) },
            }
          : state,
    );
    await open(this, game, seenAll(game.state, 15, []));
    // 地図の間は、場面の絵が隠れている。
    await this.page.locator('.talk .line').click();
    await this.page.locator('.tile').first().waitFor();
    await this.page.clock.runFor(2000);
  },
);
Then('マスと全員の顔が、地図の中に見える', async function (this: ScreenWorld) {
  assert.equal(await this.page.locator('.tile').count(), 49);
  assert.ok((await this.page.locator('.tile.on-event').count()) >= 4);
  assert.equal(await this.page.locator('.walker').count(), 3);
  const map =
    (await this.page.locator('.board img').boundingBox()) ??
    assert.fail('地図がない');
  for (const walker of await this.page.locator('.walker').all()) {
    const box = (await walker.boundingBox()) ?? assert.fail('顔がない');
    assert.ok(box.x >= map.x && box.x + box.width <= map.x + map.width);
    assert.ok(box.y >= map.y && box.y + box.height <= map.y + map.height);
  }
});
/** 動きが終わるまで待つ。 */
const settle = async ({ page }: ScreenWorld) => {
  await page.clock.runFor(2000);
  await page.waitForFunction(() =>
    // 進めるマスは、選ぶまで光り続ける。
    document
      .getAnimations()
      .every(
        ({ playState, effect }) =>
          playState !== 'running' ||
          effect?.getTiming().iterations === Infinity,
      ),
  );
};
When('サイコロを振って、4 を出す', async function (this: ScreenWorld) {
  const { page } = this;
  await page.evaluate(() => Object.assign(window, { nextRandom: 0.5 }));
  await page.getByRole('button', { name: 'サイコロを振る' }).click();
  await page.locator('.pad').waitFor();
  await page.evaluate(() => Object.assign(window, { nextRandom: undefined }));
  await settle(this);
});

// ---- 033 分かれ道を、1マスずつ進む ----

const lit = 'button.tile.landing';
const next = 'button.tile.next';
const stopHere = '.steps .primary';
/** 残りがなくなるまで、隣のマスを押す。 */
const walkToEnd = async (world: ScreenWorld) => {
  const { page } = world;
  for (let i = 0; i < 12 && (await page.locator(next).count()) > 0; i += 1) {
    await page.locator(next).first().click();
    await settle(world);
  }
  await page.locator(stopHere).waitFor();
};
Then('隣のマスが押せて、残りの数が見える', async function (this: ScreenWorld) {
  const { page } = this;
  assert.equal(await misplaced(this, '.die'), 0);
  assert.ok((await page.locator(next).count()) >= 2);
  assert.ok((await page.locator(lit).count()) >= 2);
  assert.match(
    (await page.locator('.talk .line').textContent()) ?? '',
    /4が出た/,
  );
  assert.equal(await misplaced(this, '.pad button'), 0);
});
When('隣のマスを、残りがなくなるまで押す', async function (this: ScreenWorld) {
  await walkToEnd(this);
});
Then(
  '起きそうなことと、止まるボタンが、スクロールしなくても見える',
  async function (this: ScreenWorld) {
    const { page } = this;
    assert.equal(await page.locator('.tile.active').count(), 1);
    assert.equal(await page.locator(next).count(), 0);
    assert.match((await page.locator('.stop').textContent()) ?? '', /マス/);
    assert.equal(await misplaced(this, '.stop, .steps button, .pad button'), 0);
    assert.doesNotMatch(
      (await page.locator('.stop').textContent()) ?? '',
      /[+＋]\d/,
    );
  },
);
When('1マス戻って、もう一度進む', async function (this: ScreenWorld) {
  await this.page.getByRole('button', { name: '1マス戻る' }).click();
  assert.ok((await this.page.locator(next).count()) >= 1);
  await walkToEnd(this);
});
When('そこに止まる', async function (this: ScreenWorld) {
  await this.page.locator(stopHere).click();
});
When('光っているマスを押す', async function (this: ScreenWorld) {
  // 隣のマスではない、離れたマスを選ぶ。
  for (const far of await this.page.locator(`${lit}:not(.next)`).all()) {
    if (!(await isInTown(this, far))) continue;
    await far.click();
    await settle(this);
    return;
  }
  assert.fail('離れたマスが、画面の中にない');
});
Then('その場所の出来事の会話が始まる', async function (this: ScreenWorld) {
  await this.page.locator('.talk .line').waitFor();
  assert.equal(await this.page.locator('.town').isVisible(), false);
  assert.ok(
    (await this.page.locator('.place').textContent())?.includes('15歳'),
  );
  assert.equal(await this.page.locator('.choice').count(), 0);
});

// ---- 032 いろいろなマスと、アイテム ----

Given(
  '{int}×{int} の画面で、アイテムを 3 個持って自分の番が来た',
  SLOW,
  async function (this: ScreenWorld, width: number, height: number) {
    this.size = { width, height };
    const game = savedAt(
      (state) =>
        viewFor(state, ME).age === 15 && viewFor(state, ME).onMap === ME,
      (state) => ({
        // 1マス先に、お金のマスがある所にいる。
        ...standAt(state, (spots) =>
          spots
            .filter(({ kind, goal }) => kind === 'pay' && !goal)
            .flatMap(({ square }) => neighborsOf(square))
            .at(0),
        ),
        siblings: state.siblings.map((sibling) =>
          sibling.id === ME
            ? { ...sibling, hand: ['twin', 'aim', 'swap'] as const }
            : sibling,
        ),
      }),
    );
    await open(this, game, seenAll(game.state, 15, []));
    await this.page.locator('.talk .line').click();
    await this.page.locator('.walk button').first().waitFor();
    await settle(this);
  },
);
Then(
  'アイテムと「サイコロを振る」が、スクロールしなくても見える',
  async function (this: ScreenWorld) {
    assert.equal(await this.page.locator('.walk button').count(), 3);
    const buttons = '.walk button, .talk .primary';
    assert.equal(await misplaced(this, buttons), 0);
  },
);
When(
  '「ねらいのサイコロ」で 1 を選んで振る',
  async function (this: ScreenWorld) {
    const { page } = this;
    await page.locator('.walk button', { hasText: 'ねらい' }).click();
    const start = page.getByRole('button', { name: '使って、サイコロを振る' });
    // 目を選ぶまでは、振れない。
    assert.equal(await start.isDisabled(), true);
    await page.locator('.options button').first().click();
    const all = '.walk button, .options button, .talk .primary';
    assert.equal(await misplaced(this, all), 0);
    await start.click();
    await page.locator(next).first().waitFor();
    await settle(this);
  },
);
When('四択のないマスへ進んで止まる', async function (this: ScreenWorld) {
  await this.page.locator(`${next}.on-pay`).first().click();
  await this.page.locator(stopHere).click();
  await settle(this);
});
Then(
  '地図の上で、止まったマスと起きたことが見える',
  async function (this: ScreenWorld) {
    const { page } = this;
    assert.equal(await page.locator('.tile.active.on-pay').count(), 1);
    await page.locator('.talk .line').click();
    const line = await page.locator('.talk .line').textContent();
    assert.match(line ?? '', /ねらいのサイコロ.*1が出て.*おこづかいマス/);
    await page.locator('.talk', { hasText: 'お金 ▲' }).waitFor();
    assert.equal(await misplaced(this, '.talk .primary'), 0);
  },
);

Given(
  'コンピューターが、四択のないマスに止まったところである',
  SLOW,
  async function (this: ScreenWorld) {
    const isNews = ({ records }: MatchState) => {
      const last = records.at(-1);
      return (
        last?.type === 'landed' && last.kind === 'pay' && last.sibling !== ME
      );
    };
    const game = savedAt(isNews);
    const { age } = viewFor(game.state, ME);
    const seen = seenAll(game.state, age, []);
    const last = `record:${game.state.records.length - 1}`;
    const done = seen.done.filter((each) => each !== last);
    await open(this, game, { ...seen, done });
  },
);
interface NewsWorld extends ScreenWorld {
  /** 地図の下に出ていた文。 */
  news: string;
}
Then('止まった人とマスが、地図と文で見える', async function (this: NewsWorld) {
  await this.page.locator('.tile.active.on-pay').waitFor();
  assert.equal(await this.page.locator('.walker').count(), 3);
  const line = this.page.locator('.talk .line', { hasText: '出て' });
  await line.waitFor();
  this.news = (await line.textContent()) ?? '';
});
When('{int} 秒待つ', async function (this: ScreenWorld, seconds: number) {
  await this.page.clock.runFor(seconds * 1000);
});
Then('押さなくても、次へ進んでいる', async function (this: NewsWorld) {
  // 次の人も、お金のマスに止まることがあるので、文で比べる。
  const same = this.page.locator('.talk .line', { hasText: this.news });
  assert.equal(await same.count(), 0);
});

When('次の自分の番まで進める', SLOW, async function (this: ScreenWorld) {
  const { page } = this;
  const roll = page.getByRole('button', { name: /サイコロを振る$/ });
  for (let i = 0; i < 80 && !(await roll.isVisible()); i += 1) {
    const next = page.getByRole('button', {
      name: /^(次へ|読まない|ここに止まる)$/,
    });
    const choice = page.locator('.choice:not(:disabled)');
    if (await next.first().isVisible()) await next.first().click();
    // 先頭は、選んだ後に押すと、選び直しになる。
    else if (await choice.last().isVisible()) await choice.last().click();
    await page.clock.runFor(1500);
  }
  await roll.waitFor();
});
Then(
  'アイテムを選ばずに、サイコロを振れる',
  async function (this: ScreenWorld) {
    const roll = this.page.getByRole('button', { name: 'サイコロを振る' });
    assert.equal(await roll.textContent(), 'サイコロを振る');
    await roll.click();
    await this.page.locator(next).first().waitFor();
  },
);

// ---- 035 広い地図 ----

/** 進む道の先にある、目的地のマス。 */
interface GoalWorld extends ScreenWorld {
  goal: number;
}
const guide = '.town .compass';
/** 目的地から、いちばん遠いマス。 */
const farthest = ({ phase }: MatchState) => {
  const goal =
    phase.kind === 'choosingSpot'
      ? phase.spots.find((spot) => spot.goal)?.square
      : undefined;
  const away = goal === undefined ? [0] : distancesTo(goal);
  const left = Math.max(...away);
  return { goal: goal ?? -1, left, square: away.indexOf(left) };
};
Given(
  '{int}×{int} の画面で、目的地が画面の外にある',
  SLOW,
  async function (this: GoalWorld, width: number, height: number) {
    this.size = { width, height };
    const game = savedAt(
      (state) => viewFor(state, ME).onMap === ME && farthest(state).left >= 12,
      (state) => standAt(state, () => farthest(state).square),
    );
    this.goal = farthest(game.state).goal;
    const { age } = viewFor(game.state, ME);
    await open(this, game, seenAll(game.state, age, []));
    await this.page.locator('.talk .line').click();
    await this.page.locator('.tile').first().waitFor();
    await settle(this);
    assert.equal(await isInTown(this, '.tile.on-goal'), false);
  },
);
/** 地図の見えている所に、全部が入っているか。 */
const isInTown = async (
  { page }: ScreenWorld,
  target: string | Locator,
): Promise<boolean> => {
  const town =
    (await page.locator('.town').boundingBox()) ?? assert.fail('地図がない');
  const items =
    typeof target === 'string' ? await page.locator(target).all() : [target];
  assert.ok(items.length > 0);
  const boxes = await Promise.all(items.map((item) => item.boundingBox()));
  return boxes.every(
    (box) =>
      box &&
      box.x >= town.x &&
      box.y >= town.y &&
      box.x + box.width <= town.x + town.width &&
      box.y + box.height <= town.y + town.height,
  );
};
/** 案内に出ている、残りのマス数。 */
const leftOn = async ({ page }: ScreenWorld): Promise<number> => {
  const text = (await page.locator(guide).textContent()) ?? '';
  const [, left] = /^[→↘↓↙←↖↑↗⚑] .+ あと(\d+)マス$/.exec(text) ?? [];
  return Number(left ?? assert.fail(text));
};
Then(
  '目的地の方向と、残りのマス数が、地図の端に見える',
  async function (this: GoalWorld) {
    await this.page.locator(`${guide}.outside`).waitFor();
    assert.equal(await isInTown(this, guide), true);
    assert.equal(await leftOn(this), Math.max(...distancesTo(this.goal)));
  },
);
When('目的地へ向かって進む', SLOW, async function (this: GoalWorld) {
  const { page } = this;
  const before = await leftOn(this);
  const board = page.locator('.board');
  const place = await board.getAttribute('style');
  await page.evaluate(() => Object.assign(window, { nextRandom: 0.9 }));
  await page.getByRole('button', { name: 'サイコロを振る' }).click();
  await page.locator('.pad').waitFor();
  await page.evaluate(() => Object.assign(window, { nextRandom: undefined }));
  await settle(this);
  // 1歩ごとに、いちばん目的地に近づくほうを選ぶ。
  for (let i = 0; i < 6; i += 1) {
    const now = await leftOn(this);
    const ways = await page.locator(next).count();
    assert.ok(ways > 0);
    for (let way = 0; way < ways; way += 1) {
      await page.locator(next).nth(way).click();
      await settle(this);
      if ((await leftOn(this)) < now) break;
      await page.getByRole('button', { name: '1マス戻る' }).click();
      await settle(this);
    }
    assert.equal(await leftOn(this), now - 1);
  }
  assert.equal(await leftOn(this), before - 6);
  assert.notEqual(await board.getAttribute('style'), place);
});
Then(
  '地図が動き、自分がいつも画面の中にいる',
  async function (this: ScreenWorld) {
    assert.equal(await isInTown(this, '.tile.active'), true);
  },
);
When('全体の地図を開く', async function (this: ScreenWorld) {
  await this.page.getByRole('button', { name: '全体の地図' }).click();
  await settle(this);
});
Then(
  '{int} の場所と、全員のいる所と、目的地が見える',
  async function (this: ScreenWorld, places: number) {
    const { page } = this;
    assert.equal(await page.locator('.place-name').count(), places);
    assert.equal(await page.locator('.walker').count(), 3);
    for (const each of ['.place-name', '.walker', '.tile', '.tile.on-goal'])
      assert.equal(await isInTown(this, each), true, each);
  },
);
