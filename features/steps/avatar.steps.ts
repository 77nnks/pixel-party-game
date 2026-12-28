import assert from 'node:assert/strict';
import { Given, When, Then, type World } from '@cucumber/cucumber';
import { startSoloGame } from '../../src/application/solo-game.ts';
import {
  editAvatar,
  hairAt,
  initialAvatar,
  isAvatar,
  parts,
  type Avatar,
  type Part,
  type TakenColors,
} from '../../src/domain/avatar/index.ts';
import { MILESTONES } from '../../src/domain/shared/types.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import { choices, loadAvatar, saveAvatar } from '../../src/ui/avatar/maker.ts';
import { pixels } from '../../src/ui/avatar/render.ts';

interface Maker extends World {
  editor: ReturnType<typeof editAvatar>;
  before: Avatar;
  taken: TakenColors;
  saved: Map<string, string>;
  items: Avatar[];
}
When(
  '{string} が {word} を選ぶ',
  function (this: Maker, name: string, call: Avatar['call']) {
    this.editor = editAvatar({ ...initialAvatar, name }, {});
    this.editor.select('call', call);
    assert.equal(this.editor.current.call, call);
  },
);
Then('すべての部品を選べる', function (this: Maker) {
  const call = this.editor.current.call;
  for (const key of Object.keys(parts) as Part[]) {
    if (key === 'call') continue;
    for (const value of parts[key]) {
      this.editor.select(key, value);
      assert.equal(this.editor.current[key], value);
      assert.equal(this.editor.current.call, call);
    }
  }
});
When('{string} が髪型を「ボブ」にする', function (this: Maker, name: string) {
  this.editor = editAvatar({ ...initialAvatar, name, hair: '短い' }, {});
  this.editor.select('hair', 'ボブ');
});
Then('立ち絵がすぐ「ボブ」になる', function (this: Maker) {
  assert.deepEqual(
    pixels(this.editor.current, 18, '立つ'),
    pixels(initialAvatar, 18, '立つ'),
  );
});
Then(
  '8 つの節目のどの年齢に切り替えても「ボブ」である',
  function (this: Maker) {
    assert.equal(MILESTONES.length, 8);
    for (const age of MILESTONES)
      assert.deepEqual(
        pixels(this.editor.current, age, '立つ'),
        pixels(initialAvatar, age, '立つ'),
      );
  },
);
Given('{string} が藍色を使っている', function (this: Maker, name: string) {
  this.taken = { 藍: name };
});
When('{string} が自分の色を選ぶ', function (this: Maker, name: string) {
  this.editor = editAvatar({ ...initialAvatar, name }, this.taken);
  this.editor.select('own', '藍');
});
Then(
  '藍色は選べず、{string} が使っていることが見える',
  function (this: Maker, name: string) {
    assert.notEqual(this.editor.current.own, '藍');
    const blue = choices(this.editor.current, 'own', this.taken).find(
      (c) => c.value === '藍',
    );
    assert.equal(blue?.disabled, true);
    assert.equal(blue?.label, name + 'の色');
  },
);
Given('{string} は名前を入れている', function (this: Maker, name: string) {
  this.editor = editAvatar(initialAvatar, {});
  this.editor.rename(name);
});
When('{string} が「おまかせ」を押す', function (this: Maker, name: string) {
  assert.equal(this.editor.current.name, name);
  this.before = this.editor.current;
  this.editor.randomize(() => 0.99);
});
Then('自分の色とすべての部品が決まる', function (this: Maker) {
  assert.ok(isAvatar(this.editor.current));
  for (const k of Object.keys(parts) as Part[])
    if (k !== 'call') assert.equal(this.editor.current[k], parts[k].at(-1));
});
Then('名前は変わらない', function (this: Maker) {
  assert.equal(this.editor.current.name, this.before.name);
  assert.equal(this.editor.current.call, this.before.call);
});
Given('{string} は前に分身を作った', function (this: Maker, name: string) {
  this.saved = new Map();
  this.before = { ...initialAvatar, name, hair: '三つ編み', own: '桜' };
  saveAvatar({ setItem: (k, v) => this.saved.set(k, v) }, this.before);
});
When(
  '{string} が同じ端末で新しい部屋に入る',
  function (this: Maker, name: string) {
    assert.equal(this.before.name, name);
    this.editor = editAvatar(
      loadAvatar({ getItem: (k) => this.saved.get(k) ?? null }),
      {},
    );
  },
);
Then('前の分身が最初から選ばれている', function (this: Maker) {
  assert.deepEqual(this.editor.current, this.before);
});
Given('{string} の髪は茶色のボブである', function (this: Maker, name: string) {
  this.editor = editAvatar(
    { ...initialAvatar, name, hair: 'ボブ', hairColor: '茶', skin: '小麦' },
    {},
  );
});
When('{string} が小物の一覧を開く', function (this: Maker, name: string) {
  assert.equal(this.editor.current.name, name);
  this.items = choices(this.editor.current, 'item', {}).map((c) => c.avatar);
});
Then('どの小物も、茶色のボブに付けた姿で並ぶ', function (this: Maker) {
  assert.deepEqual(
    this.items,
    parts.item.map((item) => ({ ...this.editor.current, item })),
  );
});
Given('{string} の髪型は「ボブ」である', function (this: Maker, name: string) {
  this.editor = editAvatar({ ...initialAvatar, name, hair: 'ボブ' }, {});
});
When('{string} が「元に戻す」を押す', function (this: Maker, name: string) {
  assert.equal(this.editor.current.name, name);
  this.editor.undo();
});
Then('すべての部品が、おまかせを押す前に戻る', function (this: Maker) {
  assert.deepEqual(this.editor.current, this.before);
});

const soloLife = (look: Partial<Avatar>) => {
  const game = startSoloGame({
    avatar: { ...initialAvatar, name: 'あき', ...look },
    random: seededRandom(1),
  });
  game.stop();
  return game.view().me;
};
Given(
  '{string} と {string} の見た目だけが違う',
  function (this: Maker, first: string, second: string) {
    this.items = [
      { ...initialAvatar, name: first },
      { ...initialAvatar, name: second, hair: '短い', skin: '深い' },
    ];
  },
);
When('それぞれが、ひとりの対戦を始める', function (this: Maker) {
  assert.equal(this.items.length, 2);
});
Then('2 人の得意と暮らしの柱は同じである', function (this: Maker) {
  const [first, second] = this.items.map(({ hair, skin }) =>
    soloLife({ hair, skin }),
  );
  assert.deepEqual(first?.skills, second?.skills);
  assert.deepEqual(first?.pillars, second?.pillars);
});

Given(
  '{string} は一つ結びで、リボンを付けている',
  function (this: Maker, name: string) {
    this.before = { ...initialAvatar, name, hair: '一つ結び', item: 'リボン' };
  },
);
When('{string} が 65 歳になる', function (this: Maker, name: string) {
  assert.equal(this.before.name, name);
  assert.equal(hairAt(this.before, 65), '白');
});
Then('髪は白くなり、一つ結びとリボンは残っている', function (this: Maker) {
  const old = pixels(this.before, 65, '立つ');
  assert.notDeepEqual(old, pixels(this.before, 45, '立つ'));
  for (const without of [{ hair: 'ボブ' }, { item: 'なし' }] as const) {
    assert.notDeepEqual(
      old,
      pixels({ ...this.before, ...without }, 65, '立つ'),
    );
  }
});
