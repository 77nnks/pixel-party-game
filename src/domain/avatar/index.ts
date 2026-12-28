import type { Milestone, Random } from '../shared/types';

export const parts = {
  call: ['兄弟', '姉妹'],
  hair: [
    '短い',
    '刈り上げ',
    'つんつん',
    'センター分け',
    'くせ毛',
    'ボブ',
    'ぱっつん',
    '長い',
    'ウェーブ',
    '一つ結び',
    '二つ結び',
    '三つ編み',
    'おだんご',
    'ハーフアップ',
  ],
  hairColor: [
    '黒',
    'こげ茶',
    '茶',
    '赤茶',
    '橙',
    '金',
    '灰',
    '桃',
    '青',
    '若葉',
  ],
  eye: ['たて長', 'まる', 'たれ目', 'つり目', 'にっこり', 'まつげ'],
  face: ['なし', 'ほお紅', 'そばかす', '泣きぼくろ', 'ばんそうこう'],
  skin: ['明るい', 'ふつう', '小麦', '日焼け', 'こげ茶', '深い'],
  item: [
    'なし',
    '眼鏡',
    'サングラス',
    'ヘアピン',
    'リボン',
    '花',
    'カチューシャ',
    'イヤリング',
    'ヘッドホン',
    'ベレー帽',
    'ニット帽',
    'キャップ',
  ],
  own: ['朱', '藍', '若草', '藤', '山吹', '桜', '青緑', '鼠'],
} as const;
export type Part = keyof typeof parts;
export type Avatar = { readonly name: string } & {
  readonly [K in Part]: (typeof parts)[K][number];
};
export type TakenColors = Readonly<Partial<Record<Avatar['own'], string>>>;
export const initialAvatar: Avatar = {
  name: 'あき',
  call: '姉妹',
  hair: 'ボブ',
  hairColor: '茶',
  eye: 'たて長',
  face: 'ほお紅',
  skin: 'ふつう',
  item: 'リボン',
  own: '藍',
};
export function isAvatar(data: unknown): data is Avatar {
  if (!data || typeof data !== 'object') return false;
  const record = data as Record<string, unknown>;
  return (
    typeof record.name === 'string' &&
    Object.entries(parts).every(([k, values]) =>
      values.some((v) => v === record[k]),
    )
  );
}
export function hairAt(avatar: Avatar, age: Milestone) {
  return age === 65 ? '白' : avatar.hairColor;
}
export function editAvatar(initial: Avatar, taken: TakenColors) {
  const available = parts.own.filter((color) => taken[color] === undefined);
  const fallback = available[0];
  if (!fallback) throw new Error('選べる色がありません');
  let current =
    taken[initial.own] === undefined ? initial : { ...initial, own: fallback };
  const history: Avatar[] = [];
  function change(next: Avatar) {
    history.push(current);
    current = next;
  }
  return {
    get current() {
      return current;
    },
    get canUndo() {
      return history.length > 0;
    },
    rename(name: string) {
      current = { ...current, name };
    },
    select<K extends Part>(key: K, value: Avatar[K]) {
      if (
        current[key] === value ||
        (key === 'own' && !available.some((color) => color === value))
      )
        return;
      change({ ...current, [key]: value });
    },
    randomize(random: Random) {
      function pick<T>(choices: readonly T[]): T {
        return choices[Math.floor(random() * choices.length)] as T;
      }
      change({
        ...current,
        hair: pick(parts.hair),
        hairColor: pick(parts.hairColor),
        eye: pick(parts.eye),
        face: pick(parts.face),
        skin: pick(parts.skin),
        item: pick(parts.item),
        own: pick(available),
      });
    },
    undo() {
      const previous = history.pop();
      if (previous) current = { ...previous, name: current.name };
    },
  };
}
