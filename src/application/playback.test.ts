import { describe, expect, it } from 'vitest';
import {
  chooseUnread as choose,
  finishEvent,
  begin,
  catalogOf,
  chooseAll,
  choosePaths,
  choosePathsOnly,
  contextOf,
  familyScene,
  fullScenes,
  choice,
  troubleChoice,
  withPillars,
  advanceTo,
} from '../../tests/match-fixture.ts';
import { decide } from '../domain/computer/computer.ts';
import { PERSONALITIES } from '../domain/computer/personality.ts';
import { act } from '../domain/match/action.ts';
import { standAlone } from '../domain/match/match.ts';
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
  familyScene(5, [choice('はい'), choice('就職'), troubleChoice()]),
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
    progress = finishBeat(progress, beat);
  }
};
const kinds = (beats: readonly Beat[]) => beats.map(({ kind }) => kind);

describe('見せる順番', () => {
  it('進路がそろうまでは、年をとらない', () => {
    expect(kinds(watch(begin(3, context), 'あき').beats)).toEqual(['now']);
  });

  it('年月がたち、会話を見てから、選ぶ', () => {
    const { beats } = watch(choosePaths(begin(3, context), context), 'あき');
    expect(beats).toEqual([
      { kind: 'years', from: 0, to: 5 },
      { kind: 'talk', sceneId: '家族5', owner: null },
      { kind: 'now' },
    ]);
  });

  it('始めの進路は、生まれた日に選ぶ', () => {
    const before = begin(3, context);
    expect(watch(before, 'あき').beats).toEqual([{ kind: 'now' }]);
    const { beats } = watch(choosePathsOnly(before, context), 'あき');
    expect(beats).toEqual([{ kind: 'years', from: 0, to: 5 }, { kind: 'now' }]);
  });

  it('家族の場面では、全員の選択を公開してから、1人ずつの結果と、立ち直りを見る', () => {
    const start = choosePaths(begin(3, context), context);
    const { progress } = watch(start, 'はる');
    let state = start;
    for (const [id, pick] of [
      ['あき', '困る'],
      ['はる', 'はい'],
      ['なつ', 'はい'],
    ] as const) {
      state = choose(state, id, pick, context);
    }
    let seen = watch(state, 'はる', progress);
    expect(seen.beats).toEqual([
      { kind: 'reveal', records: [4, 5, 6] },
      { kind: 'result', records: [4] },
      { kind: 'result', records: [5] },
      { kind: 'result', records: [6] },
      { kind: 'now' },
    ]);

    state = standAlone(
      withPillars(state, 'あき', { love: 1 }),
      'あき',
      context,
    );
    seen = watch(state, 'はる', seen.progress);
    expect(seen.beats[0]).toEqual({ kind: 'event', record: 7 });
  });

  it('1人ずつの場面では、ほかの人の会話、答え、結果を見てから、次の番になる', () => {
    const at10 = advanceTo(begin(3, context), 10, context);
    const { progress } = watch(at10, 'はる');
    const state = finishEvent(choose(at10, 'あき', 'はい', context), context);
    const { beats } = watch(state, 'はる', progress);
    expect(kinds(beats)).toEqual(['answer', 'result', 'talk', 'now']);
    expect(beats[2]).toMatchObject({ owner: 'はる' });
  });

  it('対戦が先に進んでいても、見ていない会話から始める', () => {
    const at10 = advanceTo(begin(3, context), 10, context);
    const { progress } = watch(at10, 'なつ');
    const after = chooseAll(at10, {}, context);
    const { beats } = watch(after, 'なつ', progress);
    expect(kinds(beats)).toEqual([
      'answer',
      'result',
      ...Array.from({ length: 2 }, () => ['talk', 'answer', 'result']).flat(),
      ...['event', 'standing', 'years', 'talk', 'now'],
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
          if (beat.kind === 'result' || beat.kind === 'loves')
            seen.push(...beat.records);
          if (beat.kind === 'event') seen.push(beat.record);
        }
      }
      expect(new Set(seen).size).toBe(seen.length);
      // 出来事が始まるだけのマスは、会話で止まったことがわかるので、別に見せない。
      const unseen = state.records.filter((_, i) => !seen.includes(i));
      expect(unseen.length).toBeGreaterThan(0);
      for (const record of unseen) {
        if (record.type === 'headed') continue;
        expect(record).toMatchObject({ type: 'landed', met: [] });
        expect(record).not.toHaveProperty('used');
        if (record.type !== 'landed' || record.goal) continue;
        expect(['event', 'family']).toContain(record.kind);
      }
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
