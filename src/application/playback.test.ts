import { describe, expect, it } from 'vitest';
import {
  acceptAll,
  begin,
  catalogOf,
  chooseAll,
  chooseGoals,
  contextOf,
  familyScene,
  fullScenes,
  choice,
  advanceTo,
} from '../../tests/match-fixture.ts';
import { decide } from '../domain/computer/computer.ts';
import { PERSONALITIES } from '../domain/computer/personality.ts';
import { act } from '../domain/match/action.ts';
import {
  choose,
  decideCheer,
  decideGamble,
  settleShowdown,
} from '../domain/match/match.ts';
import type { MatchState } from '../domain/match/match-state.ts';
import { viewFor } from '../domain/match/view.ts';
import { seededRandom } from '../domain/shared/seeded-random.ts';
import {
  type Beat,
  finishBeat,
  nextBeat,
  nothingSeen,
  type Progress,
  yearsBetween,
} from './playback.ts';

const catalog = catalogOf([
  familyScene(5, [choice('はい'), choice('就職')]),
  familyScene(18),
  ...fullScenes,
]);
const context = contextOf(catalog);

/** することか待つことに着くまで、見せ場を順に見る。 */
const watch = (state: MatchState, viewer: string, from = nothingSeen) => {
  const view = viewFor(state, viewer);
  const beats: Beat[] = [];
  let progress = from;
  for (;;) {
    const beat = nextBeat(view, progress, catalog);
    beats.push(beat);
    if (beat.kind === 'now') return { beats, progress };
    progress = finishBeat(progress, beat, view);
  }
};
const kinds = (beats: readonly Beat[]) => beats.map(({ kind }) => kind);

describe('見せる順番', () => {
  it('目標がそろうまでは、年をとらない', () => {
    expect(kinds(watch(begin(3, context), 'あき').beats)).toEqual(['now']);
  });

  it('年月がたち、会話を見てから、選ぶ', () => {
    const { beats } = watch(chooseGoals(begin(3, context), context), 'あき');
    expect(beats).toEqual([
      { kind: 'years', from: 0, to: 5 },
      { kind: 'talk', sceneId: '家族5', owner: null },
      { kind: 'now' },
    ]);
  });

  it('家族の場面では、全員の選択を公開してから、1人ずつ結果と賭けを見る', () => {
    const start = chooseGoals(begin(3, context), context);
    const { progress } = watch(start, 'はる');
    let state = start;
    for (const id of ['あき', 'はる', 'なつ']) {
      state = choose(state, id, 'はい', context);
    }
    let seen = watch(state, 'はる', progress);
    expect(seen.beats).toEqual([
      { kind: 'reveal', records: [0, 1, 2] },
      { kind: 'result', records: [0] },
      { kind: 'now' },
    ]);

    state = decideGamble(state, 'あき', true, context);
    state = decideCheer(state, 'はる', true, context);
    state = decideCheer(state, 'なつ', true, context);
    seen = watch(state, 'はる', seen.progress);
    expect(seen.beats).toEqual([
      { kind: 'event', record: 3 },
      { kind: 'result', records: [1] },
      { kind: 'now' },
    ]);
  });

  it('1人ずつの場面では、ほかの人の会話、答え、結果を見てから、次の番になる', () => {
    const at10 = advanceTo(begin(3, context), 10, context);
    const { progress } = watch(at10, 'はる');
    const state = acceptAll(choose(at10, 'あき', 'はい', context), context);
    const { beats } = watch(state, 'はる', progress);
    expect(kinds(beats)).toEqual(['answer', 'result', 'talk', 'now']);
    expect(beats[2]).toMatchObject({ owner: 'はる' });
  });

  it('対戦が先に進んでいても、見ていない会話から始める', () => {
    const at10 = advanceTo(begin(3, context), 10, context);
    const { progress } = watch(at10, 'なつ');
    const { beats } = watch(chooseAll(at10, {}, context), 'なつ', progress);
    expect(kinds(beats)).toEqual([
      'answer',
      'result',
      ...['talk', 'answer', 'result'],
      ...['talk', 'answer', 'result'],
      ...['years', 'talk', 'now'],
    ]);
  });
});

describe('最後まで見たとき', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    '起きたことを、1つ残らず1回ずつ見る（偶然 %i）',
    (seed) => {
      const ctx = { ...context, random: seededRandom(seed) };
      let state = begin(3, ctx);
      let progress: Progress = nothingSeen;
      const seen: number[] = [];
      while (state.phase.kind !== 'finished') {
        if (state.phase.kind === 'showdown') {
          state = settleShowdown(state, state.phase.contenders, ctx);
        }
        state.siblings.forEach(({ id }, i) => {
          const personality = PERSONALITIES[i];
          if (!personality) throw new Error();
          const action = decide(
            viewFor(state, id),
            catalog,
            personality,
            ctx.random,
          );
          if (action) state = act(state, id, action, ctx);
        });
        const watched = watch(state, 'あき', progress);
        progress = watched.progress;
        for (const beat of watched.beats) {
          if (beat.kind === 'result') seen.push(...beat.records);
          if (beat.kind === 'event') seen.push(beat.record);
        }
      }
      expect([...seen].sort((a, b) => a - b)).toEqual([
        ...state.records.keys(),
      ]);
    },
  );
});

describe('年月の長さ', () => {
  it('短い年月は1年ずつゆっくり、長い年月も10秒以内にまとめる', () => {
    expect(yearsBetween(15, 18).map(({ age }) => age)).toEqual([16, 17, 18]);
    const total = yearsBetween(45, 65).reduce(
      (sum, { milliseconds }) => sum + milliseconds,
      0,
    );
    expect(total).toBeLessThanOrEqual(10_000);
  });
});
