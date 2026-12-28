import { expect, it } from 'vitest';
import { TOPICS } from '../../domain/minigame/topics.ts';
import { round } from './round.ts';

function play(age: number) {
  const topic = TOPICS.find((t) => t.milestone === age);
  if (!topic) throw Error('題材なし');
  return round(topic, () => 0, 100);
}

it('開始を押した時点から10秒。連打や再度の開始で記録が変わらない', () => {
  const game = play(15);
  expect(game.update(200).phase).toBe('intro');
  game.update(300, 'start');
  game.update(400, 'start');
  expect(game.update(10270, 'stop').score).toBe(-30);
  expect(game.update(10300, 'stop').score).toBe(-30);
});

it.each([10, 15, 30, 45])('%i歳の目標と自動開始の境界', (age) => {
  const game = play(age);
  expect(game.update(4099).phase).toBe('intro');
  expect(game.update(4100).phase).toBe('stop');
  expect(game.update(4100 + game.target, 'stop').score).toEqual(-0);
  expect(play(age).update(19100, 'stop').score).toBe(-Infinity);
});

it.each([5, 18, 22, 65])('%i歳は暗記中の入力を無視し、3問で終了', (age) => {
  const game = play(age);
  game.update(100, 'start');
  expect(game.update(4099, 0).phase).toBe('study');
  expect(game.update(4100).phase).toBe('answer');
  for (const [i, item] of game.question.entries()) {
    expect(game.update(4200 + i, game.choices.indexOf(item)).score).toBe(
      i === 2 ? 3 : undefined,
    );
  }
  if (age >= 22) expect(new Set(game.question).size).toBe(3);
});

it('描画が遅れても終了時刻以降の回答は数えない', () => {
  const game = play(5);
  game.update(8100, 0);
  expect(game.update(19100, 0).score).toBe(1);
  expect(play(18).update(20000).score).toBe(0);
});

it('結婚式は目標時刻を中心に3人の笑顔が重なる', () => {
  const game = play(30);
  game.update(100, 'start');
  expect(game.update(5100).smiles).toEqual([true, true, true]);
  expect(game.update(5300).smiles).toEqual([true, false, true]);
});

it('健康診断は目標の75を中心に表示を丸める', () => {
  const game = play(45);
  game.update(100, 'start');
  expect(game.update(7560).reading).toBe(75);
  expect(game.update(7640).reading).toBe(75);
});

it.each(['かくれんぼ', '虫とり', '引っ越し', '大掃除'])(
  '%sは偶然で場所が変わり、誤答は制限時間を縮めない',
  (name) => {
    const topic = TOPICS.find((t) => t.name === name);
    if (!topic) throw Error(name);
    const game = round(topic, () => 0.999, 0);
    expect(game.update(3999, 11).phase).toBe('intro');
    expect(game.update(4000, 0).phase).toBe('find');
    expect(game.update(18500, 0).remaining).toBe(500);
    expect(game.update(18999, 11).score).toBe(-16999);
    expect(game.update(19000, 0).score).toBe(-16999);
    expect(round(topic, () => 0, 0).update(4200, 0).score).toBe(-200);
    expect(round(topic, () => 0, 0).update(19000, 0).score).toBe(-Infinity);
  },
);

it('一夜漬けではノートの科目を覚える', () => {
  const topic = TOPICS.find((t) => t.name === '一夜漬け');
  if (!topic) throw Error();
  const game = round(topic, () => 0, 0);
  expect(game.question).toEqual(['理', '理', '理']);
  expect(game.update(8000, 0).phase).toBe('answer');
  game.update(8100, 0);
  expect(game.update(8200, 0).score).toBe(3);
});
