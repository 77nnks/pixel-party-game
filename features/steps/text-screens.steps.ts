import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import {
  askSavings,
  open,
  savedAt,
  type ScreenWorld,
  seenAll,
  skipText,
  SLOW,
} from './screens.steps.ts';

// 文字と選択肢の出方。`npm run test:screens` のときだけ動く。

const TYPING = 6000;
/** 今、目に見えている問いかけと、その全文。 */
const askedIn = async ({ page }: ScreenWorld) => {
  const line = page.locator('.talk .line');
  const [full = '', letters = ''] = await line
    .locator('span')
    .allTextContents();
  return { full, letters };
};

Given(
  '18 歳の進学の場面で、問いかけの文字が出始めている',
  SLOW,
  function (this: ScreenWorld) {
    this.pauseClock = true;
    return askSavings(this);
  },
);
When('18 歳の進学の場面を、待たずに見る', SLOW, function (this: ScreenWorld) {
  return askSavings(this);
});
Then(
  '問いかけは途中まで見え、選択肢は見えない',
  async function (this: ScreenWorld) {
    const { full, letters } = await askedIn(this);
    assert.ok(letters.length > 0 && letters.length < full.length);
    assert.ok(full.startsWith(letters));
    const choices = this.page.locator('.choice');
    assert.ok((await choices.count()) > 1);
    for (const choice of await choices.all()) {
      assert.equal(await choice.isVisible(), false);
    }
  },
);
When('文字が出終わるまで待つ', async function (this: ScreenWorld) {
  await this.page.clock.runFor(TYPING);
});
When('絵を押す', function (this: ScreenWorld) {
  return skipText(this);
});
When('スペースキーを押す', async function (this: ScreenWorld) {
  await this.page.keyboard.press('Space');
});
When('選択肢を1つ選ぶ', async function (this: ScreenWorld) {
  await this.page.locator('.choice').last().click();
});
Then(
  '問いかけの全文と、すべての選択肢が見える',
  async function (this: ScreenWorld) {
    const { full, letters } = await askedIn(this);
    assert.equal(letters, full);
    const choices = await this.page.locator('.choice').all();
    assert.ok(choices.length > 1);
    for (const choice of choices) assert.ok(await choice.isVisible());
  },
);

/** 15歳の自分の番で選び終え、結果だけをまだ見ていない保存を開く。 */
Given(
  '自分の結果の文字が出始めている',
  SLOW,
  async function (this: ScreenWorld) {
    this.pauseClock = true;
    const isMine = ({
      records,
    }: Parameters<Parameters<typeof savedAt>[0]>[0]) =>
      records.findIndex(
        (record) =>
          record.type === 'chose' &&
          record.sibling === 'me' &&
          record.milestone === 15 &&
          Object.keys(record.changes?.pillars ?? {}).length > 0,
      );
    // 全力の円は出さず、すぐに文章から始める。
    const game = savedAt(
      (state) => isMine(state) >= 0,
      (state) => ({
        ...state,
        records: state.records.map((record) => {
          const shown = { ...record };
          if (shown.type === 'chose') delete shown.wheel;
          return shown;
        }),
      }),
    );
    const mine = isMine(game.state);
    const record = game.state.records[mine];
    assert.ok(record?.type === 'chose');
    const seen = seenAll(game.state, 15, [`talk:15:${record.sceneId}:me`]);
    await open(this, game, {
      ...seen,
      done: seen.done.filter((key) => key !== `record:${mine}`),
    });
    await this.page.locator('.talk .line').waitFor();
  },
);
Then('自分に起きた変化は、まだ見えない', async function (this: ScreenWorld) {
  const changes = this.page.locator('.changes');
  assert.equal(await changes.count(), 1);
  assert.equal(await changes.isVisible(), false);
});
Then('自分に起きた変化が見える', async function (this: ScreenWorld) {
  assert.ok(await this.page.locator('.changes').isVisible());
});
