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
  '{int}×{int} の画面に、町の地図が出ている',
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
    await this.page.locator('.spot').first().waitFor();
    await this.page.clock.runFor(2000);
  },
);
Then(
  '行ける場所の札が、重ならず、スクロールしなくても見える',
  async function (this: ScreenWorld) {
    assert.ok((await this.page.locator('.spot').count()) >= 3);
    assert.equal(await misplaced(this, '.spot'), 0);
    for (const text of await this.page.locator('.spot').allTextContents()) {
      assert.match(text, /[▲★]/);
      assert.doesNotMatch(text, /[+＋]\d/);
    }
  },
);
When('1 つの場所を選んで決める', async function (this: ScreenWorld) {
  const spot = this.page.locator('.spot').first();
  this.labels = [(await spot.locator('strong').textContent()) ?? ''];
  await spot.click();
  const line = this.page.locator('.talk .line .spoken');
  assert.ok((await line.textContent())?.includes(this.labels[0] ?? '？'));
  await this.page.getByRole('button', { name: 'ここへ行く' }).click();
});
Then('その場所の出来事の会話が始まる', async function (this: ScreenWorld) {
  await this.page.locator('.talk .line').waitFor();
  assert.equal(await this.page.locator('.town').isVisible(), false);
  assert.ok(
    (await this.page.locator('.place').textContent())?.includes('15歳'),
  );
  assert.equal(await this.page.locator('.choice').count(), 0);
});
