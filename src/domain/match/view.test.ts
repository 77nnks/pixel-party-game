import { describe, expect, it } from 'vitest';
import {
  advanceTo,
  begin,
  chooseAll,
  choosePaths,
  contextOf,
  withPillars,
} from '../../../tests/match-fixture.ts';
import {
  answerRequest,
  askForHelp,
  choose,
  choosePath,
  reconsider,
  startMatch,
} from './match.ts';
import { viewFor } from './view.ts';

const context = contextOf();
const other = (view: ReturnType<typeof viewFor>, id: string) =>
  view.others.find((sibling) => sibling.id === id);

describe('ほかの人から見えること', () => {
  it('進路はいつも見え、柱と得意は、終わるまで本人にしか渡らない', () => {
    const state = choosePaths(begin());
    const seen = JSON.stringify(viewFor(state, 'はる').others);

    expect(viewFor(state, 'はる').others[0]?.path).toMatchObject({
      skill: 'study',
      stage: 0,
    });
    expect(seen).not.toMatch(/pillars|skills/);
  });

  it('公開前は、選び終えたことだけが見える', () => {
    const state = choose(choosePaths(begin()), 'あき', 'いいえ', context);
    const view = viewFor(state, 'はる');

    expect(other(view, 'あき')?.decided).toBe(true);
    expect(other(view, 'なつ')?.decided).toBe(false);
    expect(JSON.stringify(view)).not.toContain('いいえ');
    expect(viewFor(state, 'あき').me.decided).toBe(true);
  });

  it('望みが重なったら、考え直す前に全員の選択が公開される', () => {
    const state = chooseAll(advanceTo(begin(), 18), {
      あき: '進学',
      はる: '進学',
    });
    const revealed = [
      { sibling: 'あき', sceneId: '家族18', choiceId: '進学', claims: true },
      { sibling: 'はる', sceneId: '家族18', choiceId: '進学', claims: true },
      { sibling: 'なつ', sceneId: '家族18', choiceId: '就職', claims: false },
    ];
    for (const id of ['あき', 'はる', 'なつ']) {
      expect(viewFor(state, id).revealed).toEqual(revealed);
    }
    expect(viewFor(choosePaths(begin()), 'あき').revealed).toEqual([]);
  });

  it('「勝負する」と答えたことも、そろうまで見えない', () => {
    let state = chooseAll(advanceTo(begin(), 18), {
      あき: '進学',
      はる: '進学',
    });
    const before = viewFor(state, 'はる');
    state = reconsider(state, 'あき', 'compete', context);
    const after = viewFor(state, 'はる');

    expect(other(after, 'あき')?.decided).toBe(true);
    expect({ ...after, others: [] }).toEqual({ ...before, others: [] });
    expect(JSON.stringify(after)).not.toContain('compete');
  });

  it('全員がゆずり合ったときも、ゆずったことが記録に残る', () => {
    let state = chooseAll(advanceTo(begin(), 18), {
      あき: '進学',
      はる: '進学',
    });
    state = reconsider(state, 'あき', 'yield', context);
    state = reconsider(state, 'はる', 'yield', context);

    expect(
      viewFor(state, 'なつ').records.filter(({ type }) => type === 'yielded'),
    ).toEqual([
      { milestone: 18, sibling: 'あき', type: 'yielded', to: [] },
      { milestone: 18, sibling: 'はる', type: 'yielded', to: [] },
    ]);
  });

  it('2人から頼まれたら、2人分の頼みが一緒に見える', () => {
    let state = chooseAll(advanceTo(begin(), 45), {
      あき: '困る',
      なつ: '困る',
    });
    state = askForHelp(state, 'あき', 'はる', context);
    state = askForHelp(state, 'なつ', 'はる', context);

    expect(viewFor(state, 'はる').task).toMatchObject({
      kind: 'answerRequests',
      requests: [{ from: 'あき' }, { from: 'なつ' }],
    });
  });

  it('印がオブジェクトの組み込みの名前と同じでも、選んだことにならない', () => {
    const siblings = ['constructor', 'toString'].map((id) => ({
      id,
      name: id,
    }));
    const state = choosePaths(
      startMatch({ lifeLength: 'short', siblings }, context),
    );
    const next = choose(state, 'constructor', 'はい', context);

    expect(next.phase.kind).toBe('choosing');
    expect(viewFor(next, 'toString').task.kind).toBe('chooseScene');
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
      pillar: 'work',
      spare: 'money',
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

  it('終わると、全員の夢が見える', () => {
    let state = advanceTo(begin(), 65);
    state = chooseAll(state, {});
    const view = viewFor(state, 'はる');

    expect(view.task).toEqual({ kind: 'finished' });
    expect(other(view, 'あき')?.path?.dream).toBe('doctor');
  });

  it('今することが、進み方に合わせて変わる', () => {
    const start = begin();
    expect(viewFor(start, 'あき').task).toEqual({
      kind: 'choosePath',
      options: ['study', 'body', 'expression', 'social', 'craft'],
      current: null,
    });
    const decided = choosePath(start, 'あき', 'craft', context);
    expect(viewFor(decided, 'あき').task).toEqual({ kind: 'wait' });

    let state = chooseAll(advanceTo(begin(), 18), {
      あき: '進学',
      はる: '進学',
    });
    state = reconsider(state, 'あき', 'compete', context);
    state = reconsider(state, 'はる', 'compete', context);
    expect(viewFor(state, 'あき').task).toEqual({
      kind: 'playMinigame',
      replay: false,
    });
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
