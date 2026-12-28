import {
  parts,
  initialAvatar,
  isAvatar,
  type Avatar,
  type Part,
  type TakenColors,
} from '../../domain/avatar/index.ts';

export function choices<K extends Part>(
  current: Avatar,
  key: K,
  taken: TakenColors,
) {
  const base =
    key === 'eye' || key === 'face'
      ? { ...current, item: 'なし' as const }
      : current;
  return parts[key].map((value) => {
    const avatar: Avatar = { ...base, [key]: value };
    const owner = key === 'own' ? taken[avatar.own] : undefined;
    return {
      value: value as Avatar[K],
      avatar,
      disabled: owner !== undefined,
      label: owner === undefined ? value : owner + 'の色',
    };
  });
}
const storageKey = 'ppg-avatar-v1';
export function loadAvatar(storage: Pick<Storage, 'getItem'>): Avatar {
  try {
    const data: unknown = JSON.parse(storage.getItem(storageKey) ?? 'null');
    if (isAvatar(data)) return { ...data, name: data.name.slice(0, 8) };
  } catch {
    /* 保存内容が壊れていても編集を始められる。 */
  }
  return initialAvatar;
}
export function saveAvatar(storage: Pick<Storage, 'setItem'>, avatar: Avatar) {
  storage.setItem(storageKey, JSON.stringify(avatar));
}
