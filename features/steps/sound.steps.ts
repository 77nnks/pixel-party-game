import assert from 'node:assert/strict';
import { After, Before, Given, Then, When, World } from '@cucumber/cucumber';
import { FIRST_SOUND } from '../../src/application/sound-settings.ts';
import { scripts } from '../../src/domain/life-catalog/scripts.ts';
import type { Place } from '../../src/domain/life-catalog/script.ts';
import { initialAvatar } from '../../src/domain/avatar/index.ts';
import { settingAt } from '../../src/ui/game/casting.ts';
import type { Setting } from '../../src/ui/game/stage.ts';
import { createSound, type Sound } from '../../src/ui/sound/sound.ts';

interface SoundWorld extends World {
  sound: Sound;
  opened: Sound[];
  device: Map<string, string>;
  /** 鳴らした音の数。 */
  tones: number;
  setting: Setting;
}

/** 鳴らした音の数だけを数える、にせの再生装置。 */
const fakeContext = (world: SoundWorld): AudioContext => {
  const param = {
    value: 0,
    setValueAtTime: () => param,
    linearRampToValueAtTime: () => param,
    exponentialRampToValueAtTime: () => param,
    setTargetAtTime: () => param,
  };
  const node = { gain: param, connect: (to: unknown) => to };
  return {
    currentTime: 0,
    state: 'running',
    destination: node,
    createGain: () => node,
    createOscillator: () => ({
      ...node,
      type: 'square',
      frequency: param,
      start: () => {
        world.tones += 1;
      },
      stop: () => undefined,
    }),
  } as unknown as AudioContext;
};

/** ゲームを開いて、画面を1回押す。 */
const open = (world: SoundWorld, context = () => fakeContext(world)) => {
  world.sound = createSound(context, {
    get: (key) => world.device.get(key) ?? null,
    set: (key, value) => world.device.set(key, value),
  });
  world.opened.push(world.sound);
  world.sound.unlock();
};
const countTones = (world: SoundWorld, work: () => void): number => {
  const before = world.tones;
  work();
  return world.tones - before;
};
const musicTones = (world: SoundWorld) =>
  countTones(world, () => {
    world.sound.music(null);
    world.sound.music('home');
  });

Before(function (this: SoundWorld) {
  this.device = new Map();
  this.opened = [];
  this.tones = 0;
});
After(function (this: SoundWorld) {
  for (const sound of this.opened) sound.close();
});

When(/^"[^"]*" が曲を消す$/, function (this: SoundWorld) {
  open(this);
  assert.ok(musicTones(this) > 0);
  this.sound.change({ music: 0 });
});
Then('曲は鳴らず、効果音は鳴る', function (this: SoundWorld) {
  assert.equal(musicTones(this), 0);
  assert.ok(countTones(this, () => this.sound.play('joy')) > 0);
});
When(
  /^"[^"]*" が次の日に、同じ端末でゲームを開く$/,
  function (this: SoundWorld) {
    open(this);
  },
);
Then('曲は消えたままである', function (this: SoundWorld) {
  assert.equal(this.sound.settings().music, 0);
  assert.equal(musicTones(this), 0);
});

When('初めてゲームを開く', function (this: SoundWorld) {
  open(this);
});
Then('曲の音量は、効果音の音量より小さい', function (this: SoundWorld) {
  const { music, effects } = this.sound.settings();
  assert.deepEqual({ music, effects }, FIRST_SOUND);
  assert.ok(music < effects);
});

Given('端末で音を鳴らせない', function (this: SoundWorld) {
  open(this, () => {
    throw new Error('音を鳴らせない');
  });
});
When('効果音と曲を鳴らそうとする', function (this: SoundWorld) {
  this.sound.play('joy');
  this.sound.music('town');
  this.sound.change({ effects: 3 });
});
Then('何も鳴らず、ゲームは止まらない', function (this: SoundWorld) {
  assert.equal(this.tones, 0);
});

// ---- 015 場面に合う姿 ----

const PLACES: Readonly<Record<string, Place>> = {
  居間で話す場面: 'living-room',
  商店街の場面: 'shopping-street',
};
When(
  /^(居間で話す場面|商店街の場面) が届く$/,
  function (this: SoundWorld, where: string) {
    const [id, script] =
      Object.entries(scripts).find(
        ([, { place }]) => place === PLACES[where],
      ) ?? assert.fail(where);
    this.setting = settingAt(id, script, 0, {
      siblings: [{ id: 'あき', avatar: initialAvatar }],
      age: 30,
      owner: 'あき',
    });
  },
);
Then(
  /^人物は (座る|立つ)姿 で見える$/,
  function (this: SoundWorld, pose: string) {
    const me = this.setting.actors.find(({ key }) => key === 'あき');
    assert.equal(me?.pose, pose);
  },
);
