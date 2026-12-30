import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import type { Page } from 'playwright-core';
import { openFresh, type ScreenWorld, SLOW } from './screens.steps.ts';

interface RoomWorld extends ScreenWorld {
  host: Page;
  guests: Page[];
  path: string;
  address: string;
  disconnectedAt: number;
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
  const path = await choice.locator('b').innerText();
  await choice.click();
  await choice.click();
  await page.locator('.my-goal').filter({ hasText: path }).waitFor();
  return path;
};

/** 今できることを1つ進める。サイコロは、振ってよいときだけ振る。 */
const proceed = async (page: Page, rolls: boolean) => {
  const ways = [
    // 学校と公園では試練が始まるので、下の道を右へ進む。
    page.locator('button.tile.next').last(),
    page.getByRole('button', {
      name: /^(次へ|読まずに見守る|ここに止まる|結果を見る)$/,
    }),
    ...(rolls
      ? [page.getByRole('button', { name: 'サイコロを振る', exact: true })]
      : []),
    // 先頭は、選んだ後に押すと、選び直しになる。
    page.locator('.choice:not(:disabled)').last(),
  ];
  for (const way of ways) {
    if (!(await way.first().isVisible())) continue;
    // 押す前に画面が進むことがある。そのときは、次の回で見直す。
    await way
      .first()
      .click({ timeout: 1000 })
      .catch(() => undefined);
    return;
  }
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
When('あきが進路を決めて画面を閉じる', SLOW, async function (this: RoomWorld) {
  this.path = await choose(this.host);
  await this.host.close();
});
Then(
  '残った全員にあきの通信切れが見え、はるは進路を決められる',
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
  'あきの進路が残り、全員にあきの復帰が見える',
  SLOW,
  async function (this: RoomWorld) {
    await this.host
      .locator('.my-goal')
      .filter({ hasText: this.path })
      .waitFor();
    await hostBadge(this.host).getByText('あなた', { exact: true }).waitFor();
    for (const guest of this.guests)
      await hostBadge(guest).getByText('友達', { exact: true }).waitFor();
  },
);

When(
  'あきが進路を選ぶ前に切断し、はるだけが進路を決める',
  SLOW,
  async function (this: RoomWorld) {
    await this.host.locator('.choices .choice').first().waitFor();
    this.disconnectedAt = performance.now();
    await this.host.close();
    const [haru] = this.guests;
    assert.ok(haru);
    await hostBadge(haru).getByText('通信が切れた', { exact: true }).waitFor();
    await choose(haru);
  },
);
When(
  '1分待ってはるがおまかせで進める',
  { timeout: 100000 },
  async function (this: RoomWorld) {
    const [haru] = this.guests;
    assert.ok(haru);
    const vote = haru.getByRole('button', { name: 'おまかせで進める' });
    assert.equal(await vote.count(), 0);
    await vote.waitFor({ timeout: 90_000 });
    assert.ok(
      performance.now() - this.disconnectedAt >= 60_000,
      '切断から1分経つ前に投票できた',
    );
    await vote.click();
    await hostBadge(haru).getByText('通信切れ・おまかせ').waitFor();
  },
);
Then(
  'あきには進路があり、5歳の番を自分で進められる',
  { timeout: 170_000 },
  async function (this: RoomWorld) {
    const page = this.host;
    await page.locator('.my-goal').waitFor();
    this.path = await page.locator('.my-goal').innerText();
    // いない間に、あきの1回目の番はおまかせで終わる。試練に成功していることもある。
    assert.match(this.path, /^.+の道 [★☆]{4}$/);
    // 部屋のサイコロは偶然なので、出来事や読みもありうる。2人で進めて、次の番を待つ。
    // 試練は遊ばず、時間切れを待つ。
    const roll = page.getByRole('button', { name: /サイコロを振る$/ });
    const [haru] = this.guests;
    assert.ok(haru);
    const until = performance.now() + 150_000;
    while (!(await roll.isVisible()) && performance.now() < until) {
      await proceed(haru, true);
      await proceed(page, false);
      await page.waitForTimeout(200);
    }
    await roll.click({ timeout: 15000 });
    await page.locator('.pad').waitFor();
  },
);
Then('両方の端末に、同じ進路が見える', SLOW, async function (this: RoomWorld) {
  const [haru] = this.guests;
  assert.ok(haru);
  const shown = await Promise.all(
    [this.host, haru].map((page) =>
      hostBadge(page).locator('.path').innerText(),
    ),
  );
  assert.equal(shown[0], shown[1]);
  assert.ok(this.path.startsWith(shown[0]?.split(' ')[0] ?? '違う'));
});
