import {
  ME,
  resumeSoloGame,
  type SoloGame,
  startSoloGame,
} from '../../application/solo-game.ts';
import {
  type Avatar,
  editAvatar,
  initialAvatar,
} from '../../domain/avatar/index.ts';
import { lifeCatalog } from '../../domain/life-catalog/catalog.ts';
import {
  type Choice,
  LIFE_PILLARS,
  type LifePillar,
  type Skill,
} from '../../domain/life-catalog/types.ts';
import type { GoalProgress } from '../../domain/match/happiness.ts';
import type { LifeRecord } from '../../domain/match/match-state.ts';
import { findScene, isAvailable } from '../../domain/match/scenes.ts';
import type { MatchView, Task } from '../../domain/match/view.ts';
import type { Milestone, SiblingId } from '../../domain/shared/types.ts';
import livingRoom from '../assets/living-room.png';
import { mountAvatarMaker } from '../avatar/index.ts';
import { loadAvatar, saveAvatar } from '../avatar/maker.ts';
import { el } from '../dom.ts';
import { ownColors } from '../avatar/sprites.ts';
import { drawFace, drawSeated, FACE } from './character.ts';

const SAVE_KEY = 'solo-game';

const PILLAR_NAMES: Readonly<Record<LifePillar, string>> = {
  work: '仕事',
  money: 'お金',
  love: '恋愛と家族',
  siblings: 'きょうだい仲',
  freeTime: '自分の時間',
};
const SKILL_NAMES: Readonly<Record<Skill, string>> = {
  study: '学び',
  body: '体',
  expression: '表現',
  social: '人づきあい',
  craft: 'ものづくり',
};
const PROGRESS_NAMES: Readonly<Record<GoalProgress, string>> = {
  achieved: 'かなった',
  almost: 'あと一歩だった',
  halfway: '半分まで進んだ',
  little: 'ほとんど進まなかった',
};
const room = new Image();
room.src = livingRoom;

/** 端末への保存は、使えない環境でもゲームを止めない。 */
const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // 保存できなくても、対戦は続けられる。
    }
  },
  remove(key: string) {
    try {
      localStorage.removeItem(key);
    } catch {
      // 上と同じ。
    }
  },
};

/** 続きから遊ぶための保存。まだ見ていない結果も、続きから見られるようにする。 */
const savedGame = (): { game: SoloGame; shown: number } | null => {
  const text = storage.get(SAVE_KEY);
  if (!text) return null;
  try {
    const saved = JSON.parse(text) as { game: unknown; shown: number };
    const game = resumeSoloGame(saved.game, Math.random);
    return game && { game, shown: saved.shown };
  } catch {
    return null;
  }
};

const button = (
  label: string,
  onclick: () => void,
  className = '',
): HTMLButtonElement =>
  el('button', { type: 'button', className, onclick }, label);

const picture = (width: number, height: number, label: string) => {
  const canvas = el('canvas', { width, height, className: 'pixels' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('絵を描けません');
  context.imageSmoothingEnabled = false;
  return { canvas, context };
};

const face = (avatar: Avatar, age: Milestone) => {
  const { canvas, context } = picture(
    FACE.width,
    FACE.height,
    `${avatar.name}の顔`,
  );
  drawFace(context, avatar, age);
  return canvas;
};

const roomPicture = (
  avatars: readonly Avatar[],
  age: Milestone,
  label: string,
) => {
  const { canvas, context } = picture(192, 72, label);
  const paint = () => {
    context.drawImage(room, 0, 0);
    drawSeated(context, avatars, age);
  };
  if (room.complete) paint();
  else room.addEventListener('load', paint, { once: true });
  return canvas;
};

/** だれかがゆずったときは、ゆずった人の次に、使えた人を見せる。仕様012。 */
const inShowingOrder = (records: readonly LifeRecord[]): SiblingId[] => {
  const ids = [...new Set(records.map(({ sibling }) => sibling))];
  const givers = records.flatMap((r) => (r.type === 'yielded' ? [r] : []));
  const first = [
    ...givers.map(({ sibling }) => sibling),
    ...givers.flatMap(({ to }) => to),
  ];
  return [...new Set([...first, ...ids])];
};

export function mountGame(root: HTMLElement): void {
  let game: SoloGame | null = null;
  /** 結果を見せ終えた記録の数。 */
  let shown = 0;
  let selected: string | null = null;
  let opened: SiblingId | null = null;
  let results: { ids: SiblingId[]; records: LifeRecord[]; at: number } | null =
    null;

  const show = (...children: readonly HTMLElement[]) => {
    root.replaceChildren(...children);
  };

  const nameOf = (view: MatchView, id: SiblingId) =>
    id === ME
      ? view.me.name
      : (view.others.find((other) => other.id === id)?.name ?? '');

  const idsOf = (view: MatchView) => [ME, ...view.others.map(({ id }) => id)];
  const avatarOf = (id: SiblingId): Avatar =>
    game?.computers.find((other) => other.id === id)?.avatar ??
    game?.avatar ??
    initialAvatar;

  const begin = (next: SoloGame, seen: number) => {
    game?.stop();
    game = next;
    shown = seen;
    selected = null;
    opened = null;
    results = null;
    game.onChange(() => {
      save();
      render();
    });
    save();
    render();
  };

  const save = () =>
    storage.set(SAVE_KEY, JSON.stringify({ game: game?.save(), shown }));

  const title = () => {
    const saved = savedGame();
    saved?.game.stop();
    const start = button('ひとりで遊ぶ', makeAvatar, 'primary');
    show(
      el(
        'main',
        { className: 'title' },
        roomPicture(titleAvatars(), 5, '夕方の居間にいる、3人のきょうだい'),
        el(
          'section',
          { className: 'panel' },
          el('h1', {}, '同じ日に生まれた、ちがう人生'),
          el('p', {}, '三つ子のひとりになって、5歳から65歳までを生きます。'),
          el(
            'div',
            { className: 'row' },
            saved &&
              button('続きから', () => {
                const resumed = savedGame();
                if (resumed) begin(resumed.game, resumed.shown);
              }),
            start,
          ),
        ),
      ),
    );
    start.focus();
  };

  const lastAvatar = () => loadAvatar({ getItem: storage.get });

  const titleAvatars = (): Avatar[] => {
    const me = lastAvatar();
    const second = editAvatar(
      { ...initialAvatar, name: 'はる', hair: '短い', item: 'なし', own: '朱' },
      { [me.own]: me.name },
    ).current;
    const third = editAvatar(
      {
        ...initialAvatar,
        name: 'なつ',
        hair: 'くせ毛',
        hairColor: '黒',
        item: '眼鏡',
        own: '若草',
      },
      { [me.own]: me.name, [second.own]: second.name },
    ).current;
    return [me, second, third];
  };

  const makeAvatar = () => {
    const save = (avatar: Avatar) =>
      saveAvatar({ setItem: storage.set }, avatar);
    const close = mountAvatarMaker(root, {
      initial: lastAvatar(),
      taken: {},
      save,
      onConfirm: (made) => {
        const avatar = { ...made, name: made.name.trim() || 'あき' };
        save(avatar);
        close();
        begin(startSoloGame({ avatar, random: Math.random }), 0);
      },
    });
  };

  const computerNote = (id: SiblingId) => {
    const computer = game?.computers.find((other) => other.id === id);
    return computer ? `CPU・${computer.personality.name}` : 'あなた';
  };

  const frame = (view: MatchView, label: string, ...body: HTMLElement[]) => {
    const avatars = idsOf(view).map(avatarOf);
    const siblings = idsOf(view).map((id) => {
      const decided =
        id === ME
          ? view.me.decided
          : view.others.find((other) => other.id === id)?.decided;
      const item = el(
        'button',
        {
          type: 'button',
          className: 'sibling',
          onclick: () => {
            opened = id;
            render();
          },
        },
        face(avatarOf(id), view.age),
        el('span', {}, nameOf(view, id)),
        el('small', {}, computerNote(id)),
        el(
          'span',
          { className: 'mark' },
          results ? '結果発表' : decided ? '✓ 決めた' : '…考え中',
        ),
      );
      item.style.setProperty('--own', ownColors[avatarOf(id).own]);
      return item;
    });
    show(
      el(
        'main',
        { className: 'game' },
        el(
          'section',
          { className: 'stage' },
          roomPicture(avatars, view.age, '家の居間にいる、3人のきょうだい'),
          el('strong', { className: 'age' }, label),
        ),
        el('aside', { ariaLabel: 'きょうだい' }, ...siblings),
        el('section', { className: 'talk' }, ...body),
        ...(opened ? [lifeSheet(view, opened)] : []),
      ),
    );
  };

  /** きょうだいの今の暮らしを、言葉だけで見せる。 */
  const lifeSheet = (view: MatchView, id: SiblingId) => {
    const close = () => {
      opened = null;
      render();
    };
    const lived = view.records
      .slice(0, shown)
      .flatMap((record) =>
        record.type === 'chose' && record.sibling === id
          ? [el('li', {}, `${record.milestone}歳: ${record.text}`)]
          : [],
      );
    const computer = game?.computers.find((other) => other.id === id);
    const about = computer
      ? `コンピューター。性格は「${computer.personality.name}」`
      : mySummary(view);
    const sheet = el(
      'section',
      { className: 'sheet', role: 'dialog' },
      el('h2', {}, `${nameOf(view, id)}のこれまで`),
      el('p', {}, about),
      lived.length > 0
        ? el('ul', {}, ...lived)
        : el('p', {}, 'まだ、人生は始まったばかり。'),
      button('閉じる', close, 'primary'),
    );
    queueMicrotask(() => sheet.querySelector('button')?.focus());
    return sheet;
  };

  const mySummary = ({ me }: MatchView) => {
    const goal = lifeCatalog.goals.find(({ id }) => id === me.goalId);
    const skills = Object.entries(me.skills)
      .filter(([, level]) => level > 0)
      .map(([skill, level]) => `${SKILL_NAMES[skill as Skill]}${level}`);
    return [
      goal ? `目標: ${goal.name}（${goal.description}）` : '',
      `得意: ${skills.join('、') || 'これから'}`,
      `今の暮らし: ${LIFE_PILLARS.map(
        (pillar) => `${PILLAR_NAMES[pillar]}${me.pillars[pillar]}`,
      ).join('、')}`,
    ]
      .filter(Boolean)
      .join(' ／ ');
  };

  const card = (
    label: string,
    note: string,
    onclick: () => void,
    { disabled = false, active = false } = {},
  ) => {
    const item = el(
      'button',
      {
        type: 'button',
        className: active ? 'choice active' : 'choice',
        disabled,
        onclick,
      },
      el('b', {}, label),
      el('small', {}, note),
    );
    item.setAttribute('aria-pressed', String(active));
    return item;
  };

  /** 1回目で選び、2回目で決める。 */
  const confirmable = (
    id: string,
    label: string,
    note: string,
    decide: () => void,
    disabled = false,
  ) => {
    const active = selected === id;
    return card(
      label,
      active ? 'もう一度押すと決まります' : note,
      () => {
        if (active) {
          selected = null;
          decide();
        } else {
          selected = id;
          render();
        }
      },
      { disabled, active },
    );
  };

  const choiceNote = (choice: Choice, view: MatchView) => {
    const { requires, helpfulSkill, hints } = choice;
    if (requires && view.me.skills[requires.skill] < requires.level) {
      return `${SKILL_NAMES[requires.skill]}が足りない`;
    }
    if (choice.claim && view.support < 1) return '家の力が残っていない';
    const helps =
      helpfulSkill && view.me.skills[helpfulSkill] > 0
        ? `${SKILL_NAMES[helpfulSkill]}が得意なので、うまくいきやすい`
        : null;
    return [...hints, helps].filter(Boolean).join('・');
  };

  const taskBody = (view: MatchView, task: Task): HTMLElement[] => {
    const current = game;
    if (!current) return [];
    switch (task.kind) {
      case 'chooseGoal': {
        const family = lifeCatalog.families.find(
          ({ id }) => id === view.familyId,
        );
        return [
          el('h2', {}, `${family?.name ?? ''}に、三つ子が生まれた`),
          el('p', {}, family?.introduction ?? ''),
          el('p', {}, 'かなえたい目標を、こっそり選ぼう。'),
          el(
            'div',
            { className: 'choices' },
            ...lifeCatalog.goals
              .filter(({ id }) => view.me.goalCandidates.includes(id))
              .map((goal) =>
                confirmable(goal.id, goal.name, goal.description, () =>
                  current.act({ kind: 'chooseGoal', goalId: goal.id }),
                ),
              ),
          ),
        ];
      }
      case 'chooseScene': {
        const scene = findScene(lifeCatalog, task.sceneId);
        const shared = scene.choices.some(({ claim }) => claim);
        return [
          el('h2', {}, scene.title),
          el('p', {}, scene.text),
          ...(shared
            ? [
                el(
                  'p',
                  { className: 'support' },
                  `家の力: あと${view.support}人分`,
                ),
              ]
            : []),
          el(
            'div',
            { className: 'choices' },
            ...scene.choices.map((choice) =>
              confirmable(
                choice.id,
                choice.label,
                choiceNote(choice, view),
                () => current.act({ kind: 'choose', choiceId: choice.id }),
                !isAvailable(choice, view.me, view.support),
              ),
            ),
          ),
        ];
      }
      case 'reconsider':
        return [
          el('h2', {}, '望みが重なった'),
          el(
            'p',
            {},
            `家の力は${view.support}人分しかない。勝負するかどうかの答えは、まだ見えない。`,
          ),
          revealedList(view),
          el(
            'div',
            { className: 'choices' },
            confirmable(
              'compete',
              '勝負する',
              '勝てば望みがかなう。負けたら別の道へ',
              () => current.act({ kind: 'reconsider', answer: 'compete' }),
            ),
            confirmable(
              'yield',
              'ゆずる',
              '別の道へ進む。相手に恩ができるかも',
              () => current.act({ kind: 'reconsider', answer: 'yield' }),
            ),
          ),
        ];
      case 'askForHelp':
        return [
          el('h2', {}, '困ったことになった'),
          el('p', {}, `${task.trouble}。だれかに頼ろうか。`),
          el(
            'div',
            { className: 'choices' },
            ...task.candidates.map(({ id, owesMe }) =>
              confirmable(
                id,
                `${nameOf(view, id)}に頼む`,
                owesMe ? '昔ゆずった恩がある' : '恩はないが、頼んでみる',
                () => current.act({ kind: 'askForHelp', to: id }),
              ),
            ),
            confirmable(
              'nobody',
              'だれにも頼らない',
              'きょうだい仲は変わらない',
              () => current.act({ kind: 'askForHelp', to: null }),
            ),
          ),
        ];
      case 'answerRequests': {
        const [request] = task.requests;
        if (!request) return [];
        const from = nameOf(view, request.from);
        return [
          el('h2', {}, `${from}が、助けを求めている`),
          el(
            'p',
            {},
            `「${request.trouble}」${request.iOwe ? `。${from}には、昔ゆずってもらった恩がある。` : '。'}`,
          ),
          el(
            'div',
            { className: 'choices' },
            confirmable(
              'help',
              '助ける',
              request.canHelp
                ? 'お金か自分の時間が減る。仲は深まりそう'
                : 'お金も時間も、残っていない',
              () =>
                current.act({
                  kind: 'answer',
                  from: request.from,
                  answer: 'help',
                }),
              !request.canHelp,
            ),
            confirmable(
              'refuse',
              '断る',
              request.iOwe ? '仲がかなり悪くなりそう' : '仲が悪くなりそう',
              () =>
                current.act({
                  kind: 'answer',
                  from: request.from,
                  answer: 'refuse',
                }),
            ),
          ),
        ];
      }
      default:
        return [
          el('h2', {}, 'ほかの人を待っています'),
          ...(view.revealed.length > 0 ? [revealedList(view)] : []),
          el('p', {}, 'みんなが決めると、いっせいに公開されます。'),
        ];
    }
  };

  /** 全員の選択を公開し、だれと望みが重なったかを見せる。 */
  const revealedList = (view: MatchView) =>
    el(
      'ul',
      { className: 'revealed' },
      ...view.revealed.map(({ sibling, sceneId, choiceId, claims }) => {
        const choice = findScene(lifeCatalog, sceneId).choices.find(
          ({ id }) => id === choiceId,
        );
        return el(
          'li',
          { className: claims ? 'claims' : '' },
          el('b', {}, nameOf(view, sibling)),
          ` ${choice?.label ?? ''}`,
        );
      }),
    );

  const recordLine = (view: MatchView, record: LifeRecord): string => {
    switch (record.type) {
      case 'chose': {
        const missed = record.support === 'missed' ? '望みはかなわず、' : '';
        return `${missed}『${record.path}』。${record.text}`;
      }
      case 'yielded':
        if (record.to.length === 0) return 'みんなで、ゆずり合った。';
        return `${record.to.map((id) => nameOf(view, id)).join('と')}に、道をゆずった。`;
      case 'helped':
        return `${nameOf(view, record.to)}を助けた。${record.owed ? '昔の恩を返した。' : ''}`;
      case 'refused':
        return `${nameOf(view, record.to)}の頼みを断った。${record.forced ? '助ける余裕がなかった。' : ''}`;
      case 'gambled':
        return record.turned === 'better' ? '好転した。' : '悪化した。';
      case 'recovered':
        return record.by === 'outsider'
          ? 'まわりの人に助けられ、少し立ち直った。'
          : `${nameOf(view, record.by)}のおかげで、立ち直った。`;
    }
  };

  const showResult = (
    view: MatchView,
    current: NonNullable<typeof results>,
  ) => {
    const id = current.ids[current.at] ?? ME;
    const lines = current.records.filter(({ sibling }) => sibling === id);
    const thanks = current.records.flatMap((record) =>
      record.type === 'yielded' && record.to.includes(id)
        ? [nameOf(view, record.sibling)]
        : [],
    );
    const next = () => {
      if (!results) return;
      results = { ...results, at: results.at + 1 };
      if (results.at >= results.ids.length) {
        shown += results.records.length;
        results = null;
        save();
      }
      render();
    };
    const age = current.records[0]?.milestone ?? view.age;
    const go = button('次へ', next, 'primary');
    frame(
      view,
      `${age}歳`,
      el('h2', {}, `${nameOf(view, id)}の${age}歳`),
      ...lines.map((record) =>
        el('p', { className: 'line' }, recordLine(view, record)),
      ),
      ...(thanks.length > 0
        ? [el('p', { className: 'thanks' }, `${thanks.join('と')}のおかげ。`)]
        : []),
      el('div', { className: 'row' }, go),
    );
    go.focus();
  };

  const finale = (view: MatchView) => {
    const list = [...(game?.results() ?? [])].sort((a, b) => a.rank - b.rank);
    show(
      el(
        'main',
        { className: 'finale' },
        el('h1', {}, '三つの人生'),
        el(
          'div',
          { className: 'lives' },
          ...list.map((life) => {
            const goal = lifeCatalog.goals.find(({ id }) => id === life.goalId);
            const article = el(
              'article',
              {},
              face(avatarOf(life.id), 65),
              el('h2', {}, `${life.rank}位 ${life.name}`),
              el('p', { className: 'total' }, `幸せ点 ${life.total}`),
              el(
                'p',
                {},
                `目標「${goal?.name ?? ''}」は、${PROGRESS_NAMES[life.progress]}（${life.goal}点）`,
              ),
              el(
                'dl',
                {},
                ...LIFE_PILLARS.flatMap((pillar) => [
                  el('dt', {}, PILLAR_NAMES[pillar]),
                  el('dd', {}, String(life.pillars[pillar])),
                ]),
              ),
              el(
                'ol',
                {},
                ...view.records
                  .filter(({ sibling }) => sibling === life.id)
                  .map((record) =>
                    el(
                      'li',
                      {},
                      el('b', {}, `${record.milestone}歳 `),
                      recordLine(view, record),
                    ),
                  ),
              ),
            );
            article.style.setProperty(
              '--own',
              ownColors[avatarOf(life.id).own],
            );
            return article;
          }),
        ),
        el(
          'div',
          { className: 'row' },
          button(
            '新しい人生を始める',
            () => {
              game?.stop();
              game = null;
              storage.remove(SAVE_KEY);
              title();
            },
            'primary',
          ),
        ),
      ),
    );
  };

  const render = () => {
    if (!game) {
      title();
      return;
    }
    const view = game.view();
    if (!results && view.records.length > shown) {
      const records = view.records.slice(shown);
      results = { ids: inShowingOrder(records), records, at: 0 };
      selected = null;
    }
    if (results) {
      showResult(view, results);
    } else if (view.task.kind === 'finished') {
      finale(view);
    } else {
      const label = view.task.kind === 'chooseGoal' ? '誕生' : `${view.age}歳`;
      frame(view, label, ...taskBody(view, view.task));
    }
  };

  title();
}
