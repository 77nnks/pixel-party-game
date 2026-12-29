import { expect, it } from 'vitest';
import { lifeCatalog } from '../life-catalog/catalog.ts';
import type { LifeRecord } from '../match/match-state.ts';
import { reviewLives } from './life-review.ts';

const drawing = {
  sibling: 'はる',
  milestone: 5,
  type: 'chose',
  sceneId: 'cake-5',
  choiceId: 'draw',
  path: 'ケーキより、絵をかくほうが楽しい',
  tone: 'good',
  text: 'かいたケーキが本物みたいで、みんなが集まってきた。',
  support: 'none',
} as const;
const trip = {
  ...drawing,
  milestone: 65,
  sceneId: 'reunion-65',
  choiceId: 'trip',
  path: '行けなかった旅に出る',
  text: '旅先からの絵はがきが、孫の宝物になった。',
} as const;
const science = {
  ...drawing,
  milestone: 15,
  sceneId: 'club-15',
  choiceId: 'science',
} as const;
const gamble = {
  sibling: 'はる',
  milestone: 15,
  type: 'gambled',
  odds: 0.5,
  sceneId: 'club-15',
  pillar: 'work',
  turned: 'better',
  cheeredBy: ['なつ'],
} as const;

it('本人の選択を古い順に返し、賭けも応援も評価を変えない', () => {
  const records: LifeRecord[] = [drawing, science, trip];
  const reviews = reviewLives(records, ['はる', 'なつ']);
  expect(reviews[0]).toMatchObject({
    sibling: 'はる',
    highlights: records,
    type: { id: '飛び込む・自分の夢・気持ち' },
  });
  expect(reviews[1]?.highlights).toEqual([]);
  expect(
    reviewLives(
      [
        drawing,
        science,
        gamble,
        { type: 'recovered', milestone: 15, sibling: 'はる', by: 'outsider' },
        trip,
      ],
      ['はる', 'なつ'],
    ),
  ).toEqual(reviews);
});

it.each<LifeRecord>([
  { sibling: 'はる', milestone: 45, type: 'helped', to: 'なつ', owed: true },
  { sibling: 'はる', milestone: 45, type: 'refused', to: 'なつ', owed: true },
  { sibling: 'はる', milestone: 30, type: 'yielded', to: ['なつ'] },
])('最初と最後の間にきょうだいとの選択を残す ($type)', (event) => {
  const records = [
    drawing,
    science,
    {
      ...drawing,
      milestone: 22,
      sceneId: 'travel-22',
      choiceId: 'go',
    } as const,
    event,
    trip,
  ];
  expect(reviewLives(records, ['はる'])[0]?.highlights).toEqual([
    drawing,
    event,
    trip,
  ]);
});

function outcomesAt(milestone: 5 | 65) {
  return lifeCatalog.scenes
    .filter((scene) => scene.milestone === milestone)
    .flatMap((scene) =>
      scene.choices.flatMap((choice) =>
        choice.aftermaths.map(({ tone, text }) => ({
          ...drawing,
          milestone,
          sceneId: scene.id,
          choiceId: choice.id,
          path: choice.label,
          tone,
          text,
        })),
      ),
    );
}

it.each(
  outcomesAt(5).flatMap((first) =>
    outcomesAt(65).map((last) => ({ first, last })),
  ),
)(
  '同じ人生の4人を14文字以内で呼び分ける ($first.choiceId → $last.choiceId/$last.tone)',
  ({ first, last }) => {
    const siblings = ['はる', 'なつ', 'あき', 'ふゆ'];
    const records = siblings.flatMap((sibling) => [
      { ...first, sibling },
      { ...last, sibling },
    ]);
    const names = reviewLives(records, siblings).map((r) => r.nickname);
    expect(new Set(names).size).toBe(4);
    for (const name of names) {
      expect([...name].length, name).toBeLessThanOrEqual(14);
    }
  },
);

it('同じ人生が4人でも、実際の出来事を残して14文字以内で呼び分ける', () => {
  const siblings = ['はる', 'なつ', 'あき', 'ふゆ'];
  const records = siblings.flatMap((sibling) => [
    { ...drawing, sibling },
    { ...trip, sibling },
  ]);
  const names = reviewLives(records, siblings).map((r) => r.nickname);
  expect(new Set(names).size).toBe(4);
  for (const name of names) {
    expect(name).toContain('ケーキ絵師の旅はがき');
    expect([...name].length).toBeLessThanOrEqual(14);
  }
  expect(
    reviewLives(
      [
        drawing,
        {
          ...trip,
          tone: 'soso',
          text: '道に迷って、いちばんの景色に出会った。',
        },
      ],
      ['はる'],
    )[0]?.nickname,
  ).toBe('ケーキ絵師の寄り道絶景');
});

it('家の力の受け手がおらず、ゆずる選択だけが記録された場合も振り返る', () => {
  const give: LifeRecord = {
    ...drawing,
    milestone: 10,
    sceneId: 'lesson-10',
    choiceId: 'give',
    path: '「行きたい人が行って」とゆずる',
  };
  expect(
    reviewLives([drawing, give, science, trip], ['はる'])[0]?.highlights,
  ).toEqual([drawing, give, trip]);
});

it('うまくいった大人の出来事も、二つ名になる', () => {
  const names = lifeCatalog.scenes
    .filter(({ milestone, family }) => milestone > 10 && !family)
    .flatMap((scene) =>
      ['', 'x', 'xx'].map((more) => ({
        ...science,
        sceneId: scene.id,
        choiceId: `${scene.choices[0]?.id ?? ''}${more}`,
      })),
    )
    .map((record) => reviewLives([drawing, record, trip], ['はる'])[0]);
  expect(new Set(names.map((r) => r?.nickname)).size).toBeGreaterThan(20);
  for (const name of names.map((r) => r?.nickname ?? '')) {
    // 同じ名前の人がいて「2号」が付いても、14文字に収まる。
    expect([...name].length, name).toBeLessThanOrEqual(12);
  }
});
