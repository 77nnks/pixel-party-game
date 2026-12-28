import assert from 'node:assert/strict';
import { Before, Given, Then, When, World } from '@cucumber/cucumber';
import {
  type DisplaySettings,
  FIRST_DISPLAY,
  isCalm,
  LETTER_TIMES,
  MOTIONS,
  readDisplay,
  TEXT_SPEEDS,
} from '../../src/application/display-settings.ts';
import { initialAvatar } from '../../src/domain/avatar/index.ts';
import { castOf, CUTS } from '../../src/ui/title/opening-cuts.ts';

interface DisplayWorld extends World {
  display: DisplaySettings;
  saved: string | null;
  deviceReduces: boolean;
  casts: ReturnType<typeof castOf>[];
}

const keyOf = <T extends object>(table: T, label: string): keyof T =>
  (Object.entries(table).find(([, name]) => name === label)?.[0] ??
    assert.fail(label)) as keyof T;
const change = (world: DisplayWorld, next: Partial<DisplaySettings>) => {
  world.display = { ...world.display, ...next };
  world.saved = JSON.stringify(world.display);
};

Before(function (this: DisplayWorld) {
  this.display = FIRST_DISPLAY;
  this.saved = null;
});

When(
  '文字の速さを {string} にする',
  function (this: DisplayWorld, speed: string) {
    change(this, { text: keyOf(TEXT_SPEEDS, speed) });
  },
);
Then(
  '1 文字を {int} ミリ秒ごとに出す',
  function (this: DisplayWorld, time: number) {
    assert.equal(LETTER_TIMES[this.display.text], time);
  },
);

Given(
  /^端末の「動きを減らす」は (オン|オフ) である$/,
  function (this: DisplayWorld, state: string) {
    this.deviceReduces = state === 'オン';
  },
);
When('動きを {string} にする', function (this: DisplayWorld, motion: string) {
  change(this, { motion: keyOf(MOTIONS, motion) });
});
Then(
  /^流れる動きは (使う|使わない)$/,
  function (this: DisplayWorld, result: string) {
    assert.equal(
      isCalm(this.display, this.deviceReduces),
      result === '使わない',
    );
  },
);

Given('端末に残した設定が読めない', function (this: DisplayWorld) {
  this.saved = '{"text":';
});
When('次の日に、同じ端末で設定を開く', function (this: DisplayWorld) {
  this.display = readDisplay(this.saved);
});
Then(
  '文字の速さは {string} である',
  function (this: DisplayWorld, name: string) {
    assert.equal(TEXT_SPEEDS[this.display.text], name);
  },
);

// ---- 020 オープニング ----

const ME = { ...initialAvatar, name: 'のぞみ' };

When('オープニングの場面を順に見る', function (this: DisplayWorld) {
  this.casts = CUTS.map((cut) =>
    castOf(cut, [ME, { ...initialAvatar, name: 'はる' }, initialAvatar]),
  );
});
const agesOf = ({ casts }: DisplayWorld) => casts.map(([one]) => one?.age ?? 0);
Then(
  'きょうだいは {int} 歳から始まり {int} 歳で終わる',
  function (this: DisplayWorld, first: number, last: number) {
    assert.equal(agesOf(this)[0], first);
    assert.equal(agesOf(this).at(-1), last);
    for (const at of [0, -1]) assert.equal(this.casts.at(at)?.length, 3);
  },
);
Then('途中で若返らない', function (this: DisplayWorld) {
  const ages = agesOf(this);
  assert.deepEqual(
    ages,
    [...ages].sort((a, b) => a - b),
  );
});
Then('どの場面にも自分の分身の姿がある', function (this: DisplayWorld) {
  for (const cast of this.casts) {
    assert.ok(cast.some(({ avatar }) => avatar === ME));
  }
});
