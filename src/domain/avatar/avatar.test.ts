import { expect, it } from 'vitest';
import { parts, initialAvatar, editAvatar, hairAt, isAvatar } from './index';
import { MILESTONES } from '../shared/types';

it('仕様の部品をすべて持ち、保存データを検査する', () => {
  expect(
    Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.length])),
  ).toEqual({
    hair: 14,
    hairColor: 10,
    skin: 6,
    eye: 6,
    face: 5,
    item: 12,
    own: 8,
    call: 2,
  });
  expect(isAvatar(initialAvatar)).toBe(true);
  for (const data of [
    null,
    42,
    {},
    { ...initialAvatar, name: false },
    { ...initialAvatar, hair: '不明' },
  ])
    expect(isAvatar(data)).toBe(false);
});
it('保存色が使われていたら空き色にし、使用中の色は選択も抽選もできない', () => {
  const editor = editAvatar(initialAvatar, { 藍: 'はる', 朱: '' });
  expect(editor.current.own).toBe('若草');
  editor.select('own', '藍');
  expect(editor.canUndo).toBe(false);
  editor.randomize(() => 0);
  expect(editor.current.own).toBe('若草');
  expect(editor.current.hair).toBe('短い');
});
it('名前を保って一手ずつ戻す。同じ部品を選び直しても履歴は増えない', () => {
  const e = editAvatar(initialAvatar, {});
  e.undo();
  e.select('call', '兄弟');
  e.select('hair', '長い');
  e.select('hair', '長い');
  const before = e.current;
  e.randomize(() => 0.999);
  expect(e.current).toMatchObject({
    call: '兄弟',
    name: 'あき',
    own: '鼠',
    hair: 'ハーフアップ',
  });
  e.rename('ゆき');
  e.undo();
  expect(e.current).toEqual({ ...before, name: 'ゆき' });
  e.undo();
  expect(e.current.hair).toBe('ボブ');
  e.undo();
  expect(e.current).toEqual({ ...initialAvatar, name: 'ゆき' });
  expect(e.canUndo).toBe(false);
});
it('65歳だけ白髪になり元の色を失わない', () => {
  expect(MILESTONES.map((age) => hairAt(initialAvatar, age))).toEqual([
    '茶',
    '茶',
    '茶',
    '茶',
    '茶',
    '茶',
    '茶',
    '白',
  ]);
});
