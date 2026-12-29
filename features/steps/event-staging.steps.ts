import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import {
  type Beat,
  finishBeat,
  nextBeat,
  nothingSeen,
  type Progress,
  type Year,
  yearsBetween,
} from '../../src/application/playback.ts';
import { lifeCatalog } from '../../src/domain/life-catalog/catalog.ts';
import { laterSeason } from '../../src/domain/life-catalog/script.ts';
import { scripts } from '../../src/domain/life-catalog/scripts.ts';
import {
  decideCheer,
  decideGamble,
  settleShowdown,
} from '../../src/domain/match/match.ts';
import type { MatchState } from '../../src/domain/match/match-state.ts';
import { findScene } from '../../src/domain/match/scenes.ts';
import { viewFor } from '../../src/domain/match/view.ts';
import {
  type Milestone,
  MILESTONES,
  type SiblingId,
} from '../../src/domain/shared/types.ts';
import {
  chooseUnread as choose,
  ageOf,
  begin,
  chooseGoals,
  contextOf,
  finishEvent,
} from '../../tests/match-fixture.ts';

interface StageWorld extends World {
  state: MatchState;
  progress: Progress;
  years: readonly Year[];
  /** 見る人ごとの、見せ場。 */
  seen: Readonly<Record<SiblingId, readonly Beat[]>>;
  sceneId: string;
}

const context = contextOf(lifeCatalog);
const SAVINGS = 'savings-18';

/** 決められることを1つだけ進める。選ぶ道は、家の力を使わないものにする。 */
const step = (state: MatchState): MatchState => {
  const { phase } = state;
  switch (phase.kind) {
    case 'choosingGoals':
      return chooseGoals(state, context);
    case 'choosing': {
      const [id, sceneId] =
        Object.entries(phase.scenes).find(([key]) => !(key in phase.choices)) ??
        assert.fail('選ぶ人がいない');
      const pick =
        findScene(lifeCatalog, sceneId).choices.find(
          (each) => !each.claim && !each.yields && !each.requires,
        ) ?? assert.fail('選べる道がない');
      return choose(state, id, pick.id, context);
    }
    case 'gambling': {
      if (phase.cheers) {
        const cheerer =
          state.siblings.find(
            ({ id }) =>
              id !== phase.chances[0].sibling && !(id in (phase.cheers ?? {})),
          ) ?? assert.fail('応援する人がいない');
        return decideCheer(state, cheerer.id, false, context);
      }
      return decideGamble(state, phase.chances[0].sibling, false, context);
    }
    case 'showdown':
      return settleShowdown(state, phase.contenders, context);
    case 'romance':
    case 'familyEvent':
      return finishEvent(state, context);
    default:
      return assert.fail(`進められない段階: ${phase.kind}`);
  }
};

const runUntil = (
  state: MatchState,
  isReached: (state: MatchState) => boolean,
) => {
  let next = state;
  for (let i = 0; i < 500 && !isReached(next); i += 1) next = step(next);
  assert.ok(isReached(next));
  return next;
};
const reach = (age: Milestone) =>
  runUntil(
    begin(3, context),
    (state) => ageOf(state) === age && state.phase.kind === 'choosing',
  );

/** 目に入る順に、見せ場を最後まで見る。 */
const watch = (state: MatchState, viewer: SiblingId, from = nothingSeen) => {
  const view = viewFor(state, viewer);
  const beats: Beat[] = [];
  let progress = from;
  for (;;) {
    const beat = nextBeat(view, progress, lifeCatalog);
    if (beat.kind === 'now') return { beats, progress };
    beats.push(beat);
    progress = finishBeat(progress, beat, view);
  }
};
const turnOf = (state: MatchState) => viewFor(state, 'あき').turn?.sibling;

Given('{int} 歳の節目が終わった', function (this: StageWorld, age: Milestone) {
  const next = MILESTONES[MILESTONES.indexOf(age) + 1] ?? age;
  this.state = reach(next);
  this.progress = { ...nothingSeen, age };
});

When('次の節目へ進む', function (this: StageWorld) {
  const view = viewFor(this.state, 'あき');
  // 前の節目の結果を見終わると、年月の場面になる。
  for (;;) {
    const beat = nextBeat(view, this.progress, lifeCatalog);
    assert.notEqual(beat.kind, 'now');
    this.progress = finishBeat(this.progress, beat, view);
    if (beat.kind === 'years') {
      this.years = yearsBetween(beat.from, beat.to);
      return;
    }
  }
});

Then('季節がめぐり、年齢が 16、17、18 と増える', function (this: StageWorld) {
  assert.deepEqual(
    this.years.map(({ age }) => age),
    [16, 17, 18],
  );
});

Then('3 人とも 18 歳の姿になる', function (this: StageWorld) {
  assert.equal(this.progress.age, 18);
});

Then(
  '{int} 秒以内に {int} 歳になる',
  function (this: StageWorld, seconds: number, age: number) {
    const total = this.years.reduce((sum, each) => sum + each.milliseconds, 0);
    assert.ok(total <= seconds * 1000);
    assert.equal(this.years.at(-1)?.age, age);
  },
);

When('{int} 歳の場面が届く', function (this: StageWorld, age: Milestone) {
  this.state = reach(age);
  this.progress = watch(this.state, 'あき').progress;
});

Then(
  '5 歳から 65 歳までの節目が見え、{int} 歳に印が付いている',
  function (this: StageWorld, age: number) {
    assert.deepEqual([MILESTONES[0], MILESTONES.at(-1)], [5, 65]);
    assert.equal(this.progress.age, age);
  },
);

When('18 歳の家の貯金の場面が始まる', function (this: StageWorld) {
  this.state = reach(18);
  this.sceneId = SAVINGS;
});

Then('「18歳の秋、夕食のあと」と見える', function (this: StageWorld) {
  assert.equal(ageOf(this.state), 18);
  assert.equal(scripts[this.sceneId]?.when, '秋、夕食のあと');
});

Then(
  '父が通帳を置いて話した後に、答えとして選択肢が出る',
  function (this: StageWorld) {
    const { beats } = watch(this.state, 'あき');
    assert.deepEqual(beats.at(-1), {
      kind: 'talk',
      sceneId: SAVINGS,
      owner: null,
    });
    const lines = scripts[SAVINGS]?.lines ?? [];
    const book = lines.findIndex(({ text }) => text.includes('通帳を置いた'));
    assert.ok(lines.slice(book).some(({ who }) => who === 'father'));
    assert.equal(viewFor(this.state, 'あき').task.kind, 'chooseScene');
  },
);

Given(
  '15 歳の節目で、{string}、{string}、{string} の順に番が来る',
  function (this: StageWorld, first: string, second: string, third: string) {
    const start = reach(15);
    const order = [first, second, third];
    this.state = runUntil(
      start,
      (state) => state.phase.kind === 'choosing' && turnOf(state) === first,
    );
    assert.deepEqual(
      this.state.siblings.map(({ id }) => id),
      order,
    );
  },
);

When(
  '{string} が選び、結果を受け入れる',
  function (this: StageWorld, name: string) {
    this.state = step(this.state);
    assert.equal(viewFor(this.state, name).task.kind, 'gamble');
    this.state = decideGamble(this.state, name, false, context);
  },
);

Then('{string} の番になる', function (this: StageWorld, name: string) {
  assert.equal(turnOf(this.state), name);
});

Given(
  '15 歳の節目は {string} の番から始まった',
  function (this: StageWorld, name: string) {
    this.state = reach(15);
    assert.equal(turnOf(this.state), name);
  },
);

When('22 歳の節目になる', function (this: StageWorld) {
  this.state = runUntil(
    this.state,
    (state) => ageOf(state) === 22 && state.phase.kind === 'choosing',
  );
});

Then('{string} の番から始まる', function (this: StageWorld, name: string) {
  assert.equal(turnOf(this.state), name);
});

When('18 歳の家族の場面が始まる', function (this: StageWorld) {
  this.state = reach(18);
});

Then('3 人とも同じ会話を見る', function (this: StageWorld) {
  const last = this.state.siblings.map(({ id }) =>
    watch(this.state, id).beats.at(-1),
  );
  assert.equal(last[0]?.kind, 'talk');
  for (const beat of last) assert.deepEqual(beat, last[0]);
});

Then('会話が終わると、3 人とも同時に選べる', function (this: StageWorld) {
  for (const { id } of this.state.siblings) {
    assert.equal(viewFor(this.state, id).task.kind, 'chooseScene');
  }
});

Given(
  '{string} はひとりで遊んでいる',
  function (this: StageWorld, name: string) {
    this.state = reach(18);
    const { beats } = watch(this.state, name);
    assert.equal(beats.at(-1)?.kind, 'talk');
  },
);

When('会話を 5 分間進めない', function () {
  // 見せ場は時刻を受け取らず、「次へ」でだけ進む。時間がたっても変わるものはない。
});

Then('会話は同じ所で止まっている', function (this: StageWorld) {
  const view = viewFor(this.state, 'あき');
  let progress = nothingSeen;
  for (;;) {
    const beat = nextBeat(view, progress, lifeCatalog);
    if (beat.kind === 'talk' && beat.sceneId === SAVINGS) {
      assert.deepEqual(nextBeat(view, progress, lifeCatalog), beat);
      return;
    }
    assert.notEqual(beat.kind, 'now');
    progress = finishBeat(progress, beat, view);
  }
});

Given(
  '{string} はひとりで遊んでいて、コンピューターの {string} の番である',
  function (this: StageWorld, name: string, computer: string) {
    const start = runUntil(
      reach(22),
      (state) => state.phase.kind === 'choosing' && turnOf(state) === computer,
    );
    this.state = step(start);
    const view = viewFor(this.state, name);
    let progress = nothingSeen;
    for (;;) {
      const beat = nextBeat(view, progress, lifeCatalog);
      if (
        progress.age === 22 &&
        beat.kind === 'talk' &&
        beat.owner === computer
      )
        break;
      assert.notEqual(beat.kind, 'now');
      progress = finishBeat(progress, beat, view);
    }
    this.progress = progress;
  },
);

When(
  '{string} が「結果まで飛ばす」を押す',
  function (this: StageWorld, name: string) {
    const view = viewFor(this.state, name);
    const talk = nextBeat(view, this.progress, lifeCatalog);
    this.progress = finishBeat(this.progress, talk, view);
    this.seen = { [name]: watch(this.state, name, this.progress).beats };
  },
);

Then(
  '{string} が選んだことと、その結果が見える',
  function (this: StageWorld, name: string) {
    const beats = Object.values(this.seen)[0] ?? [];
    assert.deepEqual(
      beats.map(({ kind }) => kind),
      ['answer', 'result'],
    );
    const [answer] = beats;
    assert.ok(answer?.kind === 'answer');
    assert.equal(this.state.records[answer.record]?.sibling, name);
  },
);

Given(
  '{string} が 18 歳で遠くの大学を選んだ',
  function (this: StageWorld, name: string) {
    const start = reach(18);
    this.progress = watch(start, name).progress;
    const far = findScene(lifeCatalog, SAVINGS).choices.find(({ label }) =>
      label.includes('遠くの大学'),
    );
    this.state = choose(start, name, far?.id ?? '', context);
  },
);

When('よい結果が出る', function (this: StageWorld) {
  this.state = runUntil(this.state, (state) => state.phase.kind === 'gambling');
});

Then(
  '次の春の舞台で、喜ぶ {string} と結果の文章が見える',
  function (this: StageWorld, name: string) {
    assert.equal(laterSeason(scripts[SAVINGS]?.season ?? 'spring'), 'spring');
    const result = watch(this.state, name, this.progress).beats.find(
      ({ kind }) => kind === 'result',
    );
    assert.ok(result?.kind === 'result');
    const record = this.state.records[result.records.at(-1) ?? -1];
    assert.ok(record?.type === 'chose');
    assert.equal(record.sibling, name);
    assert.equal(record.tone, 'good');
    assert.ok(record.text);
  },
);
