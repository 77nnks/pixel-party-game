import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { CUT_TIME, CUTS } from '../../src/ui/title/opening-cuts.ts';
import { openFresh, savings, type ScreenWorld, SLOW } from './screens.steps.ts';

// 設定、オープニング、タイトルの画面。`npm run test:screens` のときだけ動く。

const SEEN = { 'opening-seen': '1' };
const PAST = 'past-matches';
const active = (world: ScreenWorld) =>
  world.page.locator('.settings .active').allTextContents();
const press = (world: ScreenWorld, name: string) =>
  world.page.getByRole('button', { name, exact: true }).click();
const seesTitle = async (world: ScreenWorld) => {
  await world.page.locator('.entrance h1').waitFor();
};
const seesOpening = async (world: ScreenWorld) => {
  await world.page.locator('.opening .film').waitFor();
};

// ---- 019 設定 ----

When('設定を開く', async function (this: ScreenWorld) {
  this.labels = await this.page.locator('.choice b').allTextContents();
  await press(this, '設定');
});
Then('音と文字の速さと動きを選べる', async function (this: ScreenWorld) {
  assert.deepEqual(
    await this.page.locator('.settings legend').allTextContents(),
    ['効果音', '曲', '文字の速さ', '画面の動き'],
  );
});
Then('記録を消すボタンはない', async function (this: ScreenWorld) {
  assert.equal(await this.page.getByText('記録を消す').count(), 0);
});

Given('文字の速さを「すぐ全部」にしている', function (this: ScreenWorld) {
  this.stored = { display: '{"text":"instant"}' };
});

const FIRST = ['中', '小', 'ふつう', '端末に合わせる'];
Given(
  'タイトルで設定を開き、すべての項目を変えた',
  SLOW,
  async function (this: ScreenWorld) {
    await openFresh(this, SEEN);
    await press(this, '設定');
    assert.deepEqual(await active(this), FIRST);
    for (const row of await this.page.locator('.settings fieldset').all()) {
      await row.locator('button').last().click();
    }
    assert.deepEqual(await active(this), ['大', '大', 'すぐ全部', '減らす']);
  },
);
When('「最初の設定に戻す」を押す', async function (this: ScreenWorld) {
  await press(this, '最初の設定に戻す');
});
Then('すべての項目が最初の値になる', async function (this: ScreenWorld) {
  assert.deepEqual(await active(this), FIRST);
});

const stored = (world: ScreenWorld, key: string) =>
  world.page.evaluate((name) => localStorage.getItem(name), key);
Given(
  '前回までの記録と、ひとりの続きがある',
  SLOW,
  async function (this: ScreenWorld) {
    await openFresh(this, {
      [PAST]: JSON.stringify([{ version: 1, lives: [] }]),
      'solo-game': JSON.stringify({
        game: savings(),
        progress: { age: 18, done: [], focus: null },
      }),
    });
    await this.page.getByText('前回までの記録').waitFor();
  },
);
When(
  'タイトルの設定で、記録を消すボタンを 1 回押す',
  async function (this: ScreenWorld) {
    await press(this, '設定');
    await press(this, '前回までの記録を消す');
  },
);
Then('記録はまだ残っている', async function (this: ScreenWorld) {
  assert.ok(await stored(this, PAST));
});
When('記録を消すボタンをもう一度押す', async function (this: ScreenWorld) {
  await press(this, 'もう一度押すと、消えて戻せません');
});
Then(
  '記録は消え、ひとりの続きは残っている',
  async function (this: ScreenWorld) {
    assert.equal(await stored(this, PAST), null);
    await press(this, '閉じる');
    await this.page.getByText('ひとりの続きから').waitFor();
    assert.equal(await this.page.getByText('前回までの記録').count(), 0);
  },
);

// ---- 020 オープニングとタイトル ----

When('初めての端末でゲームを開く', SLOW, function (this: ScreenWorld) {
  return openFresh(this);
});
Then('「画面を押して始める」が見える', async function (this: ScreenWorld) {
  await this.page.getByText('画面を押して始める').waitFor();
});
const start = async function (this: ScreenWorld) {
  await this.page.locator('.gate').click();
  await this.page.clock.runFor(100);
};
When('画面を押す', start);
const watch = async function (this: ScreenWorld) {
  // 静止画を比べる間に、実時間で次の場面に進まないようにする。
  if (this.isCalm) this.pauseClock = true;
  await openFresh(this);
  await start.call(this);
};
Given('初めての端末でオープニングを見ている', SLOW, watch);
When('初めての端末でオープニングを見る', SLOW, watch);
Then('オープニングが始まる', function (this: ScreenWorld) {
  return seesOpening(this);
});
When('オープニングの終わりまで待つ', SLOW, async function (this: ScreenWorld) {
  await this.page.clock.fastForward(CUTS.length * CUT_TIME + 100);
  await this.page.clock.fastForward(5000);
});
Then('タイトルが見える', function (this: ScreenWorld) {
  return seesTitle(this);
});

Given('オープニングを見たことがある', function (this: ScreenWorld) {
  this.stored = SEEN;
});
When('ゲームを開く', SLOW, function (this: ScreenWorld) {
  return openFresh(this);
});
When('タイトルで「オープニング」を選ぶ', function (this: ScreenWorld) {
  return press(this, 'オープニング');
});
When('タイトルで「遊び方」を選ぶ', function (this: ScreenWorld) {
  return press(this, '遊び方');
});
When('初めての端末で、招待のリンクを開く', SLOW, function (this: ScreenWorld) {
  return openFresh(this, {}, '?room=123456');
});
Then(
  'オープニングは流れず、部屋に入る画面になる',
  async function (this: ScreenWorld) {
    await this.page.locator('.rooms').waitFor();
    assert.equal(await this.page.locator('.gate, .opening').count(), 0);
  },
);
When('「飛ばす」を押す', function (this: ScreenWorld) {
  return press(this, '飛ばす');
});

Then(
  '場面は、流れる動きを使わずに切り替わる',
  async function (this: ScreenWorld) {
    const caption = this.page.locator('.caption');
    assert.equal(await caption.textContent(), CUTS[0]?.line);
    const veil = await this.page
      .locator('.veil')
      .evaluate((each) => getComputedStyle(each).transitionDuration);
    assert.equal(veil, '0s');
    const frame = () =>
      this.page
        .locator('.film canvas')
        .evaluate((each) => (each as HTMLCanvasElement).toDataURL());
    await this.page.clock.runFor(CUT_TIME);
    assert.equal(await caption.textContent(), CUTS[1]?.line);
    const before = await frame();
    const startTime = await this.page.evaluate(() => performance.now());
    await this.page.clock.runFor(1000);
    const endTime = await this.page.evaluate(() => performance.now());
    assert.equal(endTime - startTime, 1000);
    assert.equal(await caption.textContent(), CUTS[1]?.line);
    assert.ok((await frame()) === before, '同じ場面の中で絵が変わった');
  },
);

Then(
  '友達と遊ぶ、ひとりで遊ぶ、遊び方、設定を選べる',
  async function (this: ScreenWorld) {
    for (const name of ['友達と遊ぶ', 'ひとりで遊ぶ', '遊び方', '設定']) {
      const box = await this.page
        .getByRole('button', { name, exact: true })
        .boundingBox();
      assert.ok(box && box.height >= 44, name);
    }
  },
);
Then(
  '目的、がんばることと行き先、選び方、勝ち方、ピンチの助け合い、大事件、読みととっておき、友達との始め方が順に読める',
  async function (this: ScreenWorld) {
    for (const word of [
      '幸せな人生',
      '行き先',
      'どうするか',
      '目標',
      'ピンチ',
      '大事件',
      '手を出す',
      '友達と',
    ]) {
      const title = this.page.locator('.guide h2');
      assert.ok((await title.textContent())?.includes(word), word);
      await this.page.locator('.guide .primary').click();
    }
    await this.page.locator('.guide').waitFor({ state: 'detached' });
  },
);
