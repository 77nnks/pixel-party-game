import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import type { Page } from 'playwright-core';
import { openFresh, type ScreenWorld, SLOW } from './screens.steps.ts';

interface RoomWorld extends ScreenWorld {
  host: Page;
  guests: Page[];
  goal: string;
  address: string;
}
const names = ['あき', 'はる', 'なつ', 'ふゆ'];
const press = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();
const avatar = async (page: Page, name: string) => {
  await press(page, '名前と色');
  await page.getByLabel('呼び名（8文字まで）').fill(name);
  await press(page, 'この分身で生まれる');
  await page.locator('.code').waitFor();
};
const hostBadge = (page: Page) =>
  page.locator('.sibling').filter({ hasText: 'あき' });
const choose = async (page: Page) => {
  const choice = page.locator('.choices .choice').first();
  const goal = await choice.locator('b').innerText();
  await choice.click();
  await choice.click();
  await page.locator('.my-goal').filter({ hasText: goal }).waitFor();
  return goal;
};

Given(
  '別々の端末から {int} 人が同じ部屋に集まった',
  { timeout: 90000 },
  async function (this: RoomWorld, count: number) {
    const host = await openFresh(this, { 'opening-seen': '1' });
    this.host = host;
    this.address = host.url();
    await press(host, '友達と遊ぶ');
    await press(host, '部屋を作る');
    await avatar(host, 'あき');
    const code = (await host.locator('.code').innerText()).replaceAll(' ', '');
    assert.match(code, /^\d{6}$/);
    this.guests = [];
    for (const name of names.slice(1, count)) {
      // 最初の友達は合言葉で、残りの友達は招待リンクで入る。
      const byCode = this.guests.length === 0;
      const guest = await openFresh(
        this,
        { 'opening-seen': '1' },
        byCode ? '' : '?room=' + code,
      );
      if (byCode) {
        await press(guest, '友達と遊ぶ');
        await guest.getByLabel('合言葉の6つの数字').fill(code);
        await press(guest, '部屋に入る');
      }
      await avatar(guest, name);
      this.guests.push(guest);
    }
    for (const page of this.pages) {
      await page
        .locator('.seats b')
        .nth(count - 1)
        .waitFor();
      assert.deepEqual(
        await page.locator('.seats b').allTextContents(),
        names.slice(0, count),
      );
    }
  },
);

When(
  '全員が準備し、あきが人生を始める',
  SLOW,
  async function (this: RoomWorld) {
    const start = this.host.getByRole('button', { name: '人生を始める' });
    assert.ok(await start.isDisabled());
    for (const page of this.pages) await press(page, '準備できた！');
    await start.click();
  },
);
Then(
  '全員の端末に同じ家族ときょうだいが見える',
  SLOW,
  async function (this: RoomWorld) {
    const families = new Set<string>();
    for (const page of this.pages) {
      await page.locator('.choices .choice').first().waitFor();
      families.add(
        await page.locator('h2').filter({ hasText: '生まれた' }).innerText(),
      );
      assert.equal(await page.locator('.sibling').count(), this.pages.length);
      for (const name of names.slice(0, this.pages.length))
        await page
          .locator('.sibling')
          .getByText(name, { exact: true })
          .waitFor();
    }
    assert.equal(families.size, 1);
  },
);
When('あきが目標を決めて画面を閉じる', SLOW, async function (this: RoomWorld) {
  this.goal = await choose(this.host);
  await this.host.close();
});
Then(
  '残った全員にあきの通信切れが見え、はるは目標を決められる',
  SLOW,
  async function (this: RoomWorld) {
    for (const guest of this.guests)
      await hostBadge(guest)
        .getByText('通信が切れた', { exact: true })
        .waitFor();
    const [haru] = this.guests;
    assert.ok(haru);
    await choose(haru);
  },
);
When(
  'あきが同じ端末でゲームを開き直す',
  SLOW,
  async function (this: RoomWorld) {
    this.host = await this.host.context().newPage();
    this.host.setDefaultTimeout(8000);
    await this.host.goto(this.address);
  },
);
Then(
  'あきの目標が残り、全員にあきの復帰が見える',
  SLOW,
  async function (this: RoomWorld) {
    await this.host
      .locator('.my-goal')
      .filter({ hasText: this.goal })
      .waitFor();
    await hostBadge(this.host).getByText('あなた', { exact: true }).waitFor();
    for (const guest of this.guests)
      await hostBadge(guest).getByText('友達', { exact: true }).waitFor();
  },
);
