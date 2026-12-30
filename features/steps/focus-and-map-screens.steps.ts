import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import type { Spot } from '../../src/domain/match/spots.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  open,
  savedAt,
  type ScreenWorld,
  seenAll,
  skipText,
  SLOW,
} from './screens.steps.ts';

// がんばることと、町の地図の画面。`npm run test:screens` のときだけ動く。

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
  'がんばることを選ぶ画面が出ている',
  SLOW,
  async function (this: ScreenWorld) {
    const game = savedAt(
      (state) => viewFor(state, ME).task.kind === 'chooseFocus',
    );
    await open(this, game, seenAll(game.state, 5, []));
    await skipText(this);
    await this.page.locator('.focuses .choice').first().waitFor();
    await this.page.clock.runFor(1000);
  },
);
Then(
  '5 つの札が、スクロールしなくても見える',
  async function (this: ScreenWorld) {
    assert.equal(await this.page.locator('.focuses .choice .icon').count(), 5);
    assert.equal(await misplaced(this, '.focuses .choice'), 0);
  },
);
When('「自分の時間」の札を押して決める', async function (this: ScreenWorld) {
  const card = this.page.locator('.choice', { hasText: '自分の時間' });
  await card.click();
  await card.click();
  // コンピューターも決めるまで待つ。
  await this.page.clock.runFor(6000);
});
Then(
  '自分とコンピューターのがんばることが、画面に見える',
  async function (this: ScreenWorld) {
    const shown = await this.page.locator('.sibling .focus').allTextContents();
    assert.equal(shown.length, 3);
    assert.equal(shown[0], '★自分の時間');
  },
);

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
  assert.equal(await this.page.locator('.tile').count(), 12);
  assert.ok((await this.page.locator('.tile.on-event').count()) >= 4);
  assert.equal(await misplaced(this, '.tile'), 0);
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
Given(
  '{int}×{int} の画面で、{int} つの行き先から選ぶところである',
  SLOW,
  async function (
    this: ScreenWorld,
    width: number,
    height: number,
    count: number,
  ) {
    this.size = { width, height };
    // どのマスにも続きがあって、札がいちばん大きくなるときで確かめる。
    const game = savedAt(
      (state) =>
        viewFor(state, ME).age === 15 && viewFor(state, ME).onMap === ME,
      (state) =>
        state.phase.kind === 'choosingSpot'
          ? {
              ...state,
              phase: {
                ...state.phase,
                roll: 1,
                spots: state.phase.spots
                  .slice(0, count)
                  .map((spot) => ({ ...spot, follows: true, calls: true })),
              },
            }
          : state,
    );
    const { age } = viewFor(game.state, ME);
    await open(this, game, seenAll(game.state, age, []));
    await this.page.locator('.talk .line').click();
    await this.page.locator('.stops .choice').first().waitFor();
    await settle(this);
    assert.equal(await this.page.locator('.stops .choice').count(), count);
  },
);
/** 動きが終わるまで待つ。 */
const settle = async ({ page }: ScreenWorld) => {
  await page.clock.runFor(2000);
  await page.waitForFunction(() =>
    document.getAnimations().every(({ playState }) => playState !== 'running'),
  );
};
When('サイコロを振る', async function (this: ScreenWorld) {
  await this.page.getByRole('button', { name: 'サイコロを振る' }).click();
  await this.page.locator('.stops .choice').first().waitFor();
  await settle(this);
});
Then(
  '出た目と、行き先の札が、スクロールしなくても見える',
  async function (this: ScreenWorld) {
    assert.equal(await misplaced(this, '.die'), 0);
    const cards = this.page.locator('.stops .choice');
    assert.ok((await cards.count()) >= 1);
    assert.equal(
      await this.page.locator('.tile.landing').count(),
      await cards.count(),
    );
    assert.equal(await misplaced(this, '.stops .choice'), 0);
    for (const text of await cards.allTextContents()) {
      assert.match(text, /右回りで|左回りで|動かずに/);
      assert.match(text, /マス/);
      assert.doesNotMatch(text, /[+＋]\d/);
    }
  },
);
When('1 つの行き先を選んで決める', async function (this: ScreenWorld) {
  const card = this.page.locator('.stops .choice.on-event').first();
  await card.click();
  assert.equal(await this.page.locator('.tile.active').count(), 1);
  await card.click();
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
        ...state,
        squares: { ...state.squares, [ME]: 6 },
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
    await page.locator('.stops .choice').first().waitFor();
    await settle(this);
  },
);
When('四択のない札を選んで決める', async function (this: ScreenWorld) {
  const card = this.page.locator('.stops .choice.on-pay');
  await card.click();
  await card.click();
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
Then(
  '止まった人とマスが、地図と文で見える',
  async function (this: ScreenWorld) {
    await this.page.locator('.tile.active.on-pay').waitFor();
    assert.equal(await this.page.locator('.walker').count(), 3);
    await this.page.locator('.talk .line', { hasText: '出て' }).waitFor();
  },
);
When('{int} 秒待つ', async function (this: ScreenWorld, seconds: number) {
  await this.page.clock.runFor(seconds * 1000);
});
Then('押さなくても、次へ進んでいる', async function (this: ScreenWorld) {
  assert.equal(await this.page.locator('.tile.active.on-pay').count(), 0);
});

When('次の自分の番まで進める', SLOW, async function (this: ScreenWorld) {
  const { page } = this;
  const roll = page.getByRole('button', { name: /サイコロを振る$/ });
  for (let i = 0; i < 80 && !(await roll.isVisible()); i += 1) {
    const next = page.getByRole('button', { name: /^(次へ|読まない)$/ });
    const choice = page.locator('.choice:not(:disabled)');
    if (await next.first().isVisible()) await next.first().click();
    else if (await choice.first().isVisible()) await choice.first().click();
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
    await this.page.locator('.stops .choice').first().waitFor();
  },
);
