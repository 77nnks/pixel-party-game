import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { pacingOf } from '../../src/application/pacing.ts';
import {
  type Beat,
  finishBeat,
  nextBeat,
  nothingSeen,
  type Progress,
} from '../../src/application/playback.ts';
import {
  announceStandings,
  type Announcement,
  type StandingRow,
  standingsNow,
} from '../../src/application/standings.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { keepStanding } from '../../src/domain/match/standing.ts';
import { type MatchView, viewFor } from '../../src/domain/match/view.ts';
import type { Milestone } from '../../src/domain/shared/types.ts';
import {
  lastOf,
  personalityOf,
  playMatch,
  thinker,
} from '../../tests/computer-match.ts';
import {
  begin,
  chooseGoalsOnly,
  contextOf,
  withPillars,
} from '../../tests/match-fixture.ts';
import {
  at,
  open,
  savedAt,
  type ScreenWorld,
  seenAll,
  skipText,
  SLOW,
} from './screens.steps.ts';

interface StandingsWorld extends World {
  state: MatchState;
  view: MatchView;
  progress: Progress;
  rows: readonly StandingRow[];
  news: Announcement | null;
  beats: readonly Beat[];
}

const context = contextOf();
const started = () => chooseGoalsOnly(begin(3, context), context);
const rowOf = (rows: readonly StandingRow[] | undefined, name: string) =>
  rows?.find(({ id }) => id === name) ?? assert.fail(name);

/** 次の節目に入る前まで、見せ場を順に見る。 */
const beatsOf = (state: MatchState, viewer: string): Beat[] => {
  const view = viewFor(state, viewer);
  const beats: Beat[] = [];
  let progress = nothingSeen;
  for (;;) {
    const beat = nextBeat(view, progress, lifeCatalog);
    beats.push(beat);
    if (beat.kind === 'now') return beats;
    progress = finishBeat(progress, beat);
  }
};
const played = () =>
  playMatch(
    [
      thinker(personalityOf('easygoing'), 'あき'),
      thinker(personalityOf('easygoing'), 'はる'),
      thinker(personalityOf('easygoing'), 'なつ'),
    ],
    1,
  );

Given(
  '{string} は仕事の柱が {int} 、{string} と {string} は仕事の柱が {int} で、ほかは始めのままである',
  function (
    this: StandingsWorld,
    first: string,
    high: number,
    second: string,
    third: string,
    low: number,
  ) {
    let state = withPillars(started(), first, { work: high });
    for (const name of [second, third]) {
      state = withPillars(state, name, { work: low });
    }
    this.state = keepStanding(state, 5);
  },
);
Given(
  '{string} は目標の条件を満たし、柱の合計は {int} 点である',
  function (this: StandingsWorld, name: string, points: number) {
    // 目標「自分の店を持つ」は、仕事が6段階、手先が2段階。
    const state = withPillars(started(), name, { work: 6 });
    this.state = keepStanding(
      {
        ...state,
        siblings: state.siblings.map((sibling) =>
          sibling.id === name
            ? {
                ...sibling,
                goalId: '自分の店を持つ',
                skills: { ...sibling.skills, craft: 2 },
              }
            : sibling,
        ),
      },
      5,
    );
    assert.equal(this.state.standings?.at(-1)?.points[name], points);
  },
);
Given('3 人の対戦が始まったところである', function (this: StandingsWorld) {
  this.state = started();
});
When(
  '{string} が途中の順位を見る',
  function (this: StandingsWorld, viewer: string) {
    this.view = viewFor(this.state, viewer);
    this.rows = standingsNow(this.view, nothingSeen);
  },
);
Then(
  '{string} は {int} 点で {int} 位である',
  function (this: StandingsWorld, id: string, points: number, rank: number) {
    assert.deepEqual(rowOf(this.rows, id), { id, points, rank });
  },
);
Then(
  '{string} には、ほかの人の柱の段階と目標が見えない',
  function (this: StandingsWorld, viewer: string) {
    assert.equal(this.view.me.id, viewer);
    for (const other of this.view.others) {
      assert.ok(!('pillars' in other) && !('goalId' in other));
    }
    for (const standing of this.view.standings) {
      assert.deepEqual(Object.keys(standing).sort(), [
        'age',
        'points',
        'records',
      ]);
    }
  },
);
Then(
  '全員が {int} 点で、「同点」と見える',
  function (this: StandingsWorld, points: number) {
    assert.equal(this.rows.length, 3);
    // 順位がないとき、画面は「同点」と書く。
    for (const row of this.rows) {
      assert.deepEqual([row.points, row.rank], [points, null]);
    }
  },
);

Given(
  '{string} の結果で、仕事の柱が {int} 上がった',
  function (this: StandingsWorld, name: string, change: number) {
    const state = withPillars(started(), name, { work: 2 + change });
    this.state = keepStanding(
      {
        ...state,
        records: [
          {
            type: 'chose',
            sibling: name,
            milestone: 5,
            sceneId: '家族5',
            choiceId: 'はい',
            path: 'はい',
            tone: 'good',
            text: 'うまくいった',
            support: 'none',
          },
        ],
      },
      5,
    );
  },
);
When(
  '{string} が、まだ結果を見ていない',
  function (this: StandingsWorld, viewer: string) {
    this.rows = standingsNow(viewFor(this.state, viewer), nothingSeen);
  },
);
When(
  '{string} が、結果を見終わる',
  function (this: StandingsWorld, viewer: string) {
    const seen = finishBeat(nothingSeen, { kind: 'result', records: [0] });
    this.rows = standingsNow(viewFor(this.state, viewer), seen);
  },
);
Then(
  '{string} は {int} 点のままである',
  function (this: StandingsWorld, name: string, points: number) {
    assert.equal(rowOf(this.rows, name).points, points);
  },
);

Given(
  /^(\d+) 歳の終わりは "([^"]*)" が (\d+) 点、"([^"]*)" が (\d+) 点だった$/,
  function (
    this: StandingsWorld,
    age: string,
    a: string,
    pointsA: string,
    b: string,
    pointsB: string,
  ) {
    const state = this.state ?? begin(2, context);
    this.state = {
      ...state,
      standings: [
        ...(state.standings ?? []),
        {
          age: Number(age) as Milestone,
          records: 0,
          points: { [a]: Number(pointsA), [b]: Number(pointsB) },
        },
      ],
    };
  },
);
When(
  '{int} 歳の節目の順位が発表される',
  function (this: StandingsWorld, age: Milestone) {
    const view = viewFor(this.state, 'あき');
    this.news = announceStandings(view, age, (id) => id);
  },
);
Then(
  /^(\d+) 番(?:上|目)は "([^"]*)" で、(\d+) 点動き、順位が(上|下)がったとわかる$/,
  function (
    this: StandingsWorld,
    place: string,
    name: string,
    gain: string,
    direction: string,
  ) {
    const row = this.news?.rows[Number(place) - 1];
    assert.equal(row?.id, name);
    assert.equal(row.gain, Number(gain));
    assert.equal(row.climbed, direction === '上' ? 1 : -1);
  },
);
Then('{string} と伝える', function (this: StandingsWorld, headline: string) {
  assert.equal(this.news?.headline, headline);
});

Given(
  '{int} 歳の節目の結果を、全員分見終わった',
  function (this: StandingsWorld, age: number) {
    const state =
      played().find((each) => viewFor(each, 'あき').age > age) ??
      assert.fail('進んでいない');
    this.beats = beatsOf(state, 'あき');
  },
);
Then(
  '{int} 歳の順位の発表を見てから、次の節目へ進む',
  function (this: StandingsWorld, age: number) {
    const found = this.beats.findIndex(({ kind }) => kind === 'standing');
    assert.deepEqual(this.beats.slice(found, found + 2), [
      { kind: 'standing', age },
      { kind: 'years', from: age, to: 10 },
    ]);
    assert.notEqual(this.beats[found - 1]?.kind, 'talk');
  },
);
Given('対戦が、最後まで終わった', function (this: StandingsWorld) {
  this.beats = beatsOf(lastOf(played()), 'あき');
});
Then(
  '{int} 歳の順位の発表はない',
  function (this: StandingsWorld, last: number) {
    const ages = this.beats.flatMap((beat) =>
      beat.kind === 'standing' ? [beat.age] : [],
    );
    assert.deepEqual(ages, [5, 10, 15, 18, 22, 30, 45]);
    assert.ok(!ages.some((age) => age === last));
  },
);

const ANNOUNCED: Beat = { kind: 'standing', age: 5 };
Given('5 歳の順位の発表が始まる', function (this: StandingsWorld) {
  this.view = viewFor(started(), 'あき');
});
Then('ひとりで遊ぶときは、押すまで進まない', function (this: StandingsWorld) {
  assert.deepEqual(pacingOf(ANNOUNCED, this.view, null), {
    lead: 'me',
    after: null,
  });
});
Then(
  '友達と遊ぶときは、全員が押すか {int} 秒たつと進む',
  function (this: StandingsWorld, seconds: number) {
    assert.deepEqual(pacingOf(ANNOUNCED, this.view, this.view.order), {
      lead: 'everyone',
      after: seconds * 1000,
    });
  },
);

Then('右の欄の全員に、順位と点が見える', async function (this: ScreenWorld) {
  const scores = await this.page.locator('.sibling .score').allTextContents();
  assert.equal(scores.length, 3);
  for (const score of scores) assert.match(score, /^(\d位|同点)\d+点$/);
});
Given(
  '15 歳の順位の発表が画面に出ている',
  SLOW,
  async function (this: ScreenWorld) {
    const game = savedAt(at(18));
    await open(this, game, seenAll(game.state, 15, []));
    await this.page.locator('.standings').waitFor();
  },
);
Then('全員の順位と点が、上から順に並ぶ', async function (this: ScreenWorld) {
  const rows = await this.page.locator('.standings li').allTextContents();
  assert.equal(rows.length, 3);
  const points = rows.map((row) => Number(/(\d+)点/.exec(row)?.[1]));
  assert.deepEqual(
    points,
    points.toSorted((a, b) => b - a),
  );
});
Then(
  '目標の点がまだ入っていないことが見える',
  async function (this: ScreenWorld) {
    await skipText(this);
    await this.page.getByText('秘密の目標の点は、まだ入っていません').waitFor();
  },
);
When('「次へ」を押す', async function (this: ScreenWorld) {
  await this.page.getByRole('button', { name: '次へ', exact: true }).click();
});
Then('年月がたつ場面になる', async function (this: ScreenWorld) {
  await this.page.locator('.year').waitFor();
});
