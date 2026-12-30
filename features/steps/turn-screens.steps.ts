import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  at,
  COUNTDOWN,
  open,
  savedAt,
  type ScreenWorld,
  seenAll,
  SLOW,
} from './screens.steps.ts';

// 番の合図、自分の様子、結果発表の画面。`npm run test:screens` のときだけ動く。

const ME = 'me';
const button = ({ page }: ScreenWorld, name: string) =>
  page.getByRole('button', { name, exact: true });

Given(
  '{string} の番の会話が始まる画面を開いている',
  SLOW,
  async function (this: ScreenWorld, name: string) {
    const game = savedAt((state) => {
      const { turn, others } = viewFor(state, ME);
      return (
        at(15)(state) &&
        others.find(({ id }) => id === turn?.sibling)?.name === name
      );
    });
    await open(this, game, seenAll(game.state, 15, []));
  },
);
Then(
  '絵の上に、番の人の顔と名前が大きく見える',
  async function (this: ScreenWorld) {
    const cutIn = this.page.locator('.cut-in');
    assert.equal(await cutIn.locator('strong').textContent(), 'はるの番');
    assert.equal(await cutIn.locator('canvas').count(), 1);
    await cutIn.waitFor();
  },
);
Then(
  '右の欄の番の人にだけ、「番」の印が付いている',
  async function (this: ScreenWorld) {
    const tagged = this.page.locator('.sibling', {
      has: this.page.locator('.turn-tag'),
    });
    assert.equal(await tagged.count(), 1);
    assert.match((await tagged.textContent()) ?? '', /番.*はる/s);
  },
);
Then('会話を進められる', async function (this: ScreenWorld) {
  const line = this.page.locator('.line .spoken');
  const before = await line.textContent();
  await button(this, '次へ').click();
  await button(this, '次へ').click();
  assert.notEqual(await line.textContent(), before);
});

Then('帯に自分の進路と段階が見える', async function (this: ScreenWorld) {
  const goal = await this.page.locator('.guide-bar .my-goal').textContent();
  assert.match(goal ?? '', /^.+ [★☆]{4}$/);
});
When('自分の顔を押す', async function (this: ScreenWorld) {
  await this.page.locator('.sibling').first().click();
});
Then('5 つの柱の今が棒で見える', async function (this: ScreenWorld) {
  const bars = await this.page.locator('.pillars dd').allTextContents();
  assert.equal(bars.length, 5);
  for (const bar of bars) assert.match(bar, /^■*□*$/);
});

Given(
  '対戦が終わり、結果発表が始まっている',
  SLOW,
  async function (this: ScreenWorld) {
    const game = savedAt((state) => state.phase.kind === 'finished');
    await open(this, game, seenAll(game.state, 65, []));
    await this.page.locator('.ceremony').waitFor();
    assert.equal(await this.page.locator('.winner').count(), 0);
  },
);
When('「まとめて見る」を押す', function (this: ScreenWorld) {
  return button(this, 'まとめて見る').click();
});
Then('1位の人がわかる', async function (this: ScreenWorld) {
  assert.ok((await this.page.locator('.winner').count()) >= 1);
});
When('「それぞれの人生を見る」を押す', function (this: ScreenWorld) {
  return button(this, 'それぞれの人生を見る').click();
});
Then('全員の人生の記録が並ぶ', async function (this: ScreenWorld) {
  await this.page.locator('.finale').waitFor();
  assert.equal(await this.page.locator('.lives article').count(), 3);
});

Given(
  '家族の行事が始まる画面を開いている',
  SLOW,
  async function (this: ScreenWorld) {
    const game = savedAt(
      (state) =>
        state.phase.kind === 'familyEvent' &&
        viewFor(state, ME).task.kind === 'playMinigame',
    );
    await open(this, game, seenAll(game.state, 10, []));
  },
);
Then(
  '「始める」を押す前に、遊び方が読める',
  async function (this: ScreenWorld) {
    assert.equal(await this.page.locator('.contest').count(), 0);
    const guide = (await this.page.locator('.talk').textContent()) ?? '';
    assert.match(guide, /走者|テントウムシ/);
  },
);
When(
  '「始める」を 1 回押して、数え終わるまで待つ',
  async function (this: ScreenWorld) {
    await button(this, '始める').click();
    await this.page.locator('.countdown').waitFor();
    await this.page.clock.runFor(COUNTDOWN + 100);
  },
);
Then('ミニゲームを操作できる', async function (this: ScreenWorld) {
  assert.ok((await this.page.locator('.contest button:enabled').count()) > 0);
});
