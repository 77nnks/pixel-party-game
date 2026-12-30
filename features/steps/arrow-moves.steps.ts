import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import type { ScreenWorld } from './screens.steps.ts';

interface ArrowWorld extends ScreenWorld {
  /** 進む前に、自分がいた所。 */
  start: string | null;
  /** 最後に押したキー。 */
  key: string;
  /** 矢印ボタンの、始めの位置。 */
  pad: unknown;
}

const KEYS = [
  ['ArrowUp', 'ArrowDown'],
  ['ArrowLeft', 'ArrowRight'],
  ['ArrowDown', 'ArrowUp'],
  ['ArrowRight', 'ArrowLeft'],
] as const;
const arrows = '.pad .step';

const myPlace = ({ page }: ScreenWorld) =>
  page.locator('.walker').first().getAttribute('style');
const canPress = async ({ page }: ScreenWorld) => {
  const buttons = await page.locator(arrows).all();
  return Promise.all(buttons.map((item) => item.isEnabled()));
};
/** 進める向きのうち、来た方向ではないもの。 */
const openWay = async (world: ArrowWorld) => {
  const back = KEYS.find(([key]) => key === world.key)?.[1];
  const isOpen = await canPress(world);
  return KEYS.findIndex(([key], i) => isOpen[i] === true && key !== back);
};
const press = async (world: ArrowWorld, key: string) => {
  await world.page.keyboard.press(key);
  await world.page.clock.runFor(500);
};
const pressOpen = async (world: ArrowWorld) => {
  const key = KEYS[await openWay(world)]?.[0] ?? assert.fail('進めない');
  await press(world, key);
  world.key = key;
};
const isAtEnd = ({ page }: ScreenWorld) =>
  page.locator('.steps .primary').isVisible();

When('4 が出るように、Enterキーで振る', async function (this: ArrowWorld) {
  const { page } = this;
  this.start = await myPlace(this);
  await page.evaluate(() => Object.assign(window, { nextRandom: 0.5 }));
  await press(this, 'Enter');
  await page.locator('.pad').waitFor();
  await page.evaluate(() => Object.assign(window, { nextRandom: undefined }));
  await page.clock.runFor(2000);
});
When('進める方向の矢印キーを押す', async function (this: ArrowWorld) {
  await pressOpen(this);
});
When('来た方向の矢印キーを押す', async function (this: ArrowWorld) {
  const back = KEYS.find(([key]) => key === this.key)?.[1];
  await press(this, back ?? assert.fail());
  this.key = '';
});
Then('残りは 3 マスで、1マス動いている', async function (this: ArrowWorld) {
  await this.page.locator('.talk .line', { hasText: 'あと3マス' }).waitFor();
  assert.notEqual(await myPlace(this), this.start);
});
Then('残りは 4 マスで、元のマスにいる', async function (this: ArrowWorld) {
  await this.page.locator('.talk .line', { hasText: '4が出た' }).waitFor();
  if (this.start) assert.equal(await myPlace(this), this.start);
  assert.equal(
    await this.page.getByRole('button', { name: '1マス戻る' }).count(),
    0,
  );
});
When('残りがなくなるまで、矢印キーで進む', async function (this: ArrowWorld) {
  for (let i = 0; i < 4; i += 1) await pressOpen(this);
  assert.equal(await isAtEnd(this), true);
});
When('Enterキーを押す', async function (this: ArrowWorld) {
  await press(this, 'Enter');
});
When('道のない方向の矢印キーを押す', async function (this: ArrowWorld) {
  this.start = await myPlace(this);
  const closed = (await canPress(this)).indexOf(false);
  await press(this, KEYS[closed]?.[0] ?? assert.fail('全部の方向へ進める'));
});

const padPlace = ({ page }: ScreenWorld) => page.locator('.pad').boundingBox();
Then(
  '4方向の矢印ボタンが見え、進めない方向は押せない',
  async function (this: ArrowWorld) {
    this.pad = await padPlace(this);
    const isOpen = await canPress(this);
    assert.equal(isOpen.length, 4);
    // 押せる矢印の数は、光っている隣のマスの数と同じ。
    assert.equal(
      isOpen.filter(Boolean).length,
      await this.page.locator('button.tile.next').count(),
    );
  },
);
When('残りがなくなるまで、矢印ボタンで進む', async function (this: ArrowWorld) {
  this.key = '';
  for (let i = 0; i < 4; i += 1) {
    const way = await openWay(this);
    await this.page.locator(arrows).nth(way).click();
    await this.page.clock.runFor(500);
    this.key = KEYS[way]?.[0] ?? assert.fail('進めない');
  }
});
Then('矢印ボタンの位置は、始めと変わらない', async function (this: ArrowWorld) {
  assert.deepEqual(await padPlace(this), this.pad);
});
When(
  '設定を開いて、進める方向の矢印キーを押す',
  async function (this: ArrowWorld) {
    const { page } = this;
    this.start = await myPlace(this);
    const key = KEYS[await openWay(this)]?.[0] ?? assert.fail();
    await page.getByRole('button', { name: '設定' }).click();
    await page.locator('dialog[open]').waitFor();
    await press(this, key);
  },
);
