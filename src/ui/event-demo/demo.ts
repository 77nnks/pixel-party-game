/**
 * 出来事の見せ方を確かめるための見本。公開用のビルドには含めない。
 * 仕様が決まったら、ゲーム画面に作り直す。
 */
import './demo.css';
import {
  type Avatar,
  editAvatar,
  initialAvatar,
} from '../../domain/avatar/index.ts';
import { lifeCatalog } from '../../domain/life-catalog/catalog.ts';
import { findScene } from '../../domain/match/scenes.ts';
import { type Milestone, MILESTONES } from '../../domain/shared/types.ts';
import { ownColors } from '../avatar/sprites.ts';
import { loadAvatar } from '../avatar/maker.ts';
import { el } from '../dom.ts';
import { type Actor, createRoom, type Season } from './room.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('#app が見つかりません');

const savedAvatar = (): Avatar => {
  try {
    return loadAvatar(localStorage);
  } catch {
    return initialAvatar;
  }
};
const dress = (look: Partial<Avatar>, others: readonly Avatar[]): Avatar =>
  editAvatar(
    { ...initialAvatar, skin: others[0]?.skin ?? 'ふつう', ...look },
    Object.fromEntries(others.map(({ own, name }) => [own, name])),
  ).current;

const me = savedAvatar();
const haru = dress(
  { name: 'はる', hair: '短い', hairColor: '橙', item: 'なし', own: '朱' },
  [me],
);
const natsu = dress(
  {
    name: 'なつ',
    hair: '三つ編み',
    hairColor: '黒',
    item: 'なし',
    own: '若草',
  },
  [me, haru],
);
const father = dress(
  {
    name: '父',
    hair: '刈り上げ',
    hairColor: 'こげ茶',
    item: '眼鏡',
    face: 'なし',
    own: '鼠',
  },
  [me],
);

const room = createRoom(calm);
const { state } = room;
const seat = (avatar: Avatar, x: number): Actor => ({
  avatar,
  age: 15,
  pose: '座る',
  x,
  floor: 51,
  hop: 0,
  bubble: '',
});
const actors = {
  me: seat(me, 62),
  haru: seat(haru, 96),
  natsu: seat(natsu, 130),
  father: {
    ...seat(father, 215),
    age: 45 as Milestone,
    pose: '立つ' as const,
    floor: 57,
  },
};
const siblings = [actors.me, actors.haru, actors.natsu];

const road = el(
  'ol',
  { className: 'road', ariaLabel: '人生の道' },
  ...MILESTONES.map((age) => el('li', {}, el('span', {}, String(age)))),
);
const place = el('p', { className: 'place' });
const speaker = el('strong', { className: 'speaker' });
const line = el('p', { className: 'line' });
const next = el('button', { type: 'button', className: 'next' }, '次へ ▼');
const answers = el('div', { className: 'answers' });
const panel = el(
  'section',
  { className: 'panel' },
  speaker,
  line,
  answers,
  next,
);
const year = el('div', { className: 'year' });
const stage = el(
  'section',
  { className: 'stage' },
  room.canvas,
  year,
  road,
  place,
);
app.append(el('main', { className: 'event' }, stage, panel));

const now = () => performance.now();
const hop = (...who: readonly Actor[]) => {
  for (const actor of who) actor.hop = now();
};
const bubble = (text: Actor['bubble'], ...who: readonly Actor[]) => {
  for (const actor of who) actor.bubble = text;
};
const markRoad = (age: number) => {
  [...road.children].forEach((item, i) => {
    const at = MILESTONES[i] ?? 0;
    item.className = at === age ? 'now' : at < age ? 'past' : '';
  });
};

/** 押すと、待たずに先へ進める。 */
let hurry: (() => void) | null = null;
const pause = (ms: number) =>
  new Promise<void>((done) => {
    const finish = () => {
      clearTimeout(timer);
      hurry = null;
      done();
    };
    const timer = setTimeout(finish, ms);
    hurry = finish;
  });
stage.addEventListener('click', () => hurry?.());

const pressed = () =>
  new Promise<void>((done) => {
    next.hidden = false;
    next.focus();
    const go = () => {
      next.removeEventListener('click', go);
      hurry = null;
      next.hidden = true;
      done();
    };
    next.addEventListener('click', go);
    hurry = go;
  });

/** 1文字ずつ出し、途中で押すと全部出す。 */
const say = async (who: Actor | null, text: string, before?: () => void) => {
  speaker.textContent = who?.avatar.name ?? '';
  speaker.hidden = !who;
  if (who) speaker.style.background = ownColors[who.avatar.own];
  state.focus = who;
  before?.();
  // 読み上げでは、全文を1回だけ読めるようにする。
  line.setAttribute('aria-label', text);
  line.textContent = '';
  let whole = calm;
  const show = () => {
    whole = true;
  };
  panel.addEventListener('click', show);
  for (const letter of text) {
    if (whole) break;
    line.textContent += letter;
    hurry = show;
    await new Promise((done) => setTimeout(done, 28));
  }
  panel.removeEventListener('click', show);
  line.textContent = text;
  await pressed();
};

const YEARS = [
  { age: 16, text: '16歳。部活の帰り道が、いちばん楽しかった。' },
  { age: 17, text: '17歳。進路の紙が、机の奥でしわになった。' },
  { age: 18, text: '18歳。家を出る日が、少し近づいた。' },
];
const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

/** 窓の外の季節を3回めぐらせて、15歳から18歳にする。 */
const passYears = async () => {
  panel.classList.add('quiet');
  speaker.hidden = true;
  state.focus = null;
  place.textContent = '';
  year.hidden = false;
  year.textContent = '15歳';
  for (const { age, text } of YEARS) {
    line.textContent = text;
    year.textContent = `${age}歳`;
    if (age === 18) for (const actor of siblings) actor.age = 18;
    hop(...siblings);
    // 18歳の出来事は秋なので、最後の年は秋で止める。
    for (const season of age === 18 ? SEASONS.slice(0, 3) : SEASONS) {
      state.season = season;
      await pause(calm ? 700 : 480);
    }
  }
  markRoad(18);
  await pause(900);
  year.hidden = true;
  panel.classList.remove('quiet');
};

const scene = findScene(lifeCatalog, 'savings-18');
const REPLIES: Readonly<Record<string, string>> = {
  university: '「遠くの大学に行きたい」',
  'art-school': '「専門学校で、好きなことを学びたい」',
  give: '「ふたりのどっちかが、行ってこいよ」',
  work: '「地元で働くよ」',
};

const ask = () =>
  new Promise<string>((done) => {
    speaker.hidden = false;
    speaker.textContent = me.name;
    speaker.style.background = ownColors[me.own];
    state.focus = actors.me;
    line.textContent = '父の目が、こちらを向いた。なんと答える？';
    line.setAttribute('aria-label', line.textContent);
    let selected = '';
    const buttons = scene.choices.map((choice) => {
      const note = el('small', {}, choice.hints.join('・'));
      const button = el(
        'button',
        { type: 'button', className: 'answer' },
        el('b', {}, REPLIES[choice.id] ?? choice.label),
        note,
      );
      button.addEventListener('click', () => {
        if (selected === choice.id) {
          answers.replaceChildren();
          done(choice.id);
          return;
        }
        selected = choice.id;
        for (const other of buttons) other.classList.remove('active');
        button.classList.add('active');
        note.textContent = 'もう一度押すと、口に出す';
        hop(actors.me);
      });
      return button;
    });
    answers.replaceChildren(...buttons);
    buttons[0]?.focus();
  });

const enterFather = async () => {
  for (let x = 200; x >= 156; x -= 2) {
    actors.father.x = x;
    if (!calm) await new Promise((done) => setTimeout(done, 28));
  }
};

const play = async () => {
  state.actors = [...siblings];
  state.season = 'spring';
  state.bankbook = 0;
  for (const actor of siblings) {
    actor.age = 15;
    actor.pose = '座る';
    actor.bubble = '';
  }
  markRoad(15);
  place.textContent = '15歳の春、居間';
  year.hidden = true;
  await say(null, '中学校の卒業式が終わった。三人とも、まだ同じ家にいる。');
  await passYears();

  state.season = 'night';
  place.textContent = '18歳の秋、夕食のあと';
  await say(null, 'テレビの音だけがしている。廊下で、足音が止まった。');
  state.actors = [...siblings, actors.father];
  await enterFather();
  await say(actors.father, '「ちょっと、いいか」', () => {
    bubble('!', ...siblings);
    hop(...siblings);
  });
  bubble('', ...siblings);
  await say(null, '父が、ちゃぶ台に通帳を置いた。家の貯金だ。', () => {
    state.bankbook = now();
  });
  await say(
    actors.father,
    '「遠くの学校に行かせてやれるのは、ひとり分なんだ」',
    () => bubble('…', actors.haru, actors.natsu),
  );
  const chosen = await ask();
  bubble('', ...siblings);

  await say(actors.me, REPLIES[chosen] ?? '', () => hop(actors.me));
  await say(actors.haru, '「おれは、地元で働くよ。もう決めてたんだ」', () =>
    hop(actors.haru),
  );
  await say(actors.natsu, '「わたしは、ふたりを応援する」', () =>
    hop(actors.natsu),
  );
  await say(actors.father, '「……そうか。大きくなったな」', () =>
    hop(actors.father),
  );

  state.bankbook = 0;
  state.actors = [actors.me];
  actors.me.x = 96;
  state.season = 'winter';
  place.textContent = 'それから、数か月';
  await say(null, '季節が、ひとつ進んだ。');
  state.season = 'spring';
  const choice = scene.choices.find(({ id }) => id === chosen);
  const happened = choice?.aftermaths[Math.random() < 0.6 ? 0 : 1];
  actors.me.pose = happened?.tone === 'good' ? '喜ぶ' : '座る';
  actors.me.floor = happened?.tone === 'good' ? 67 : 51;
  place.textContent = '次の春';
  await say(null, happened?.text ?? '', () => {
    hop(actors.me);
    bubble(happened?.tone === 'good' ? '♪' : '…', actors.me);
  });
  actors.me.x = 62;
  actors.me.floor = 51;
  speaker.hidden = true;
  line.textContent = '見本はここまでです。';
  const again = el(
    'button',
    { type: 'button', className: 'answer' },
    el('b', {}, 'もう一度見る'),
  );
  again.addEventListener('click', () => {
    answers.replaceChildren();
    void play();
  });
  answers.replaceChildren(again);
};

next.hidden = true;
void play();
