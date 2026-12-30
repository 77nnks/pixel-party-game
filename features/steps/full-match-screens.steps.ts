import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { Before, Then, When } from '@cucumber/cucumber';
import type { Page, WebSocketRoute } from 'playwright-core';
import {
  PONG,
  type RoomView,
  type ServerMessage,
  type ClientMessage,
} from '../../src/application/room-protocol.ts';
import { decide } from '../../src/domain/computer/computer.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import { LIFE_PILLARS } from '../../src/domain/life-catalog/types.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import { MILESTONES } from '../../src/domain/shared/types.ts';
import { personalityOf } from '../../tests/computer-match.ts';
import type { ScreenWorld } from './screens.steps.ts';

interface Device {
  page: Page;
  room?: RoomView;
  error?: string;
  server?: WebSocketRoute;
  ages: Set<number>;
  sent?: string;
}
interface MatchWorld extends ScreenWorld {
  devices: Device[];
  code: string;
  players: string[];
}

// Workerからの通知は書き換えず、同じ接続で各端末の選択だけを自動化する。
Before({ tags: '@完走' }, function (this: MatchWorld) {
  this.devices = [];
  this.stored = { display: '{"text":"instant"}' };
  this.preparePage = async (page) => {
    const device: Device = { page, ages: new Set() };
    this.devices.push(device);
    await page.routeWebSocket('**/api/rooms/*', (socket) => {
      const server = socket.connectToServer();
      device.server = server;
      server.onMessage((data) => {
        socket.send(data);
        if (data === PONG) return;
        const message = JSON.parse(String(data)) as ServerMessage;
        if (message.type === 'sorry') device.error = message.text;
        if (message.type !== 'room') return;
        device.room = message.room;
        const play = message.room.play;
        if (play?.number === 1) device.ages.add(play.view.age);
      });
    });
  };
});

When(
  '全員が各端末から短めの人生を65歳まで遊ぶ',
  { timeout: 180000 },
  async function (this: MatchWorld) {
    const random = seededRandom(10);
    const personality = personalityOf('easygoing');
    const host = this.devices[0]?.room;
    assert.ok(host);
    this.code = host.code;
    this.players = host.members.map((member) => member.id);
    assert.equal(this.players.length, this.devices.length);
    assert.equal(host.lifeLength, 'short');
    // 同じ選択の通知が重なっても1回だけ送る。30秒進まなければ手番を報告する。
    let deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      if (this.devices.every((d) => d.room?.play?.results)) break;
      for (const device of this.devices) {
        assert.ifError(device.error);
        const play = device.room?.play;
        if (!play || !play.mark || device.sent === play.mark) continue;
        const action = decide(play.view, lifeCatalog, personality, random);
        assert.ok(action, play.view.task.kind);
        const message: ClientMessage = { type: 'act', mark: play.mark, action };
        assert.ok(device.server);
        device.sent = play.mark;
        device.server.send(JSON.stringify(message));
        deadline = Date.now() + 30_000;
      }
      await wait(50);
    }
    for (const device of this.devices) {
      assert.ifError(device.error);
      assert.ok(device.room?.play?.results, device.room?.play?.view.task.kind);
      assert.deepEqual([...device.ages], MILESTONES);
    }
  },
);

const showResults = async (page: Page) => {
  await page.reload();
  await page.locator('.sibling, .ceremony').first().waitFor();
  for (let i = 0; i < 50 && !(await page.locator('.ceremony').count()); i++) {
    await page.clock.fastForward(15000);
    await page
      .getByRole('button', { name: /^(次へ|結果を見る)$/ })
      .first()
      .evaluateAll((buttons) => {
        const button = buttons[0];
        if (button instanceof HTMLButtonElement) button.click();
      });
  }
  await page.getByRole('button', { name: 'まとめて見る' }).click();
  await page.getByRole('button', { name: 'それぞれの人生を見る' }).click();
  await page.locator('.finale').waitFor();
};

Then(
  '全端末で全員の順位と幸せ点が一致する',
  { timeout: 120000 },
  async function (this: MatchWorld) {
    const results = this.devices[0]?.room?.play?.results;
    assert.ok(results);
    assert.deepEqual(
      results.map((life) => life.id).sort(),
      [...this.players].sort(),
    );
    for (const life of results) {
      assert.equal(
        life.total,
        Object.values(life.pillars).reduce(
          (sum, points) => sum + points,
          life.dream,
        ),
      );
      assert.equal(
        life.rank,
        1 + results.filter((other) => other.total > life.total).length,
      );
    }
    for (const device of this.devices)
      assert.deepEqual(device.room?.play?.results, results);
    await Promise.all(this.pages.map(showResults));
    for (const page of this.pages) {
      const lives = page.locator('.lives article');
      assert.equal(await lives.count(), results.length);
      for (const life of results) {
        const article = lives.filter({
          has: page.getByText(life.rank + '位 ' + life.name, { exact: true }),
        });
        assert.deepEqual(
          await article.locator('dl dd').allTextContents(),
          LIFE_PILLARS.map((key) => String(life.pillars[key])),
        );
        await article.getByText('（' + life.dream + '点）').waitFor();
        assert.equal(
          await article.locator('.total').innerText(),
          '幸せ点 ' + life.total,
        );
      }
    }
  },
);

When('全員が結果発表の後でもう一度遊ぶ', async function (this: MatchWorld) {
  for (const page of this.pages)
    await page.getByRole('button', { name: 'もう一度、同じ部屋で' }).click();
});
Then(
  '同じ部屋の全員が新しい人生の進路を選べる',
  async function (this: MatchWorld) {
    for (const { page } of this.devices)
      await page.locator('.choices .choice').first().waitFor();
    for (const { room, page } of this.devices) {
      assert.equal(room?.code, this.code);
      assert.equal(room?.play?.number, 2);
      assert.equal(room?.play?.view.task.kind, 'choosePath');
      assert.equal(room?.play?.results, null);
      assert.equal(room?.play?.view.records.length, 0);
      assert.deepEqual(
        room?.members.map((member) => member.id),
        this.players,
      );
      assert.equal(await page.locator('.choices .choice').count(), 5);
    }
  },
);
