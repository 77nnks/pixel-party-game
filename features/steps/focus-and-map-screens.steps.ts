import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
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
  assert.ok((await this.page.locator('.tile.open').count()) >= 4);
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
      assert.match(text, /[▲★]/);
      assert.doesNotMatch(text, /[+＋]\d/);
    }
  },
);
When('1 つの行き先を選んで決める', async function (this: ScreenWorld) {
  const card = this.page.locator('.stops .choice').first();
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
