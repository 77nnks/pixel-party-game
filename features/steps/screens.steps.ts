import { openRound } from '../../src/domain/match/match.ts';
import assert from 'node:assert/strict';
import {
  After,
  AfterAll,
  Given,
  Then,
  When,
  World,
  setDefaultTimeout,
} from '@cucumber/cucumber';
import type { Browser, Locator, Page } from 'playwright-core';
import type { Unstable_DevWorker } from 'wrangler';
import type { Progress } from '../../src/application/playback.ts';
import { startSoloGame } from '../../src/application/solo-game.ts';
import { initialAvatar } from '../../src/domain/avatar/index.ts';
import { decide } from '../../src/domain/computer/computer.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import { act } from '../../src/domain/match/action.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import { type Milestone, MILESTONES } from '../../src/domain/shared/types.ts';
import { personalityOf } from '../../tests/computer-match.ts';

// 実際の画面を開いて確かめる。`npm run test:screens` のときだけ動く。

export interface ScreenWorld extends World {
  page: Page;
  pages: Page[];
  size: { width: number; height: number };
  isMuted: boolean;
  isCalm: boolean;
  pauseClock?: boolean;
  preparePage?: (page: Page) => Promise<void>;
  labels: string[];
  /** 開く前から、端末に残っているもの。 */
  stored: Readonly<Record<string, string>>;
}

export const SLOW = { timeout: 30_000 };
// 1ステップで複数のブラウザー操作を待つ。通常のBDDの制限時間は変えない。
if (process.env.SCREENS) setDefaultTimeout(SLOW.timeout);
let browser: Browser | null = null;
let server: Unstable_DevWorker | undefined;

/** Chromeか、CHROMIUM_PATHのブラウザーを使う。 */
const launch = async (): Promise<Browser> => {
  if (browser) return browser;
  const { chromium } = await import('playwright-core');
  // 本番と同じWorkerから画面と部屋を配り、保存はテスト中だけにする。
  process.env.WRANGLER_SEND_METRICS = 'false';
  process.env.XDG_CONFIG_HOME ??= process.cwd() + '/.wrangler/test-config';
  const { unstable_dev } = await import('wrangler');
  server = await unstable_dev('src/worker/index.ts', {
    config: 'wrangler.jsonc',
    local: true,
    logLevel: 'warn',
    ip: '127.0.0.1',
    port: 0,
    persist: false,
    experimental: {
      disableExperimentalWarning: true,
      disableDevRegistry: true,
    },
  });
  const executablePath = process.env.CHROMIUM_PATH;
  browser = await chromium.launch(
    executablePath ? { executablePath } : { channel: 'chrome' },
  );
  return browser;
};
AfterAll(async () => {
  try {
    await browser?.close();
  } finally {
    await server?.stop();
  }
});
After(async function (this: ScreenWorld) {
  for (const page of this.pages ?? []) await page.context().close();
});

const ME = 'me';
/** 自分のすることが、目当てのところに来るまで進めた保存を作る。 */
export const savedAt = (
  isThere: (state: MatchState) => boolean,
  change: (state: MatchState) => MatchState = (state) => state,
) => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const { state, ...saved } = playedUntil(isThere, seed);
    if (isThere(state)) return { ...saved, state: change(state) };
  }
  return assert.fail('目当てのところまで進めなかった');
};
const playedUntil = (isThere: (state: MatchState) => boolean, seed: number) => {
  const random = seededRandom(seed);
  const game = startSoloGame({
    avatar: { ...initialAvatar, name: 'あき' },
    random,
  });
  game.stop();
  const saved = game.save();
  const context = { catalog: lifeCatalog, random };
  let { state } = saved;
  for (let i = 0; i < 500 && !isThere(state); i += 1) {
    for (const { id } of state.siblings) {
      if (isThere(state)) break;
      const view = viewFor(state, id);
      const action = decide(
        view,
        lifeCatalog,
        personalityOf('easygoing'),
        random,
      );
      if (action) state = act(state, id, action, context);
    }
  }
  return { ...saved, state };
};
/** 今までのことは、全部見たことにする。 */
export const seenAll = (
  { records }: MatchState,
  age: number,
  talks: readonly string[],
): Progress => ({
  age,
  done: [
    ...records.flatMap((_, i) => [`reveal:${i}`, `answer:${i}`, `record:${i}`]),
    ...talks,
  ],
});

/** 端末に何が残っているかを決めて、ゲームを開く。 */
export const openFresh = async (
  world: ScreenWorld,
  stored: Readonly<Record<string, string>> = {},
  query = '',
  hasTouch = false,
): Promise<Page> => {
  const context = await (
    await launch()
  ).newContext({
    viewport: world.size ?? { width: 1024, height: 768 },
    reducedMotion: world.isCalm ? 'reduce' : 'no-preference',
    hasTouch,
  });
  const page = await context.newPage();
  world.pages = [...(world.pages ?? []), page];
  world.page = page;
  page.setDefaultTimeout(8000);
  if (world.pauseClock) {
    // 実行環境の速さにかかわらず、runFor で進めた分だけ文字を出す。
    const start = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 60_000);
  } else {
    await page.clock.install();
  }
  await page.addInitScript(
    (entries) => {
      for (const [key, value] of entries) localStorage.setItem(key, value);
    },
    Object.entries({ ...world.stored, ...stored }),
  );
  // 運で結果が変わらないように、画面の中の乱数を決めておく。
  await page.addInitScript(() => {
    let state = 1;
    Math.random = () => {
      const { nextRandom } = window as { nextRandom?: number };
      state = (state * 1103515245 + 12345) % 2 ** 31;
      return nextRandom ?? state / 2 ** 31;
    };
  });
  await world.preparePage?.(page);
  assert.ok(server);
  await page.goto(`http://${server.address}:${server.port}/${query}`);
  await page.clock.runFor(100);
  return page;
};

/** ひとりの続きから、対戦に戻る。 */
export const open = async (
  world: ScreenWorld,
  game: { readonly state: MatchState },
  progress: Progress,
  hasTouch = false,
): Promise<Page> => {
  const stored = {
    'solo-game': JSON.stringify({ game, progress }),
    sound: world.isMuted ? '{"effects":0,"music":0}' : '{}',
  };
  const page = await openFresh(world, stored, '', hasTouch);
  await page.getByText('ひとりの続きから').click();
  await page.clock.runFor(100);
  return page;
};

export const at = (age: Milestone) => (state: MatchState) =>
  MILESTONES[state.milestoneIndex] === age && state.phase.kind === 'choosing';
/** 18歳の、だれが進学するかを決める場面。 */
export const savings = () =>
  savedAt(at(18), (state) => ({
    ...state,
    support: 1,
    phase: {
      kind: 'choosing',
      ...openRound(
        Object.fromEntries(state.siblings.map(({ id }) => [id, 'savings-18'])),
      ),
    },
  }));
/** 問いかけの文字が出始めたところで止める。 */
export const askSavings = async (world: ScreenWorld): Promise<void> => {
  const game = savings();
  await open(world, game, seenAll(game.state, 18, ['talk:18:savings-18:']));
};
/** 絵を押して、残りの文字を全部出す。 */
export const skipText = ({ page }: Pick<ScreenWorld, 'page'>) =>
  page.locator('.stage canvas').first().click();
const openSavings = async (world: ScreenWorld): Promise<void> => {
  await askSavings(world);
  await skipText(world);
  await world.page.locator('.choice').first().waitFor();
};
const boxOf = async (locator: Locator) =>
  (await locator.boundingBox()) ?? assert.fail('見えていない');
const labelsOf = (page: Page) => page.locator('.choice b').allTextContents();

When('18 歳の進学の場面が画面に出る', SLOW, function (this: ScreenWorld) {
  return openSavings(this);
});
Given('18 歳の進学の場面が画面に出ている', SLOW, function (this: ScreenWorld) {
  return openSavings(this);
});
Then(
  '上に場面の絵、下に文章と選択肢が見える',
  async function (this: ScreenWorld) {
    const picture = await boxOf(this.page.locator('.stage canvas'));
    const line = await boxOf(this.page.locator('.talk .line'));
    const choice = await boxOf(this.page.locator('.choice').first());
    assert.ok(line.y >= picture.y + picture.height - 1);
    assert.ok(choice.y > line.y);
  },
);
Then('絵の左下に「18歳」が見える', async function (this: ScreenWorld) {
  const picture = await boxOf(this.page.locator('.stage canvas'));
  const place = this.page.locator('.place');
  assert.match((await place.textContent()) ?? '', /18歳/);
  const box = await boxOf(place);
  assert.ok(box.x < picture.x + picture.width / 4);
  assert.ok(box.y > picture.y + (picture.height * 3) / 4);
});

const DECIDED = '✓ 決めた';
When('きょうだいが選び終える', SLOW, async function (this: ScreenWorld) {
  await openSavings(this);
  this.labels = await labelsOf(this.page);
  await this.page.clock.runFor(6000);
});
Then('選び終えた人の顔に印が付く', async function (this: ScreenWorld) {
  const marks = await this.page.locator('.sibling .mark').allTextContents();
  assert.deepEqual(marks, ['…考え中', DECIDED, DECIDED]);
});
Then('その人が何を選んだかは見えない', async function (this: ScreenWorld) {
  const seen = (await this.page.locator('aside').textContent()) ?? '';
  for (const label of this.labels) assert.ok(!seen.includes(label));
});

When('きょうだいの顔を押す', async function (this: ScreenWorld) {
  this.labels = await labelsOf(this.page);
  await this.page.locator('.sibling').nth(1).click();
});
Then('その人のこれまでの暮らしが見える', async function (this: ScreenWorld) {
  const sheet = this.page.getByRole('dialog');
  assert.match((await sheet.textContent()) ?? '', /のこれまで.*15歳:/s);
});
When('それを閉じる', async function (this: ScreenWorld) {
  await this.page.getByRole('button', { name: '閉じる' }).click();
});
Then('同じ場面の選択肢に戻る', async function (this: ScreenWorld) {
  assert.equal(await this.page.getByRole('dialog').count(), 0);
  assert.deepEqual(await labelsOf(this.page), this.labels);
});

const pressChoice = async function (this: ScreenWorld) {
  await this.page.locator('.choice').last().click();
};
When('選択肢を 1 回押す', pressChoice);
When('「堅実に」を押す', async function (this: ScreenWorld) {
  await this.page.locator('.choice', { hasText: '堅実に' }).click();
});
Then('まだ決まらず、確認が見える', async function (this: ScreenWorld) {
  assert.match(
    (await this.page.locator('.choice.active').textContent()) ?? '',
    /選び直せる/,
  );
});
Then(
  '選択が決まり、ほかの人を待っていることが見える',
  async function (this: ScreenWorld) {
    assert.equal(await this.page.locator('.choice').count(), 0);
    await this.page
      .locator('.line .spoken', { hasText: 'ほかの人を待っています' })
      .waitFor();
  },
);

Given(
  '画面は横 {int} 、縦 {int} である',
  function (this: ScreenWorld, width: number, height: number) {
    this.size = { width, height };
  },
);
Then(
  'すべての選択肢が画面の中に収まっている',
  async function (this: ScreenWorld) {
    // 下から出てくる動きの途中ではなく、止まった位置を測る。
    await this.page
      .locator('.choices')
      .evaluate((list) =>
        Promise.all(
          list.getAnimations({ subtree: true }).map(({ finished }) => finished),
        ),
      );
    const choices = await this.page.locator('.choice').all();
    assert.ok(choices.length >= 2);
    for (const choice of choices) {
      const { x, y, width, height } = await boxOf(choice);
      assert.ok(x >= 0 && x + width <= this.size.width);
      assert.ok(y >= 0 && y + height <= this.size.height);
    }
  },
);

When('タブレットを縦に持つ', SLOW, async function (this: ScreenWorld) {
  await openSavings(this);
  await this.page.setViewportSize({ width: 768, height: 1024 });
});
Then('横にするよう案内が見える', async function (this: ScreenWorld) {
  await this.page.getByText('画面を横向きにしてください').waitFor();
});

When('選ぶ画面の押せる所を調べる', SLOW, function (this: ScreenWorld) {
  return openSavings(this);
});
Then('どれも縦横 44 ピクセル以上ある', async function (this: ScreenWorld) {
  const buttons = await this.page.locator('button:visible').all();
  assert.ok(buttons.length > 3);
  for (const each of buttons) {
    const { width, height } = await boxOf(each);
    const name = await each.textContent();
    assert.ok(width >= 44 && height >= 44, `${name}: ${width}×${height}`);
  }
});

When('選ぶ画面を白黒にする', SLOW, async function (this: ScreenWorld) {
  await openSavings(this);
  await this.page.addStyleTag({ content: 'html{filter:grayscale(1)}' });
  await this.page.clock.runFor(6000);
});
Then(
  'どの顔にも名前があり、選び終えた印は文字と形でわかる',
  async function (this: ScreenWorld) {
    const faces = await this.page.locator('.sibling').allTextContents();
    assert.equal(faces.length, 3);
    for (const [i, name] of ['あき', 'はる', 'なつ'].entries()) {
      assert.ok(faces[i]?.includes(name));
    }
    assert.ok(faces.slice(1).every((face) => face.includes(DECIDED)));
  },
);

// ---- 014 動きと音 ----

Given('すべての音を消している', function (this: ScreenWorld) {
  this.isMuted = true;
});
Given('端末で「動きを減らす」を設定している', function (this: ScreenWorld) {
  this.isCalm = true;
});
When('次の年齢へ進む', SLOW, async function (this: ScreenWorld) {
  const game = savings();
  await open(this, game, seenAll(game.state, 15, []));
  // 年が進む前に、途中の順位が出る。仕様029。
  await this.page.getByRole('button', { name: '次へ' }).click();
  await this.page.locator('.year').waitFor();
});
Then(
  '1 年ずつの動きを使わずに、次の年齢に切り替わる',
  async function (this: ScreenWorld) {
    const year = this.page.locator('.year');
    assert.match((await year.textContent()) ?? '', /18/);
  },
);

/** 18歳の会話が、始まるところ。 */
const openTalk = async (world: ScreenWorld) => {
  const game = savings();
  return open(world, game, seenAll(game.state, 18, []));
};
/** 読み上げ用の全文と、目に見えている文字。 */
const typedOn = async (page: Page) => {
  const parts = await page.locator('.line span').allTextContents();
  return { whole: parts[0] ?? '', typed: parts[1] ?? '' };
};
When('会話が始まる', SLOW, async function (this: ScreenWorld) {
  await openTalk(this);
});
Then('会話の全文が最初から見える', async function (this: ScreenWorld) {
  const { whole, typed } = await typedOn(this.page);
  assert.ok(whole.length > 0);
  assert.equal(typed, whole);
});
Given(
  '2 つの端末で、同じ会話が 1 文字ずつ出ている',
  SLOW,
  async function (this: ScreenWorld) {
    this.pauseClock = true;
    await openTalk(this);
    await openTalk(this);
    assert.equal(this.pages.length, 2);
    for (const page of this.pages) {
      const { whole, typed } = await typedOn(page);
      assert.ok(typed.length > 0 && typed.length < whole.length);
    }
  },
);
When('片方の端末だけで「次へ」を押す', async function (this: ScreenWorld) {
  await this.pages[0]?.getByText('次へ').click();
});
Then('押した端末には、会話の全文が見える', async function (this: ScreenWorld) {
  const { whole, typed } = await typedOn(this.pages[0] ?? this.page);
  assert.equal(typed, whole);
});
Then(
  'もう片方の端末では、会話が途中まで出ている',
  async function (this: ScreenWorld) {
    const { whole, typed } = await typedOn(this.pages[1] ?? this.page);
    assert.ok(typed.length > 0 && typed.length < whole.length);
  },
);

/** ミニゲームが始まるまで数える時間。 */
export const COUNTDOWN = 3000;

// ---- 009 どの操作でも遊べる ----

When(
  /^"[^"]*" が (マウス|キーボード|タッチ) で家族の行事に参加する$/,
  SLOW,
  async function (this: ScreenWorld, how: string) {
    const game = savedAt(
      (state) =>
        state.phase.kind === 'familyEvent' &&
        viewFor(state, ME).task.kind === 'playMinigame',
    );
    const age = MILESTONES[game.state.milestoneIndex] ?? 10;
    const page = await open(
      this,
      game,
      seenAll(game.state, age, []),
      how === 'タッチ',
    );
    const press = async (button: Locator) => {
      if (how === 'マウス') await button.click();
      else if (how === 'タッチ') await button.tap();
      else await button.press('Enter');
      await page.clock.runFor(2000);
    };
    await press(page.getByRole('button', { name: '始める' }));
    await page.clock.runFor(COUNTDOWN);
    const next = page.locator('.contest button:enabled').first();
    assert.ok((await next.count()) > 0);
    for (let i = 0; i < 30 && (await next.count()) > 0; i += 1) {
      await press(next);
    }
  },
);
Then(
  '同じ 1 つの操作で最後まで遊べる',
  SLOW,
  async function (this: ScreenWorld) {
    assert.equal(await this.page.locator('.contest button:enabled').count(), 0);
    await this.page.clock.runFor(8000);
    await this.page.locator('.ranking').waitFor();
  },
);
