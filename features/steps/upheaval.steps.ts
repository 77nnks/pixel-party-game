import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { upheavalOf } from '../../src/application/upheaval.ts';
import { entrust } from '../../src/domain/computer/autopilot.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import type { LifeLength } from '../../src/domain/life-catalog/types.ts';
import { act } from '../../src/domain/match/action.ts';
import type { MatchState, Side } from '../../src/domain/match/match-state.ts';
import { startMatch } from '../../src/domain/match/match.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import { seededRandom } from '../../src/domain/shared/seeded-random.ts';
import { MILESTONES } from '../../src/domain/shared/types.ts';
import {
  advanceTo,
  begin,
  catalogOf,
  chooseAll,
  contextOf,
  find,
  fullScenes,
} from '../../tests/match-fixture.ts';
import {
  open,
  savedAt,
  type ScreenWorld,
  seenAll,
  skipText,
  SLOW,
} from './screens.steps.ts';

interface UpheavalWorld extends World {
  /** 大事件の前と、今。 */
  before: MatchState;
  state: MatchState;
}

const ID = 'typhoon';
const { pillar } = upheavalOf(ID);
const context = contextOf({
  ...catalogOf(fullScenes),
  upheavals: lifeCatalog.upheavals,
});
const planned = (count = 3): MatchState => ({
  ...begin(count, contextOf(catalogOf(fullScenes))),
  upheavals: [{ age: 10, id: ID }],
});
const struck = (world: UpheavalWorld, count: number) => {
  world.before = chooseAll(advanceTo(planned(count), 10, context), {}, context);
  // 「短め」の10歳は、場面が2回ある。
  while (world.before.phase.kind !== 'upheaval') {
    world.before = chooseAll(world.before, {}, context);
  }
  world.state = world.before;
};
const take = (world: UpheavalWorld, sideOf: (id: string) => Side) => {
  for (const { id } of world.before.siblings) {
    world.state = act(
      world.state,
      id,
      { kind: 'side', side: sideOf(id) },
      context,
    );
  }
};
const resultOf = ({ state }: UpheavalWorld) => {
  const record = state.records.at(-1);
  assert.ok(record?.type === 'upheaval');
  return record;
};
const moved = (world: UpheavalWorld, id: string, key = pillar as string) => {
  const of = (state: MatchState) =>
    find(state, id).pillars[key as typeof pillar];
  return of(world.state) - of(world.before);
};

Given(
  '10 歳に大事件が起きる対戦で、まだ起きていない',
  function (this: UpheavalWorld) {
    this.state = advanceTo(planned(), 10, context);
  },
);
Then(
  'だれの端末にも、大事件のことは届いていない',
  function (this: UpheavalWorld) {
    for (const { id } of this.state.siblings) {
      const view = viewFor(this.state, id);
      assert.equal(view.upheavalId, null);
      assert.ok(!JSON.stringify(view).includes(ID));
    }
  },
);
When('10 歳の場面が、すべて終わる', function (this: UpheavalWorld) {
  struck(this, 3);
});
Then('全員が、大事件でどうするかを聞かれる', function (this: UpheavalWorld) {
  for (const { id } of this.state.siblings) {
    assert.deepEqual(viewFor(this.state, id).task, {
      kind: 'upheaval',
      upheavalId: ID,
      needed: 2,
    });
  }
});

When('「{word}」の対戦を始める', function (this: UpheavalWorld, name: string) {
  const lengths: Record<string, LifeLength> = {
    短め: 'short',
    ふつう: 'normal',
    じっくり: 'long',
  };
  this.state = startMatch(
    {
      lifeLength: lengths[name] ?? assert.fail(name),
      siblings: ['あき', 'はる'].map((id) => ({ id, name: id })),
    },
    { catalog: lifeCatalog, random: seededRandom(1) },
  );
});
Then(
  '大事件は、{int} 歳から {int} 歳の、違う節目に {int} 回起きる',
  function (this: UpheavalWorld, from: number, to: number, count: number) {
    const ages = (this.state.upheavals ?? []).map(({ age }) => age);
    assert.equal(ages.length, count);
    assert.equal(new Set(ages).size, count);
    for (const age of ages) {
      assert.ok(MILESTONES.includes(age) && age >= from && age <= to);
    }
  },
);

Given(
  '{int} 人の対戦で、大事件が起きた',
  function (this: UpheavalWorld, count: number) {
    struck(this, count);
  },
);
When('{string} が「抜け駆けする」を選ぶ', function (this: UpheavalWorld, id) {
  this.state = act(
    this.state,
    id as string,
    { kind: 'side', side: 'slip' },
    context,
  );
});
Then(
  '{string} には、{string} が決めたことだけがわかる',
  function (this: UpheavalWorld, viewer: string, id: string) {
    const view = viewFor(this.state, viewer);
    assert.equal(view.others.find((each) => each.id === id)?.decided, true);
    assert.ok(!JSON.stringify(view).includes('slip'));
  },
);
When(
  '{string} だけが抜け駆けし、ほかの人は力を合わせる',
  function (this: UpheavalWorld, name: string) {
    take(this, (id) => (id === name ? 'slip' : 'join'));
  },
);
When(
  '{string} だけが力を合わせ、ほかの人は抜け駆けする',
  function (this: UpheavalWorld, name: string) {
    take(this, (id) => (id === name ? 'join' : 'slip'));
  },
);
When(
  '{int} 人が力を合わせ、残りは抜け駆けする',
  function (this: UpheavalWorld, count: number) {
    const joined = this.before.siblings.slice(0, count).map(({ id }) => id);
    take(this, (id) => (joined.includes(id) ? 'join' : 'slip'));
  },
);
Then(
  /^大事件は、(うまくいく|うまくいかない)$/,
  function (this: UpheavalWorld, result: string) {
    assert.equal(resultOf(this).succeeded, result === 'うまくいく');
  },
);
Then(
  '{string} は、力を合わせた人より、大事件の柱が多く上がる',
  function (this: UpheavalWorld, name: string) {
    for (const { id } of this.state.siblings) {
      assert.ok(moved(this, id) > 0);
      if (id !== name) assert.ok(moved(this, name) > moved(this, id));
    }
  },
);
Then(
  '{string} のきょうだい仲は下がり、力を合わせた人のきょうだい仲は上がる',
  function (this: UpheavalWorld, name: string) {
    for (const { id } of this.state.siblings) {
      const change = moved(this, id, 'siblings');
      assert.ok(id === name ? change < 0 : change > 0);
    }
  },
);
Then('全員の、大事件の柱が下がる', function (this: UpheavalWorld) {
  for (const { id } of this.state.siblings) assert.ok(moved(this, id) < 0);
});
Then(
  '{string} のきょうだい仲は下がらず、抜け駆けした人のきょうだい仲は下がる',
  function (this: UpheavalWorld, name: string) {
    for (const { id } of this.state.siblings) {
      const change = moved(this, id, 'siblings');
      assert.ok(id === name ? change === 0 : change < 0);
    }
  },
);
Then(
  'だれが抜け駆けしたかと、うまくいったかが、全員に見える',
  function (this: UpheavalWorld) {
    const { sides, succeeded } = resultOf(this);
    for (const { id } of this.state.siblings) {
      const seen = viewFor(this.state, id).records.at(-1);
      assert.ok(seen?.type === 'upheaval');
      assert.deepEqual(seen.sides, sides);
      assert.equal(seen.succeeded, succeeded);
    }
  },
);
Then(
  '柱が実際に動いた量は、本人の分だけが見える',
  function (this: UpheavalWorld) {
    for (const { id } of this.state.siblings) {
      const seen = viewFor(this.state, id).records.at(-1);
      assert.ok(seen?.type === 'upheaval');
      assert.deepEqual(Object.keys(seen.changes), [id]);
    }
  },
);
When(
  '{string} の分を、おまかせで決める',
  function (this: UpheavalWorld, id: string) {
    const action = entrust(viewFor(this.state, id), lifeCatalog, () => 0);
    this.state = act(this.state, id, action ?? assert.fail(id), context);
  },
);
Then(
  '{string} は「力を合わせる」を選ぶ',
  function (this: UpheavalWorld, id: string) {
    const { phase } = this.state;
    assert.ok(phase.kind === 'upheaval');
    assert.deepEqual(phase.sides, { [id]: 'join' });
  },
);

Given(
  'ひとりの対戦で、大事件が起きたところを開く',
  SLOW,
  async function (this: ScreenWorld) {
    const game = savedAt(
      ({ phase }) =>
        phase.kind === 'upheaval' && Object.keys(phase.sides).length === 0,
    );
    const { age } = viewFor(game.state, 'me');
    await open(this, game, seenAll(game.state, age, []));
    await this.page.locator('.cut-in', { hasText: '大事件！' }).waitFor();
    await skipText(this);
    await this.page.locator('.sides .choice').first().waitFor();
  },
);
Then('何が起きたかと、必要な人数が見える', async function (this: ScreenWorld) {
  await this.page.getByText('2人以上が力を合わせれば').first().waitFor();
  const line = await this.page.locator('.talk .line').textContent();
  assert.ok((line ?? '').length > 10);
});
Then(
  '{int} つの選び方の、うまくいったときと、いかなかったときの損得が見える',
  async function (this: ScreenWorld, count: number) {
    const cards = await this.page.locator('.sides .choice').allTextContents();
    assert.equal(cards.length, count);
    for (const text of cards) {
      assert.match(text, /うまくいくと.*▲.*足りないと.*▼/s);
    }
    const { height } = this.page.viewportSize() ?? assert.fail();
    for (const card of await this.page.locator('.sides .choice').all()) {
      const box = (await card.boundingBox()) ?? assert.fail();
      assert.ok(box.y + box.height <= height);
    }
  },
);
When('「力を合わせる」を選ぶ', async function (this: ScreenWorld) {
  const join = this.page.locator('.choice', { hasText: '力を合わせる' });
  await join.click();
  await join.click();
  await this.page.clock.runFor(8000);
});
Then(
  '全員の答えと、うまくいったかが見える',
  async function (this: ScreenWorld) {
    await skipText(this);
    const rows = this.page.locator('.revealed.sides li');
    await rows.first().waitFor();
    assert.equal(await rows.count(), 3);
    await this.page
      .getByText(/うまくいった！|人手が足りなかった/)
      .first()
      .waitFor();
  },
);
