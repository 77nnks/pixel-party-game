import { describe, expect, it } from 'vitest';
import {
  advanceTo,
  begin,
  chooseAll,
  chooseGoals,
  contextOf,
  withPillars,
} from '../../../tests/match-fixture.ts';
import {
  answerRequest,
  askForHelp,
  choose,
  chooseGoal,
  reconsider,
} from './match.ts';
import { viewFor } from './view.ts';

const context = contextOf();
const other = (view: ReturnType<typeof viewFor>, id: string) =>
  view.others.find((sibling) => sibling.id === id);

describe('ほかの人から見えること', () => {
  it('目標、柱、得意は、終わるまで本人にしか渡らない', () => {
    const state = chooseGoals(begin());
    const seen = JSON.stringify(viewFor(state, 'はる').others);

    expect(viewFor(state, 'あき').me.goalId).toBe('自分の店を持つ');
    expect(seen).not.toMatch(/goal|pillars|skills/);
  });

  it('公開前は、選び終えたことだけが見える', () => {
    const state = choose(chooseGoals(begin()), 'あき', 'いいえ', context);
    const view = viewFor(state, 'はる');

    expect(other(view, 'あき')?.decided).toBe(true);
    expect(other(view, 'なつ')?.decided).toBe(false);
    expect(JSON.stringify(view)).not.toContain('いいえ');
    expect(viewFor(state, 'あき').me.decided).toBe(true);
  });

  it('考え直しの答えは、そろうまで見えない', () => {
    let state = chooseAll(advanceTo(begin(), 18), {
      あき: '進学',
      はる: '進学',
    });
    state = reconsider(state, 'あき', 'yield', context);

    expect(JSON.stringify(viewFor(state, 'はる'))).not.toContain('yield');
    expect(viewFor(state, 'はる').task).toEqual({ kind: 'reconsider' });
    expect(viewFor(state, 'なつ').task).toEqual({ kind: 'wait' });
  });

  it('頼む前に、だれに頼めて、だれに恩があるかが見える', () => {
    let state = chooseAll(advanceTo(begin(), 18), {
      はる: '進学',
      なつ: 'ゆずる',
    });
    state = chooseAll(advanceTo(state, 45), { なつ: '困る' });

    expect(viewFor(state, 'なつ').task).toEqual({
      kind: 'askForHelp',
      trouble: '店が苦しい',
      candidates: [
        { id: 'あき', owesMe: false },
        { id: 'はる', owesMe: true },
      ],
    });
  });

  it('余裕がなくて断ったことは、断った本人だけがわかる', () => {
    const poor = withPillars(advanceTo(begin(), 45), 'はる', {
      money: 0,
      freeTime: 0,
    });
    let state = chooseAll(poor, { なつ: '困る' });
    state = askForHelp(state, 'なつ', 'はる', context);
    expect(viewFor(state, 'はる').task).toMatchObject({
      kind: 'answerRequests',
      requests: [{ from: 'なつ', canHelp: false }],
    });
    state = answerRequest(state, 'はる', 'なつ', 'refuse', context);

    expect(JSON.stringify(viewFor(state, 'はる'))).toContain('forced');
    expect(JSON.stringify(viewFor(state, 'なつ'))).not.toContain('forced');
  });

  it('終わると、全員の目標が見える', () => {
    let state = advanceTo(begin(), 65);
    state = chooseAll(state, {});
    const view = viewFor(state, 'はる');

    expect(view.task).toEqual({ kind: 'finished' });
    expect(other(view, 'あき')?.goalId).toBe('自分の店を持つ');
  });

  it('今することが、進み方に合わせて変わる', () => {
    const start = begin();
    expect(viewFor(start, 'あき').task).toEqual({ kind: 'chooseGoal' });
    const decided = chooseGoal(start, 'あき', '自分の店を持つ', context);
    expect(viewFor(decided, 'あき').task).toEqual({ kind: 'wait' });

    let state = chooseAll(advanceTo(begin(), 18), {
      あき: '進学',
      はる: '進学',
    });
    state = reconsider(state, 'あき', 'compete', context);
    state = reconsider(state, 'はる', 'compete', context);
    expect(viewFor(state, 'あき').task).toEqual({ kind: 'showdown' });
    expect(viewFor(state, 'なつ').task).toEqual({ kind: 'wait' });
  });

  it('困っていない人と、頼まれていない人は待つ', () => {
    let state = chooseAll(advanceTo(begin(), 45), { なつ: '困る' });
    expect(viewFor(state, 'あき').task).toEqual({ kind: 'wait' });
    state = askForHelp(state, 'なつ', 'はる', context);
    expect(viewFor(state, 'あき').task).toEqual({ kind: 'wait' });
  });

  it('いない人の視点は作れない', () => {
    expect(() => viewFor(begin(), 'だれか')).toThrow();
  });
});
