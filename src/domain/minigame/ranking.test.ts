import { expect, it } from 'vitest';
import { rank, finishReplay } from './ranking.ts';
import { stopScore } from './scores.ts';

it('到着順を逆にしても端末での記録で決まり、押さなかった人が最後になる', () => {
  const records = new Map([
    ['a', stopScore(10, 11)],
    ['b', stopScore(10, null)],
    ['c', stopScore(10, 7)],
  ]);
  const expected = { kind: 'final', ranking: ['a', 'c', 'b'] };
  expect(rank(records)).toEqual(expected);
  expect(rank(new Map([...records].reverse()))).toEqual(expected);
});

it('中位だけの再戦では、上位と下位の順位を動かさない', () => {
  const first = new Map([
    ['a', 3],
    ['b', 2],
    ['c', 2],
    ['d', 1],
  ]);
  expect(rank(first)).toEqual({ kind: 'replay', groups: [['b', 'c']] });
  expect(
    finishReplay(
      first,
      new Map([
        ['c', 4],
        ['b', 0],
      ]),
      () => {
        throw Error();
      },
    ),
  ).toEqual(['a', 'c', 'b', 'd']);
  expect(() => finishReplay(first, new Map([['c', 4]]), () => 0)).toThrow();
});

it('同点が2組でも組をまたがず、再戦でも同点の組だけを抽選する', () => {
  const first = new Map([
    ['d', 0],
    ['c', 0],
    ['b', 1],
    ['a', 1],
  ]);
  const next = new Map([
    ['c', 3],
    ['d', 3],
    ['a', 0],
    ['b', 1],
  ]);
  expect(rank(first)).toEqual({
    kind: 'replay',
    groups: [
      ['a', 'b'],
      ['c', 'd'],
    ],
  });
  for (const draw of [0, 0.99]) {
    const result = finishReplay(first, next, () => draw);
    expect(result).toEqual(
      draw === 0 ? ['b', 'a', 'd', 'c'] : ['b', 'a', 'c', 'd'],
    );
    expect(
      finishReplay(
        new Map([...first].reverse()),
        new Map([...next].reverse()),
        () => draw,
      ),
    ).toEqual(result);
  }
});

it('全員未入力の再戦で一部だけ同点が残ればその人だけ抽選する', () => {
  const first = new Map(['c', 'b', 'a'].map((id) => [id, stopScore(1, null)]));
  expect(
    finishReplay(
      first,
      new Map([
        ['a', 1],
        ['b', 1],
        ['c', 2],
      ]),
      () => 0,
    ),
  ).toEqual(['c', 'b', 'a']);
});
