import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import type { LifeRecord } from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  at,
  open,
  savedAt,
  type ScreenWorld,
  seenAll,
  skipText,
  SLOW,
} from './screens.steps.ts';

// 進み方、円、とっておき、読み合いの画面。`npm run test:screens` のときだけ動く。

const ME = 'me';
const choice = ({ page }: ScreenWorld, name: string) =>
  page.locator('.choice', { hasText: name });

Then(
  '選択肢に、伸びそうな柱と下がりそうな柱が見える',
  async function (this: ScreenWorld) {
    assert.ok((await this.page.locator('.choice .sway.up').count()) > 0);
    const down = this.page.locator('.choice .sway.down');
    assert.match((await down.first().textContent()) ?? '', /^▼[^0-9]+$/);
  },
);
Then('「堅実に」と「全力で」を選べる', async function (this: ScreenWorld) {
  for (const name of ['堅実に', '全力で']) {
    assert.ok(await choice(this, name).isEnabled());
  }
});
When('「全力で」を押す', async function (this: ScreenWorld) {
  await choice(this, '全力で').click();
});
Then('選択が決まる', async function (this: ScreenWorld) {
  assert.equal(await this.page.locator('.choice').count(), 0);
});
Then(
  'どの柱に追い風が吹いているかが見える',
  async function (this: ScreenWorld) {
    const trend = await this.page.locator('.guide-bar .trend').textContent();
    assert.match(trend ?? '', /^追い風: .+/);
  },
);

/** 15歳の自分の結果。 */
const isMine = (record: LifeRecord) =>
  record.type === 'chose' && record.sibling === ME && record.milestone === 15;
Given(
  '自分が全力で挑んだ結果が、これから出る',
  SLOW,
  async function (this: ScreenWorld) {
    const game = savedAt(
      ({ records }) => records.some(isMine),
      (state) => ({
        ...state,
        records: state.records.map((record) =>
          isMine(record) && record.type === 'chose'
            ? {
                ...record,
                effort: 'all' as const,
                wheel: {
                  landed: 'great' as const,
                  slices: [
                    { kind: 'great' as const, share: 0.6 },
                    { kind: 'fail' as const, share: 0.4 },
                  ],
                },
              }
            : record,
        ),
      }),
    );
    const mine = game.state.records.findIndex(isMine);
    const record = game.state.records[mine];
    assert.ok(record?.type === 'chose');
    const seen = seenAll(game.state, 15, [`talk:15:${record.sceneId}:me`]);
    this.labels = [record.text];
    await open(this, game, {
      ...seen,
      done: seen.done.filter((key) => key !== `record:${mine}`),
    });
  },
);
Then(
  '起きやすさに分けた円が見え、結果はまだ見えない',
  async function (this: ScreenWorld) {
    const parts = this.page.locator('.wheel li');
    assert.deepEqual(await parts.allTextContents(), ['大成功', '失敗']);
    assert.equal(await this.page.locator('.wheel .landed').count(), 0);
    const talk = (await this.page.locator('.talk').textContent()) ?? '';
    assert.ok(!talk.includes(this.labels[0] ?? ''));
  },
);
Then('円の結果と、結果の文章が見える', async function (this: ScreenWorld) {
  const landed = await this.page.locator('.wheel .landed').textContent();
  assert.equal(landed, '大成功');
  await skipText(this);
  const line = await this.page.locator('.line .spoken').textContent();
  assert.equal(line, this.labels[0]);
});

Given(
  '{string} の番で、読む画面が出ている',
  SLOW,
  async function (this: ScreenWorld, name: string) {
    const game = savedAt(
      (state) => {
        const { task, others } = viewFor(state, ME);
        return (
          at(15)(state) &&
          task.kind === 'read' &&
          others.find(({ id }) => id === task.sibling)?.name === name
        );
      },
      (state) => ({
        ...state,
        siblings: state.siblings.map((sibling) => ({
          ...sibling,
          hand: ['charm' as const, 'yell' as const],
        })),
      }),
    );
    const { turn } = viewFor(game.state, ME);
    const talk = `talk:15:${turn?.sceneId ?? ''}:${turn?.sibling ?? ''}`;
    await open(this, game, seenAll(game.state, 15, [talk]));
    await skipText(this);
    await this.page.locator('.choice').first().waitFor();
  },
);
Then(
  '{string} が選べる道と、使えるとっておきが見える',
  async function (this: ScreenWorld, name: string) {
    const line = await this.page.locator('.line .spoken').textContent();
    assert.ok(line?.startsWith(`${name}は、どれを選ぶと思う？`));
    assert.ok((await this.page.locator('.choice').count()) >= 2);
    const held = this.page.locator('.held');
    assert.equal(await held.filter({ hasText: 'お守り' }).isEnabled(), false);
    assert.equal(await held.filter({ hasText: 'エール' }).isEnabled(), true);
  },
);
When('道を1つ読む', async function (this: ScreenWorld) {
  await this.page.locator('.held', { hasText: 'エール' }).click();
  await this.page.locator('.choice').first().click();
});
Then('番の人を待っていることが見える', async function (this: ScreenWorld) {
  await this.page
    .locator('.line .spoken', { hasText: 'はるが、考えている' })
    .waitFor();
});
