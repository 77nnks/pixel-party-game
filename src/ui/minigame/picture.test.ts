import { expect, it } from 'vitest';
import { TOPICS } from '../../domain/minigame/topics.ts';
import { round } from './round.ts';
import { draw } from './picture.ts';

// 見本に描いた色と文字を記録する。各組で片方だけにある絵の特徴を確認。
function preview(name: string) {
  const topic = TOPICS.find((t) => t.name === name);
  if (!topic) throw Error(name);
  const game = round(topic, () => 0, 0);
  const marks = new Set<string>();
  const context = {
    fillStyle: '',
    fillRect() {
      marks.add(this.fillStyle);
    },
    fillText(text: string) {
      marks.add(text);
    },
  };
  draw(
    { getContext: () => context } as unknown as HTMLCanvasElement,
    name,
    game.update(0),
    game,
  );
  return { marks, instruction: game.instruction };
}
it.each([
  ['おつかい', '品物', '#ad6439', 'かくれんぼ', 'きょうだい', '#497750'],
  ['運動会', '走者', '#d77051', '虫とり', 'テントウムシ', '#84b552'],
  ['定期テスト', '鉛筆', '#b9c5d1', '一夜漬け', 'ノート', '理'],
  ['受験', '記号', '△', '文化祭', '焼きそば', '#a75425'],
  ['初仕事', '取引先', '#934c37', '満員電車', 'ドア', '#61758c'],
  ['結婚式', '笑った', '#ffd6c5', '引っ越し', '箱', '#b87542'],
  ['健康診断', '75', '#c5dfbb', '大掃除', '鍵', '#9477ac'],
  ['同窓会', '昔の写真', '#e9c18e', '孫と花火', '花火', '#202653'],
])(
  '%s と同年齢の題材で説明と絵が混ざらない',
  (a, textA, markA, b, textB, markB) => {
    const left = preview(a),
      right = preview(b);
    expect(left.instruction).toContain(textA);
    expect(right.instruction).toContain(textB);
    expect(left.instruction).not.toContain(textB);
    expect(right.instruction).not.toContain(textA);
    expect(left.marks.has(markA)).toBe(true);
    expect(right.marks.has(markB)).toBe(true);
    expect(left.marks.has(markB)).toBe(false);
    expect(right.marks.has(markA)).toBe(false);
  },
);
