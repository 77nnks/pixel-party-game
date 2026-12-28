import {
  editAvatar,
  type Avatar,
  type TakenColors,
  type Part,
} from '../../domain/avatar';
import { MILESTONES, type Milestone } from '../../domain/shared/types';
import { choices } from './maker';
import { poses, type Pose } from './render';
import { scene, thumbnail } from './canvas';
import { ownColors, hairColors, skins } from './sprites';
import './maker.css';

export interface AvatarMakerOptions {
  initial: Avatar;
  taken: TakenColors;
  save: (avatar: Avatar) => void;
  onConfirm: ((avatar: Avatar) => void) | ((avatar: Avatar) => string);
}
const tabs = {
  髪: ['hair', 'hairColor'],
  顔: ['eye', 'face', 'skin'],
  小物: ['item'],
  名前と色: ['call', 'own'],
} as const;
const titles: Record<Part, string> = {
  hair: '髪型',
  hairColor: '髪の色',
  eye: '目',
  face: '顔の特徴',
  skin: '肌の色',
  item: '身につける物',
  call: '呼び方',
  own: '自分の色',
};
const swatches: Partial<Record<Part, Record<string, string>>> = {
  skin: skins,
  hairColor: hairColors,
  own: ownColors,
};

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  parent: HTMLElement,
  className = '',
  text = '',
) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}
function button(parent: HTMLElement, text: string, action: () => void) {
  const control = element('button', parent, '', text);
  control.type = 'button';
  control.onclick = action;
  return control;
}
function group(parent: HTMLElement, title: string, style: string) {
  const row = element('div', parent, style);
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', title);
  return row;
}

/** 戻り値を呼ぶとサイズ監視を解除して画面を片付ける。 */
export function mountAvatarMaker(
  root: HTMLElement,
  options: AvatarMakerOptions,
) {
  const editor = editAvatar(options.initial, options.taken);
  let age: Milestone = 18,
    pose: Pose = '立つ';
  root.replaceChildren();
  const maker = element('div', root, 'avatar-maker');
  const stage = element('section', maker, 'stage');
  stage.setAttribute('aria-label', '分身の見え方');
  const view = element('div', stage, 'view');
  const canvas = element('canvas', view);
  canvas.setAttribute('role', 'img');
  const plate = element('div', view, 'plate');
  const status = element('div', view, 'say');
  status.setAttribute('role', 'status');
  const look = element('div', stage, 'look');
  const preview = scene(canvas, () => preview.show(editor.current, age, pose));
  function selector<T extends string | number>(
    title: string,
    values: readonly T[],
    select: (v: T) => void,
    current: () => T,
  ) {
    const row = group(look, title, 'row');
    const buttons = values.map((value) =>
      button(
        row,
        String(value) + (typeof value === 'number' ? '歳' : ''),
        () => {
          select(value);
          status.textContent = '';
          mark();
          preview.show(editor.current, age, pose);
        },
      ),
    );
    function mark() {
      buttons.forEach((b, i) =>
        b.setAttribute('aria-pressed', String(current() === values[i])),
      );
    }
    mark();
    return mark;
  }
  const markPose = selector(
    '姿',
    poses,
    (v) => (pose = v),
    () => pose,
  );
  selector(
    '年齢',
    MILESTONES,
    (v) => (age = v),
    () => age,
  );
  const panel = element('section', maker, 'panel');
  const header = element('header', panel);
  element('h1', header, '', '自分の分身を作る');
  element('span', header, '', '画面の試作。組み合わせは約30万通り');
  const nav = group(panel, '部品の種類', 'tabs');
  const body = element('div', panel, 'parts');
  const footer = element('footer', panel);
  const undo = button(footer, '元に戻す', () => {
    editor.undo();
    update();
  });
  button(footer, 'おまかせ', () => {
    editor.randomize(Math.random);
    update();
  });
  button(footer, 'この分身で生まれる', () => {
    options.save(editor.current);
    pose = '喜ぶ';
    markPose();
    preview.show(editor.current, age, pose);
    status.textContent =
      options.onConfirm(editor.current) ??
      (editor.current.name.trim() || '分身') + 'に決定。';
  }).className = 'go';
  const refreshers: Array<() => void> = [];
  function update(save = true) {
    const a = editor.current;
    status.textContent = '';
    plate.textContent = a.name.trim() || '名前なし';
    plate.style.background = ownColors[a.own];
    undo.disabled = !editor.canUndo;
    for (const refresh of refreshers) refresh();
    preview.show(a, age, pose);
    if (save) options.save(a);
  }
  function section(key: Part) {
    const title = titles[key];
    const selected = element('b', element('h2', body, '', title));
    const colors = swatches[key];
    const face = key === 'eye' || key === 'face';
    const row = group(
      body,
      title,
      colors ? 'sw' : key === 'call' ? 'text' : face ? 'face' : 'full',
    );
    const controls = choices(editor.current, key, options.taken).map(
      (choice) => {
        const b = button(row, '', () => {
          editor.select(key, choice.value);
          update();
        });
        b.disabled = choice.disabled;
        let image: HTMLCanvasElement | undefined;
        if (colors)
          element('i', b).style.background = colors[choice.value] ?? '';
        else if (key !== 'call') image = element('canvas', b);
        b.append(choice.label);
        return { b, image };
      },
    );
    refreshers.push(() => {
      selected.textContent = editor.current[key];
      choices(editor.current, key, options.taken).forEach(
        ({ value, avatar }, i) => {
          const control = controls[i];
          if (!control) return;
          control.b.setAttribute(
            'aria-pressed',
            String(editor.current[key] === value),
          );
          if (control.image) thumbnail(control.image, avatar, face);
        },
      );
    });
  }
  function open(tab: keyof typeof tabs) {
    for (const child of nav.children)
      child.setAttribute('aria-pressed', String(child.textContent === tab));
    body.replaceChildren();
    refreshers.length = 0;
    if (tab === '名前と色') {
      const label = element('label', body, '', '呼び名（8文字まで）');
      const input = element('input', label);
      input.maxLength = 8;
      input.autocomplete = 'off';
      input.value = editor.current.name;
      input.oninput = () => {
        editor.rename(input.value);
        update();
      };
    }
    for (const key of tabs[tab]) section(key);
    body.scrollTop = 0;
    update(false);
  }
  for (const tab of Object.keys(tabs) as (keyof typeof tabs)[])
    button(nav, tab, () => open(tab));
  open('髪');
  return () => {
    preview.dispose();
    maker.remove();
  };
}
