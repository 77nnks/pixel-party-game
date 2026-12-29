import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  open,
  savedAt,
  type ScreenWorld,
  seenAll,
  skipText,
  SLOW,
} from './screens.steps.ts';

// ピンチの画面。`npm run test:screens` のときだけ動く。

const ME = 'me';

When(
  '自分がピンチになった画面が出る',
  SLOW,
  async function (this: ScreenWorld) {
    // 自分の番の始まりを、結果が悪かった後の状態に置きかえる。
    const game = savedAt(
      (state) => viewFor(state, ME).task.kind === 'chooseScene',
      (state) => ({
        ...state,
        phase: {
          kind: 'askingHelp',
          troubles: {
            [ME]: {
              sceneId: 'club-15',
              text: '店が苦しい',
              pillar: 'siblings',
            },
          },
          asked: {},
          alone: [],
        },
      }),
    );
    await open(this, game, seenAll(game.state, 5, []));
    await skipText(this);
  },
);
Then(
  '頼る相手と、自分で立て直すと、受け入れるが並んでいる',
  async function (this: ScreenWorld) {
    const names = await this.page.locator('.choice').allTextContents();
    assert.equal(names.length, 4);
    for (const [i, name] of [
      /に頼る/,
      /に頼る/,
      /自分で立て直す/,
      /受け入れる/,
    ].entries()) {
      assert.match(names[i] ?? '', name);
    }
  },
);
When('「受け入れる」を 2 回押す', async function (this: ScreenWorld) {
  const accept = this.page.locator('.choice', { hasText: '受け入れる' });
  await accept.click();
  await accept.click();
  await skipText(this);
});
Then(
  '立ち直ったことと、上がった柱が見える',
  async function (this: ScreenWorld) {
    const talk = (await this.page.locator('.talk').textContent()) ?? '';
    assert.match(talk, /立ち直った！/);
    assert.match(talk, /きょうだい仲 ▲/);
  },
);
