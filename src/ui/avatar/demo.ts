import { mountAvatarMaker } from './index';
import { loadAvatar, saveAvatar } from './maker';
const root = document.querySelector('main');
if (root)
  mountAvatarMaker(root, {
    initial: loadAvatar({ getItem: (key) => localStorage.getItem(key) }),
    taken: { 朱: 'はる', 若草: 'なつ' },
    save(avatar) {
      try {
        saveAvatar(localStorage, avatar);
      } catch {
        console.warn('この端末では分身を保存できません。');
      }
    },
    onConfirm(avatar) {
      return (avatar.name.trim() || '分身') + 'に決定。試作はここまでです。';
    },
  });
