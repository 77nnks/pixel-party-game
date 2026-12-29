import { describe, expect, it } from 'vitest';
import { choice } from '../../tests/match-fixture.ts';
import type { LifeRecord } from '../domain/match/match-state.ts';
import { deedsOf, swaysOf } from './stakes.ts';

type Chose = Extract<LifeRecord, { type: 'chose' }>;
const record = (more: Partial<Chose>): Chose => ({
  milestone: 15,
  sibling: 'あき',
  type: 'chose',
  sceneId: '場面',
  choiceId: '道',
  path: '道',
  tone: 'good',
  text: '結果',
  support: 'none',
  ...more,
});
const seen = (more: Partial<Chose>, me: string) =>
  deedsOf(record(more), me, (id) => (id === me ? 'あなた' : id)).map(
    ({ text }) => text,
  );
const goes = (work: number) =>
  choice('道', { aftermaths: [{ tone: 'good', text: '', pillars: { work } }] });

describe('選ぶ前の印', () => {
  it('伸びる柱と、代わりに下がる柱を並べる', () => {
    expect(swaysOf(goes(3)).map(({ text }) => text)).toEqual([
      '▲仕事',
      '▼恋愛と家族',
    ]);
  });
  it('少ししか伸びない道は、下がるものがない', () => {
    expect(swaysOf(goes(1)).map(({ text }) => text)).toEqual(['▲仕事']);
  });
  it('何も動かない道には、印がない', () => {
    expect(swaysOf(goes(0))).toEqual([]);
  });
});

describe('結果への効き方', () => {
  const play = { by: 'はる', pillar: 'work' as const };
  it('便乗で動いた量は、使った人にだけ見える', () => {
    const plays = [
      { ...play, card: 'share' as const, worked: true, amount: 2 },
    ];
    expect(seen({ plays }, 'はる')).toEqual([
      'あなたの便乗、大当たり！ 仕事 ▲▲',
    ]);
    expect(seen({ plays }, 'なつ')).toEqual(['はるの便乗、大当たり！']);
  });
  it('裏目に出た便乗は、下がったことが使った人に見える', () => {
    const plays = [
      { ...play, card: 'share' as const, worked: false, amount: -1 },
    ];
    expect(seen({ plays }, 'はる')).toEqual([
      'あなたの便乗は、裏目に…… 仕事 ▼',
    ]);
    expect(seen({ plays }, 'なつ')).toEqual(['はるの便乗は、不発']);
  });
  it('ちゃっかりは、取った人と取られた人に、それぞれの動きが見える', () => {
    const plays = [
      { ...play, card: 'steal' as const, worked: true, amount: 1 },
    ];
    const text = 'ちゃっかり分けてもらった！';
    expect(seen({ plays }, 'はる')).toEqual([
      `あなたが、${text} 仕事 ▲ きょうだい仲 ▼`,
    ]);
    expect(seen({ plays }, 'あき')).toEqual([`はるが、${text} 仕事 ▼`]);
    expect(seen({ plays }, 'なつ')).toEqual([`はるが、${text}`]);
  });
  it('空振り、エール、お守り、読みを言葉にする', () => {
    expect(
      seen(
        {
          plays: [
            { ...play, card: 'steal', worked: false, amount: 0 },
            { ...play, card: 'yell', worked: true, amount: 1 },
            { by: 'あき', card: 'charm', worked: true },
          ],
          read: { hits: ['はる'], misses: ['なつ'] },
        },
        'なつ',
      ),
    ).toEqual([
      'はるのちゃっかりは、空振り',
      'はるのエール！ あきとの仲が深まった',
      'あきを、お守りが守った',
      'はるの読み、的中！ 仲が深まった',
      'あなたの読みは、外れ',
    ]);
  });
  it('全力の成功と失敗を言葉にする', () => {
    const wheel = (landed: 'great' | 'good') => ({ slices: [], landed });
    const all = { effort: 'all' as const };
    expect(seen({ ...all, wheel: wheel('great') }, 'あき')).toEqual([
      '全力が、実を結んだ！',
    ]);
    expect(seen({ ...all, wheel: wheel('good') }, 'あき')).toEqual([
      '全力で、やりきった！',
    ]);
    expect(seen({ ...all, failed: true }, 'あき')).toEqual([
      '全力で挑んで、失敗……',
    ]);
  });
});
