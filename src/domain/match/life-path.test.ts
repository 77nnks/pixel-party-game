import { describe, expect, it } from 'vitest';
import { directions, dreams } from '../life-catalog/paths.ts';
import { type Skills, SKILLS } from '../life-catalog/types.ts';
import {
  advance,
  challengeOf,
  destinationOf,
  headFor,
  isAtTop,
  type LifePath,
  pathOptions,
} from './life-path.ts';

const catalog = { directions, dreams };
const skills = (changes: Partial<Skills> = {}): Skills => ({
  study: 0,
  body: 0,
  expression: 0,
  social: 0,
  craft: 0,
  ...changes,
});
const path = (changes: Partial<LifePath> = {}): LifePath => ({
  skill: 'study',
  dream: null,
  stage: 0,
  encores: 0,
  ...changes,
});

describe('選べる進路', () => {
  it('子どもは5つの方向から選ぶ', () => {
    const options = pathOptions({ path: null, skills: skills() }, 5, catalog);

    expect(options).toEqual(SKILLS);
  });

  it('18歳では、自分の方向にある2つの夢から選ぶ', () => {
    const options = pathOptions(
      { path: path(), skills: skills() },
      18,
      catalog,
    );

    expect(options).toEqual(['doctor', 'researcher']);
  });

  it('得意が2段階あれば、ほかの方向の夢も選べる', () => {
    const talented = { path: path(), skills: skills({ craft: 2, body: 1 }) };

    expect(pathOptions(talented, 18, catalog)).toEqual([
      'doctor',
      'researcher',
      'own-shop',
      'architect',
    ]);
  });
});

describe('進路を決める', () => {
  it('子どもの間に変えても、進んだ段階は残る', () => {
    expect(headFor(path({ stage: 1 }), 'body', 10, catalog)).toEqual(
      path({ skill: 'body', stage: 1 }),
    );
  });

  it('18歳で夢に枝分かれしても、段階は残る', () => {
    expect(headFor(path({ stage: 2 }), 'doctor', 18, catalog)).toEqual(
      path({ dream: 'doctor', stage: 2 }),
    );
  });

  it.each([
    [3, 2],
    [0, 0],
  ])('夢を変えると、段階 %i は %i になる', (before, after) => {
    const doctor = path({ dream: 'doctor', stage: before });

    expect(headFor(doctor, 'singer', 30, catalog)).toEqual(
      path({ skill: 'expression', dream: 'singer', stage: after }),
    );
  });

  it('同じ進路を続けると、何も変わらない', () => {
    const doctor = path({ dream: 'doctor', stage: 4, encores: 1 });

    expect(headFor(doctor, 'doctor', 45, catalog)).toBe(doctor);
  });

  it('知らない進路は選べない', () => {
    expect(() => headFor(null, 'king', 5, catalog)).toThrow(RangeError);
  });
});

describe('目的地', () => {
  it('段階が進むと、次の場所に立つ', () => {
    const places = [0, 1, 2, 3].map((stage) =>
      destinationOf(path({ dream: 'doctor', stage }), catalog),
    );

    expect(places).toEqual(['classroom', 'library', 'university', 'hospital']);
  });

  it.each([null, 'doctor'])(
    'いちばん上まで進むと、最後の2つの場所を行き来する（夢: %s）',
    (dream) => {
      const top = path({ dream, stage: dream ? 4 : 2 });
      const next = advance(top);

      expect(isAtTop(top)).toBe(true);
      expect(next.stage).toBe(top.stage);
      expect(destinationOf(next, catalog)).not.toBe(
        destinationOf(top, catalog),
      );
      expect(destinationOf(advance(next), catalog)).toBe(
        destinationOf(top, catalog),
      );
    },
  );

  it('どの夢のどの段階にも、名前のある試練がある', () => {
    for (const { id, skill } of dreams)
      for (const stage of [0, 1, 2, 3, 4])
        expect(
          challengeOf(path({ skill, dream: id, stage }), catalog).trial,
        ).not.toBe('');
  });
});
