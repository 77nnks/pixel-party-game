import {
  type Avatar,
  initialAvatar,
  parts,
} from '../../domain/avatar/index.ts';
import type { Guest } from '../../domain/life-catalog/script.ts';
import type { Milestone } from '../../domain/shared/types.ts';

interface Look {
  readonly avatar: Avatar;
  readonly age: Milestone;
}

const look = (
  name: string,
  age: Milestone,
  more: Partial<Omit<Avatar, 'name'>>,
): Look => ({
  age,
  avatar: { ...initialAvatar, item: 'なし', face: 'なし', name, ...more },
});

/** 場面に出てくる人の見た目。親と祖母の肌の色は、きょうだいにそろえる。 */
const LOOKS: Readonly<Record<Guest, Look>> = {
  father: look('父', 45, {
    hair: '刈り上げ',
    hairColor: 'こげ茶',
    item: '眼鏡',
    own: '鼠',
  }),
  mother: look('母', 45, {
    hair: '一つ結び',
    hairColor: 'こげ茶',
    face: 'ほお紅',
    own: '桜',
  }),
  grandmother: look('祖母', 65, {
    hair: 'おだんご',
    hairColor: '灰',
    eye: 'にっこり',
    own: '藤',
  }),
  teacher: look('先生', 45, {
    hair: 'センター分け',
    hairColor: '黒',
    item: '眼鏡',
    own: '青緑',
  }),
  classmate: look('クラスメイト', 15, {
    hair: '二つ結び',
    hairColor: '赤茶',
    own: '山吹',
  }),
  boss: look('上司', 45, {
    hair: 'ウェーブ',
    hairColor: '黒',
    eye: 'つり目',
    own: '鼠',
  }),
  friend: look('昔の仲間', 45, {
    hair: 'つんつん',
    hairColor: '茶',
    own: '山吹',
  }),
  doctor: look('医者', 45, {
    hair: 'ボブ',
    hairColor: '黒',
    item: '眼鏡',
    own: '青緑',
  }),
  shopkeeper: look('店の人', 45, {
    hair: 'くせ毛',
    hairColor: '赤茶',
    item: 'ベレー帽',
    own: '桜',
  }),
  neighbor: look('近所の人', 65, {
    hair: '短い',
    hairColor: '灰',
    eye: 'たれ目',
    own: '若草',
  }),
  child: look('近所の子', 5, {
    hair: 'ぱっつん',
    hairColor: '黒',
    face: 'ほお紅',
    own: '山吹',
  }),
};
const FAMILY: readonly Guest[] = ['father', 'mother', 'grandmother'];

export const guestLook = (guest: Guest, siblings: readonly Avatar[]): Look => {
  const { avatar, age } = LOOKS[guest];
  const taken = new Set(siblings.map(({ own }) => own));
  const own = taken.has(avatar.own)
    ? (parts.own.find((color) => !taken.has(color)) ?? avatar.own)
    : avatar.own;
  const skin = FAMILY.includes(guest)
    ? (siblings[0]?.skin ?? avatar.skin)
    : avatar.skin;
  return { age, avatar: { ...avatar, own, skin } };
};
