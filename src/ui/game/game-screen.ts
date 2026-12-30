import type { Game } from '../../application/game.ts';
import { onlineGame } from '../../application/online-game.ts';
import { beatKey, pacingOf } from '../../application/pacing.ts';
import {
  type Beat,
  catchUp,
  finishBeat,
  nextBeat,
  nothingSeen,
  type Progress,
  yearsBetween,
} from '../../application/playback.ts';
import {
  choiceNote,
  SKILL_NAMES,
  usesSupport,
} from '../../application/choice-note.ts';
import { describeRecord } from '../../application/describe-record.ts';
import {
  SIDE_NAMES,
  stakesOf,
  upheavalOf,
} from '../../application/upheaval.ts';
import {
  addMatch,
  type Chapter,
  type PastMatch,
  pastMatchOf,
  readMatches,
  removeMatch,
} from '../../application/past-matches.ts';
import {
  REACTIONS,
  type Reaction,
  readCode,
} from '../../application/room-protocol.ts';
import { resumeSoloGame, startSoloGame } from '../../application/solo-game.ts';
import {
  type Avatar,
  editAvatar,
  initialAvatar,
} from '../../domain/avatar/index.ts';
import { lifeCatalog } from '../../domain/life-catalog/catalog.ts';
import {
  type Choice,
  LIFE_PILLARS,
  type LifeLength,
  type Skill,
} from '../../domain/life-catalog/types.ts';
import {
  laterSeason,
  type Season,
  SEASONS,
} from '../../domain/life-catalog/script.ts';
import { scripts } from '../../domain/life-catalog/scripts.ts';
import {
  type Corner,
  livingRoomAt,
  type Memento,
} from '../../domain/living-room/living-room.ts';
import {
  type Card,
  isForOther,
  isForWalk,
  type Play,
  type WalkPlay,
} from '../../domain/match/cards.ts';
import type { Effort } from '../../domain/match/effort.ts';
import type { LifePath } from '../../domain/match/life-path.ts';
import type { AxisMark } from '../../domain/life-catalog/choice-marks.ts';
import {
  knownValue,
  type LoveChoice,
  type LoveOutlook,
  loveOutlookOf,
} from '../../domain/romance/bond.ts';
import { HOME } from '../../domain/match/board.ts';
import { characterAvatar } from './guests.ts';
import { BRANCHING } from '../../domain/match/life-path.ts';
import { eventReward, loveProspect } from '../../domain/match/match.ts';
import type { LastMatch, LifeRecord } from '../../domain/match/match-state.ts';
import { findScene, isAvailable } from '../../domain/match/scenes.ts';
import type { ContestView, MatchView, Task } from '../../domain/match/view.ts';
import {
  type Milestone,
  MILESTONES,
  type SiblingId,
} from '../../domain/shared/types.ts';
import livingRoom from '../assets/living-room.png';
import { mountAvatarMaker } from '../avatar/index.ts';
import { loadAvatar, saveAvatar } from '../avatar/maker.ts';
import { el } from '../dom.ts';
import { ownColors } from '../avatar/sprites.ts';
import { NO_RECORD } from '../../domain/minigame/contest.ts';
import { TOPICS } from '../../domain/minigame/topics.ts';
import { HURRY } from '../../domain/room/time.ts';
import { mountMinigame } from '../minigame/index.ts';
import { mountRooms } from '../room/rooms.ts';
import type { OpenLink } from '../room/link.ts';
import { type Cast, lineUp, settingAt, speakerOf } from './casting.ts';
import { drawSeated } from './character.ts';
import {
  drawShelves,
  type Shelf,
  keepsakeIcon,
  SHELF_WIDTH,
  SHELVES,
} from './mementos.ts';
import type { TuneName } from '../sound/tunes.ts';
import { button, face, LENGTHS, picture } from '../parts.ts';
import {
  changesOf,
  type LifeChange,
  PILLAR_NAMES,
} from '../../application/life-change.ts';
import {
  destinationFrom,
  easeText,
  markText,
  pathCard,
  pathName,
  shortPathName,
  stageMarks,
} from '../../application/life-paths.ts';
import {
  PLACE_NAMES,
  squareName,
  squaresOf,
  whereabouts,
  type Stop,
  stopsOf,
  type Walk,
  walkOf,
} from '../../application/town.ts';
import { CARD_TEXTS, deedsOf, swaysOf } from '../../application/stakes.ts';
import {
  announceStandings,
  standingsNow,
} from '../../application/standings.ts';
import { type TurnGuide, turnGuideOf } from '../../application/turn-guide.ts';
import { display } from '../display.ts';
import { instructionOf } from '../minigame/round.ts';
import { mountCeremony } from './ceremony.ts';
import { settingsButton } from '../settings/index.ts';
import { sound } from '../sound/index.ts';
import { storage } from '../storage.ts';
import { mountTitle } from '../title/index.ts';
import { playOpening, showGate, type Trio } from '../title/opening.ts';
import {
  type Arrow,
  ARROW_KEYS,
  ARROWS,
  arrowTo,
  createTown,
} from './town-map.ts';
import { createWheel, type WheelPart } from './wheel.ts';
import { type Actor, createStage, type Setting, type Stage } from './stage.ts';

const SAVE_KEY = 'solo-game';
const ROOM_KEY = 'online-room';
const PAST_KEY = 'past-matches';
const LAST_KEY = 'last-match';
const OPENING_KEY = 'opening-seen';

const ARROW_NAMES: Readonly<Record<Arrow, string>> = {
  '↑': '上へ進む',
  '←': '左へ進む',
  '↓': '下へ進む',
  '→': '右へ進む',
};

/** 前の版の記録に残っている、秘密の目標の進みぐあい。 */
const OLD_PROGRESS = [
  [15, 'かなった'],
  [10, 'あと一歩だった'],
  [5, '半分まで進んだ'],
  [0, 'ほとんど進まなかった'],
] as const;
const VALUE_NAMES: Readonly<Record<AxisMark, string>> = {
  飛び込む: '思いきって飛び込むこと',
  見きわめる: 'じっくり見きわめること',
  自分の夢: '自分の夢を追うこと',
  まわりの人: 'まわりの人を思うこと',
  気持ち: '気持ちにすなおなこと',
  理屈: 'すじ道を立てて考えること',
};
const LOVE_CHOICES: Readonly<
  Record<LoveChoice, { readonly label: string; readonly hint: string }>
> = {
  deepen: {
    label: '仲を深める',
    hint: '大事にしているものがわかり、後の告白がうまくいきやすくなる',
  },
  confess: { label: '告白する', hint: '' },
  friends: {
    label: '友達でいる',
    hint: '自分の時間がとれそう・別の出会いがある',
  },
  marry: {
    label: '結婚を申し込む',
    hint: '恋愛と家族が充実しそう・ふたりでお金をためられそう',
  },
  together: { label: 'ふたりで過ごす', hint: '恋愛と家族が充実しそう' },
  gather: {
    label: 'きょうだいを食事に呼ぶ',
    hint: 'きょうだい仲が深まりそう',
  },
  own: { label: '自分の時間を大事にする', hint: '自分の時間がとれそう' },
};
const LOVE_OUTLOOKS: Readonly<Record<LoveOutlook, string>> = {
  faint: 'まだ、相手の気持ちは遠そう',
  fair: 'もしかしたら、届くかもしれない',
  bright: '目が合う回数が、ふえている。届きそう',
};
const EFFORTS: Readonly<Record<Effort, string>> = {
  steady: '堅実に',
  all: '全力で',
};
/** 円の切れ目の名前と見た目。 */
const SLICES = {
  great: { name: '大成功', look: 'best' },
  good: { name: '成功', look: 'fine' },
  fail: { name: '失敗', look: 'worst' },
} as const;
/** 1つの季節を見せる時間。速く点滅しないようにする。 */
const SEASON_TIME = 380;
const RECORD_TIME = 1500;
/** 友達が待っているときに、ミニゲームを自動で始めるまでの時間（仮）。 */
const START_TIME = 20_000;
/** 動きを減らす設定の人が、年月の移り変わりを読む時間。 */
const CALM_TIME = 4000;
const REACTION_TIME = 2600;
/** 番の始まりを、大きく見せる時間（仮）。CSSの動きと合わせる。 */
const CUT_IN_TIME = 1400;
/** 動いた点を、右の欄に見せる時間（仮）。 */
const GAIN_TIME = 3000;
const REACTION_WORDS: Readonly<Record<Reaction, string>> = {
  笑う: 'あははっ',
  驚く: 'えーっ！？',
  拍手: 'パチパチ',
  泣く: 'うるうる',
};
/** 同じ日に生まれた人数ごとの呼び方。 */
const BIRTHS: Readonly<Record<number, readonly [string, string]>> = {
  2: ['双子', 'ふたつの人生'],
  3: ['三つ子', '三つの人生'],
  4: ['四つ子', '四つの人生'],
};
const MOOD_SOUNDS = { good: 'joy', soso: 'item', bad: 'worry' } as const;
/** 恋の場面、家の中、町や学校で、曲を変える。 */
const tuneOf = (caption: string, place: string): TuneName =>
  /恋|とのこと/.test(caption)
    ? 'love'
    : place === 'living-room' || place === 'one-room'
      ? 'home'
      : 'town';

const room = new Image();
room.src = livingRoom;

const pastMatches = () => readMatches(storage.get(PAST_KEY));

/** 直前にひとりで遊んだ対戦。 */
const lastMatch = (): LastMatch | undefined => {
  try {
    const last = JSON.parse(storage.get(LAST_KEY) ?? 'null') as LastMatch;
    return Array.isArray(last?.scenes) ? last : undefined;
  } catch {
    return undefined;
  }
};

/** 部屋に戻るための保存。 */
interface SavedSeat {
  readonly code: string;
  readonly token: string;
  /** 部屋で何回目の対戦を、どこまで見たか。 */
  readonly play: number;
  readonly progress: Progress;
  /** 自分でやめた。戻るときは、自分で選ぶ。 */
  readonly left: boolean;
}

const savedSeat = (): SavedSeat | null => {
  try {
    const saved = JSON.parse(storage.get(ROOM_KEY) ?? 'null') as SavedSeat;
    return saved && typeof saved.token === 'string' ? saved : null;
  } catch {
    return null;
  }
};
const keepSeat = (change: Partial<SavedSeat>) => {
  const seat = {
    play: 0,
    progress: nothingSeen,
    left: false,
    ...savedSeat(),
    ...change,
  };
  storage.set(ROOM_KEY, JSON.stringify(seat));
};

/** 続きから遊ぶための保存。まだ見ていない結果も、続きから見られるようにする。 */
const savedGame = () => {
  const text = storage.get(SAVE_KEY);
  if (!text) return null;
  try {
    const saved = JSON.parse(text) as {
      game: unknown;
      progress: Progress;
    };
    const game = resumeSoloGame(saved.game, Math.random);
    return game && { game, progress: saved.progress };
  } catch {
    return null;
  }
};

/** 棚は、きょうだいの並び順に付ける。 */
const shelvesOf = (corners: readonly Corner[], avatars: readonly Avatar[]) =>
  corners.map(({ shelf }, i) => ({
    color: ownColors[avatars[i]?.own ?? initialAvatar.own],
    pictures: shelf.map(({ picture }) => picture),
  }));

const roomPicture = (
  avatars: readonly Avatar[],
  age: Milestone,
  label: string,
  shelves: readonly Shelf[] = [],
) => {
  const { canvas, context } = picture(192, 72, label);
  const paint = () => {
    context.drawImage(room, 0, 0);
    drawShelves(context, shelves);
    drawSeated(context, avatars, age);
  };
  if (room.complete) paint();
  else room.addEventListener('load', paint, { once: true });
  return canvas;
};

/** 見せ場を次へ進めるしくみを作る。文字を出している途中なら、先に全部出す。 */
type Page = (isTyping?: () => boolean) => {
  readonly control: HTMLElement;
  readonly focus: () => void;
  readonly listen: () => void;
  readonly start: () => void;
};

interface Shell {
  readonly main: HTMLElement;
  readonly clock: HTMLElement;
  readonly notice: HTMLElement;
  readonly reactions: HTMLElement;
  readonly shelves: HTMLElement;
  readonly stage: Stage;
  readonly place: HTMLElement;
  readonly year: HTMLElement;
  readonly road: HTMLElement;
  readonly aside: HTMLElement;
  readonly talk: HTMLElement;
  readonly guide: HTMLElement;
  readonly cutIn: HTMLElement;
  readonly town: ReturnType<typeof createTown>;
}

export function mountGame(root: HTMLElement): void {
  let game: Game | null = null;
  let progress = nothingSeen;
  /** 今の対戦と、どこまで見たかを端末に残す。 */
  let save = (): void => undefined;
  /** 部屋の画面を片付ける。 */
  let closeRooms = (): void => undefined;
  /** 友達の進みぐあいが変わったときに、することがあればする。 */
  let followPace = (): void => undefined;
  const reactions = new Map<SiblingId, Reaction>();
  /** 右の欄に、最後に出した点と、今見せている動いた点。仕様029。 */
  let shownPoints: Readonly<Record<SiblingId, number>> = {};
  let gains: Readonly<Record<SiblingId, number>> = {};
  let gainTimer: ReturnType<typeof setTimeout> | undefined;
  let finaleRow: HTMLElement | null = null;
  let selected: string | null = null;
  /** 選ぶときに、一緒に出すアイテム。相手を選ぶ前は、toがない。 */
  let hold: Play | null = null;
  /** 出た目の分だけ、選んで進んだマス。仕様033。 */
  let trail: readonly number[] = [];
  /** 番の始めに使うアイテム。目か相手を選ぶ前は、入っていない。仕様032。 */
  let walk: {
    readonly card: Card;
    readonly value?: number;
    readonly to?: SiblingId;
  } | null = null;
  /** 円を見せ終えた記録。 */
  let spun = new Set<number>();
  let wheel: HTMLElement | null = null;
  let opened: SiblingId | null = null;
  let shell: Shell | null = null;
  /** 今出している内容。同じ間は、作り直さない。 */
  let shownKey = '';
  /** 番の始まりを、もう見せた人。 */
  let turnKey = '';
  let stopCeremony = (): void => undefined;
  let isCeremony = false;
  const endCeremony = () => {
    stopCeremony();
    isCeremony = false;
  };
  /** 会話の何番目か。 */
  let lineAt = 0;
  /** 選択肢が出ているか。 */
  let isChoosing = false;
  /** 「やめる」を1回押した。もう一度押すと、やめる。 */
  let isLeaving = false;
  let timers: ReturnType<typeof setTimeout>[] = [];
  /** ミニゲームを片付ける。遊んでいないときは何もしない。 */
  let closeContest = (): void => undefined;

  const later = (work: () => void, milliseconds: number) => {
    timers.push(setTimeout(work, milliseconds));
  };
  /** 出ている途中の文字を、全部出す。出し終えていれば何もしない。 */
  let skipText: (() => void) | null = null;
  /** 今の問いかけを、どこまで出したか。描き直しても、続きから出す。 */
  let asked = { key: '', count: 0, isDone: false };

  const clearTimers = () => {
    for (const timer of timers) clearTimeout(timer);
    timers = [];
    followPace = () => undefined;
    skipText = null;
  };

  const show = (...children: readonly HTMLElement[]) => {
    root.replaceChildren(...children);
  };

  const nameOf = (view: MatchView, id: SiblingId) =>
    id === view.me.id
      ? view.me.name
      : (view.others.find((other) => other.id === id)?.name ?? '');

  const idsOf = (view: MatchView) => [
    view.me.id,
    ...view.others.map(({ id }) => id),
  ];
  const avatarOf = (id: SiblingId): Avatar =>
    game?.avatarOf(id) ?? initialAvatar;

  const begin = (next: Game, seen: Progress, keep: () => void) => {
    endCeremony();
    game?.stop();
    game = next;
    progress = seen;
    save = keep;
    selected = null;
    trail = [];
    hold = null;
    walk = null;
    spun = new Set();
    opened = null;
    lineAt = 0;
    reactions.clear();
    clearTimeout(gainTimer);
    shownPoints = {};
    gains = {};
    finaleRow = null;
    openShell();
    next.onChange(() => {
      if (game !== next) return;
      save();
      render();
    });
    next.friends?.onPace(() => followPace());
    next.friends?.onReact((from, reaction) => {
      reactions.set(from, reaction);
      sound.play('react');
      render();
      setTimeout(() => {
        if (reactions.get(from) !== reaction) return;
        reactions.delete(from);
        if (game === next) render();
      }, REACTION_TIME);
    });
    save();
    render();
  };

  const beginSolo = (next: ReturnType<typeof startSoloGame>, seen: Progress) =>
    begin(next, seen, () => {
      storage.set(SAVE_KEY, JSON.stringify({ game: next.save(), progress }));
      storage.set(LAST_KEY, JSON.stringify(next.last()));
    });

  /** 部屋で始まった対戦に入る。前に見た所があれば、その続きから。 */
  const beginOnline = (open: OpenLink) => {
    const play = open.room()?.play;
    if (!play) return;
    const seat = savedSeat();
    const next = onlineGame(open, () => performance.now());
    const seen =
      seat?.play === play.number
        ? catchUp(seat.progress, next.view())
        : nothingSeen;
    begin(next, seen, () => keepSeat({ play: play.number, progress }));
  };

  /** 友達と集まる画面。seatがあれば、その部屋に戻る。 */
  const gather = (seat: SavedSeat | null, invited: string | null = null) => {
    game?.stop();
    game = null;
    closeShell();
    let playing: { open: OpenLink; number: number } | null = null;
    closeRooms = mountRooms(root, {
      seat,
      invited,
      avatar: lastAvatar(),
      keepAvatar: (avatar) => saveAvatar({ setItem: storage.set }, avatar),
      onSeat: (code, token) => {
        const isSame = savedSeat()?.token === token;
        if (!isSame) storage.remove(ROOM_KEY);
        keepSeat({ code, token, left: false });
      },
      onPlay: (open) => {
        const number = open.room()?.play?.number ?? 0;
        if (playing?.open === open && playing.number === number) return;
        playing = { open, number };
        beginOnline(open);
      },
      onEnd: (reason) => {
        if (reason !== 'moved') storage.remove(ROOM_KEY);
        game?.stop();
        game = null;
        endCeremony();
        closeShell();
      },
      onLeave: (isOver) => {
        if (isOver) storage.remove(ROOM_KEY);
        leaveRoom();
      },
    });
  };

  const leaveRoom = () => {
    endCeremony();
    closeRooms();
    closeRooms = () => undefined;
    game?.stop();
    game = null;
    closeShell();
    title();
  };

  let closeTitle = (): void => undefined;
  const title = () => {
    const saved = savedGame();
    saved?.game.stop();
    const seat = savedSeat();
    const hasRecords = pastMatches().length > 0;
    /** タイトルを片付けてから、次の画面へ進む。 */
    const to = (next: () => void) => () => {
      closeTitle();
      next();
    };
    closeTitle();
    closeTitle = mountTitle(root, {
      avatars: titleAvatars(),
      now: new Date(),
      playWithFriends: to(() => gather(null)),
      playSolo: to(makeAvatar),
      resumeRoom: seat && to(() => gather(seat)),
      resumeSolo:
        saved &&
        to(() => {
          const resumed = savedGame();
          if (resumed) beginSolo(resumed.game, resumed.progress);
        }),
      openRecords: hasRecords ? to(() => album()) : null,
      replayOpening: to(opening),
      settings: hasRecords
        ? {
            eraseRecords: () => {
              storage.remove(PAST_KEY);
              storage.remove(LAST_KEY);
              title();
            },
          }
        : {},
    });
  };

  const opening = () => {
    playOpening(root, titleAvatars(), () => {
      storage.set(OPENING_KEY, '1');
      title();
    });
  };

  const lastAvatar = () => loadAvatar({ getItem: storage.get });

  const titleAvatars = (): Trio => {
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
        chooseLength(avatar);
      },
    });
  };

  /** ひとりで遊ぶ前に、1回の長さを選ぶ。 */
  const chooseLength = (avatar: Avatar) => {
    const choices = (Object.keys(LENGTHS) as LifeLength[]).map((lifeLength) =>
      card(...LENGTHS[lifeLength], () => {
        const previous = lastMatch();
        beginSolo(
          startSoloGame({ avatar, random: Math.random, lifeLength, previous }),
          nothingSeen,
        );
      }),
    );
    show(
      el(
        'main',
        { className: 'title' },
        el(
          'section',
          { className: 'panel' },
          el('h1', {}, '人生の長さを選ぶ'),
          el('p', {}, '途中で閉じても、続きから遊べます。'),
          el('div', { className: 'lengths' }, ...choices),
          el('div', { className: 'row' }, button('戻る', title)),
        ),
      ),
    );
    choices[0]?.focus();
  };

  const computerNote = (id: SiblingId) => {
    if (id === game?.me) return 'あなた';
    const personality = game?.personalityOf(id);
    if (personality) return `CPU・${personality.name}`;
    const friends = game?.friends;
    if (friends?.presenceOf(id) === 'quit') return 'やめた・おまかせ';
    if (friends?.isEntrusted(id)) return '通信切れ・おまかせ';
    return friends?.presenceOf(id) === 'away' ? '通信が切れた' : '友達';
  };

  const openShell = () => {
    closeShell();
    const stage = createStage(display.isCalm);
    const place = el('p', { className: 'place' });
    const year = el('div', { className: 'year', hidden: true });
    const road = el('ol', { className: 'road', ariaLabel: '人生の道' });
    const aside = el('aside', { ariaLabel: 'きょうだい' });
    const talk = el('section', { className: 'talk' });
    const clock = el('p', { className: 'clock', hidden: true });
    clock.setAttribute('role', 'timer');
    const notice = el('div', { className: 'notice', role: 'status' });
    const reacting = el('div', { className: 'reactions' });
    const shelves = el('div', { className: 'shelves' });
    const guide = el('div', { className: 'guide-bar' });
    const town = createTown();
    const cutIn = el('div', { className: 'cut-in', hidden: true });
    const main = el(
      'main',
      { className: 'game' },
      el(
        'section',
        { className: 'stage' },
        stage.canvas,
        shelves,
        town.element,
        year,
        road,
        place,
        clock,
        notice,
        reacting,
        cutIn,
      ),
      guide,
      aside,
      talk,
    );
    shell = {
      main,
      stage,
      place,
      year,
      road,
      aside,
      talk,
      clock,
      notice,
      reactions: reacting,
      shelves,
      guide,
      cutIn,
      town,
    };
    // ボタンの処理より先に見る。押して出た次の文字まで、飛ばさないため。
    main.addEventListener(
      'click',
      ({ target }) => {
        if (target instanceof Element && !target.closest('button'))
          skipText?.();
      },
      { capture: true },
    );
    ticking = setInterval(paintClock, 250);
    show(main);
  };

  let ticking: ReturnType<typeof setInterval> | undefined;

  /** 残り時間は、終わり近くにだけ見せる。 */
  const paintClock = () => {
    if (!shell) return;
    const left = isChoosing ? (game?.friends?.timeLeft() ?? null) : null;
    shell.clock.hidden = left === null || left > HURRY;
    const text = `のこり ${Math.ceil((left ?? 0) / 1000)}秒`;
    if (shell.clock.textContent !== text) shell.clock.textContent = text;
  };

  const closeShell = () => {
    clearInterval(ticking);
    clearTimers();
    closeContest();
    shell?.stage.stop();
    shell = null;
    shownKey = '';
    turnKey = '';
  };

  const ageNow = (): Milestone =>
    MILESTONES.findLast((age) => age <= progress.age) ?? 5;

  const castOf = (view: MatchView, owner: SiblingId | null): Cast => ({
    siblings: view.order.map((id) => ({ id, avatar: avatarOf(id) })),
    age: ageNow(),
    owner,
  });

  const paintRoad = ({ road }: Shell) => {
    road.replaceChildren(
      ...MILESTONES.map((age) => {
        const isNow = progress.age > 0 && age === ageNow();
        const item = el(
          'li',
          { className: isNow ? 'now' : age < progress.age ? 'past' : '' },
          el('span', {}, String(age)),
        );
        if (isNow) item.setAttribute('aria-current', 'step');
        return item;
      }),
    );
  };

  const markOf = (view: MatchView, id: SiblingId, beat: Beat) => {
    if (beat.kind !== 'now') return '';
    if (view.turn || view.onMap) return '';
    if (view.inTrouble.length > 0 && !view.contest)
      return view.inTrouble.includes(id) ? 'ピンチ' : '';
    const decided =
      id === view.me.id
        ? view.me.decided
        : view.others.find((other) => other.id === id)?.decided;
    return decided ? '✓ 決めた' : '…考え中';
  };

  /** 帯に、だれの番かと、自分がすることを出す。仕様021。 */
  const paintGuide = (
    { guide, cutIn, stage }: Shell,
    view: MatchView,
    now: TurnGuide,
  ) => {
    const { who, title, action, isMyMove, isTurn, sceneId } = now;
    const own = who ? ownColors[avatarOf(who).own] : '';
    const path = pathOf(view, view.me.id);
    guide.className = isMyMove ? 'guide-bar mine' : 'guide-bar';
    guide.style.setProperty('--own', own || 'var(--ink)');
    guide.replaceChildren(
      el('b', {}, isMyMove ? `▶ ${title}` : title),
      el('span', { role: 'status' }, action),
      ...(view.trend && progress.age === view.age
        ? [
            el(
              'small',
              { className: 'trend' },
              `追い風: ${PILLAR_NAMES[view.trend]}`,
            ),
          ]
        : []),
      ...(path
        ? [
            el(
              'small',
              { className: 'my-goal' },
              `${pathName(path)} ${stageMarks(path)}`,
            ),
          ]
        : []),
    );
    stage.point(who, own);
    const key = isTurn && who ? `${progress.age}:${who}:${sceneId ?? ''}` : '';
    if (!key || key === turnKey) return;
    // 行き先を選んだ後は、同じ番の続きなので、もう一度は知らせない。
    const isSameTurn = turnKey === `${progress.age}:${who}:`;
    turnKey = key;
    if (isSameTurn) return;
    // 前の番の合図が残っていても、始めから見せ直す。
    cutIn.hidden = true;
    void cutIn.offsetWidth;
    cutIn.hidden = false;
    cutIn.style.setProperty('--own', own);
    cutIn.replaceChildren(
      face(avatarOf(who ?? view.me.id), ageNow()),
      el('strong', {}, title),
    );
    sound.play(who === view.me.id ? 'decide' : 'enter');
    clearTimeout(cutInTimer);
    cutInTimer = setTimeout(() => {
      cutIn.hidden = true;
    }, CUT_IN_TIME);
  };
  /** 大事件が起きたことを、1回だけ大きく見せる。仕様030。 */
  const announceUpheaval = ({ cutIn, stage }: Shell, title: string) => {
    const key = `${progress.age}:upheaval`;
    if (turnKey === key) return;
    turnKey = key;
    cutIn.hidden = true;
    void cutIn.offsetWidth;
    cutIn.hidden = false;
    cutIn.style.setProperty('--own', 'var(--hot)');
    cutIn.replaceChildren(
      el('strong', {}, '大事件！'),
      el('span', { className: 'news' }, title),
    );
    sound.play('surprise');
    stage.hop(...(game?.view().order ?? []));
    clearTimeout(cutInTimer);
    cutInTimer = setTimeout(() => {
      cutIn.hidden = true;
    }, CUT_IN_TIME);
  };
  let cutInTimer: ReturnType<typeof setTimeout> | undefined;

  /** アイテムの数を、札の形で見せる。 */
  const cardBadge = (count: number) => {
    const badge = el(
      'span',
      { className: 'cards', role: 'img' },
      ...Array.from({ length: count }, () => el('i', {})),
    );
    badge.ariaLabel = `アイテム ${count}個`;
    return badge;
  };

  const cardsOf = ({ me, others }: MatchView, id: SiblingId) =>
    id === me.id
      ? me.hand.length
      : (others.find((other) => other.id === id)?.cards ?? 0);

  /** 見終わったところまでの、進路。先の結果は混ぜない。 */
  const pathOf = (
    { me, others, records }: MatchView,
    id: SiblingId,
  ): LifePath | null => {
    const now =
      id === me.id
        ? me.path
        : (others.find((other) => other.id === id)?.path ?? null);
    const ahead = records.findIndex(
      (record, i) =>
        record.type === 'tried' &&
        record.sibling === id &&
        !progress.done.includes(`record:${i}`),
    );
    if (ahead < 0) return now;
    const seen = records
      .slice(0, ahead)
      .findLast(
        (record) =>
          (record.type === 'tried' || record.type === 'headed') &&
          record.sibling === id,
      );
    return seen?.type === 'tried' || seen?.type === 'headed' ? seen.path : now;
  };

  /** だれがどこを目指しているか。仕様035。 */
  const pathTag = (view: MatchView, id: SiblingId) => {
    const path = pathOf(view, id);
    return (
      path &&
      progress.age > 0 &&
      el(
        'small',
        { className: 'path' },
        `${shortPathName(path)} `,
        el('span', { className: 'stars' }, stageMarks(path)),
      )
    );
  };

  const signed = (points: number) => (points > 0 ? `+${points}` : `${points}`);

  /** 見終わった分の点が動いていたら、少しの間、動いた分も出す。 */
  const noticeGains = (view: MatchView) => {
    const rows = standingsNow(view, progress);
    const moved = rows.flatMap(({ id, points }) => {
      const gain = points - (shownPoints[id] ?? points);
      return gain === 0 ? [] : [[id, gain] as const];
    });
    shownPoints = Object.fromEntries(
      rows.map(({ id, points }) => [id, points]),
    );
    if (moved.length === 0) return;
    gains = Object.fromEntries(moved);
    clearTimeout(gainTimer);
    gainTimer = setTimeout(() => {
      gains = {};
      render();
    }, GAIN_TIME);
  };

  /** 今の順位と幸せ点。夢の点も入っている。 */
  const scoreTag = (view: MatchView, id: SiblingId) => {
    const row = standingsNow(view, progress).find((each) => each.id === id);
    if (!row) return false;
    const gain = gains[id] ?? 0;
    return el(
      'span',
      { className: row.rank === 1 ? 'score first' : 'score' },
      el('b', {}, row.rank ? `${row.rank}位` : '同点'),
      el('span', {}, `${row.points}点`),
      gain !== 0 &&
        el('i', { className: gain > 0 ? 'up' : 'down' }, signed(gain)),
    );
  };

  const paintAside = (
    { aside }: Shell,
    view: MatchView,
    beat: Beat,
    guide: TurnGuide,
  ) => {
    aside.replaceChildren(
      ...idsOf(view).map((id) => {
        const item = el(
          'button',
          {
            type: 'button',
            className: guide.who === id ? 'sibling current' : 'sibling',
            onclick: () => {
              opened = id;
              render();
            },
          },
          guide.who === id &&
            el('span', { className: 'turn-tag' }, guide.isTurn ? '番' : '今'),
          face(avatarOf(id), ageNow()),
          el('span', {}, nameOf(view, id)),
          scoreTag(view, id),
          el('small', {}, computerNote(id)),
          pathTag(view, id),
          cardBadge(cardsOf(view, id)),
          el('span', { className: 'mark' }, markOf(view, id, beat)),
          reactions.has(id) &&
            el(
              'span',
              { className: 'reaction' },
              REACTION_WORDS[reactions.get(id) ?? '笑う'],
            ),
        );
        item.style.setProperty('--own', ownColors[avatarOf(id).own]);
        return item;
      }),
      settingsButton(
        'leave',
        game?.friends
          ? { note: '設定を開いていても、残り時間は止まりません。' }
          : {},
      ),
      ...(game?.friends ? [leaveButton()] : []),
    );
  };

  /** 1回目は確かめるだけ。もう一度押すと、やめる。 */
  const leaveButton = () =>
    button(
      isLeaving ? 'もう一度押すと、やめる' : 'やめる',
      () => {
        if (!isLeaving) {
          isLeaving = true;
          render();
          return;
        }
        isLeaving = false;
        keepSeat({ left: true });
        game?.friends?.leave();
        leaveRoom();
      },
      isLeaving ? 'leave active' : 'leave',
    );

  /** 通信が切れた人がいるとき、待つかおまかせにするかを聞く。 */
  const paintNotice = ({ notice }: Shell, view: MatchView) => {
    const friends = game?.friends;
    if (!friends) return;
    const undecided = friends
      .absentees()
      .find(({ id, myVote }) => id !== view.me.id && !myVote);
    const key = friends.isConnected() ? (undecided?.id ?? '') : 'lost';
    if (notice.dataset.key === key) return;
    notice.dataset.key = key;
    if (!friends.isConnected()) {
      notice.replaceChildren(
        el('p', {}, '通信が切れました。つなぎ直しています……'),
      );
      return;
    }
    notice.replaceChildren(
      ...(undecided
        ? [
            el(
              'p',
              {},
              `${nameOf(view, undecided.id)}の通信が切れています。どうする？`,
            ),
            button('もう少し待つ', () => friends.vote(undecided.id, 'wait')),
            button(
              'おまかせで進める',
              () => friends.vote(undecided.id, 'entrust'),
              'primary',
            ),
          ]
        : []),
    );
  };

  /** だれかの出来事を見ている間だけ、反応を送れる。 */
  const paintReactions = (
    { reactions: bar }: Shell,
    view: MatchView,
    beat: Beat,
  ) => {
    const friends = game?.friends;
    const isWatching =
      beat.kind === 'now'
        ? view.task.kind === 'wait' && progress.age > 0
        : beat.kind === 'talk'
          ? beat.owner !== null && beat.owner !== view.me.id
          : beat.kind !== 'years';
    const isShown = Boolean(friends) && isWatching;
    if (isShown === bar.childElementCount > 0) return;
    bar.replaceChildren(
      ...(friends && isShown
        ? REACTIONS.map((reaction) =>
            button(reaction, () => friends.react(reaction)),
          )
        : []),
    );
  };

  /**
   * 今の見せ場を、次へ進めるしくみ。友達と遊ぶときは、全員が押すか、時間がたつと進む。
   * startは、文章を出し終えてから呼ぶ。
   */
  const pager = (
    view: MatchView,
    beat: Beat,
    line: number,
    next: () => void,
    isHeld = () => false,
  ) => {
    const friends = game?.friends ?? null;
    const { lead, after } = pacingOf(beat, view, friends?.present() ?? null);
    const talk = beatKey(progress.age, beat);
    let isPressed = false;
    let isDone = false;
    const done = () => {
      if (isDone) return;
      isDone = true;
      next();
    };
    const has = (id: SiblingId) => (friends?.paceOf(id, talk) ?? 0) >= line;
    const press = () => {
      if (isHeld()) return;
      isPressed = true;
      friends?.tellPace({ talk, line });
      if (lead !== 'everyone') {
        done();
        return;
      }
      go.disabled = true;
      go.textContent = 'みんなを待っています';
      follow();
    };
    const follow = () => {
      if (lead === 'owner') {
        if (beat.kind === 'talk' && beat.owner && has(beat.owner)) done();
      } else if (isPressed && lead === 'everyone') {
        const others = friends?.present().filter((id) => id !== view.me.id);
        if (others?.every(has)) done();
      }
    };
    const go = button('次へ', press, 'primary');
    const isMine = lead !== 'owner';
    return {
      control: isMine
        ? go
        : el('p', { className: 'note' }, '番の人が、話を進めています'),
      focus: () => {
        if (isMine) go.focus();
      },
      listen: () => {
        followPace = follow;
        // 続けて届いていた分は、描き終えてから進める。
        later(follow, 0);
      },
      start: () => {
        if (after === null) return;
        later(() => {
          friends?.tellPace({ talk, line });
          done();
        }, after);
      },
    };
  };

  const nameTag = (avatar: Avatar) => {
    const tag = el('strong', { className: 'speaker' }, avatar.name);
    tag.style.setProperty('--own', ownColors[avatar.own]);
    return tag;
  };

  /** 文を順に、1文字ずつ出す。残りの文字は、場所だけ先に取っておく。仕様022。 */
  const typeOut = (
    lines: readonly HTMLElement[],
    done: () => void,
    from = 0,
    onCount: (count: number) => void = () => undefined,
  ) => {
    const texts = lines.map((line) => {
      const text = line.textContent ?? '';
      const letters = el('span', {}, '');
      const rest = el('span', { className: 'untold' }, text);
      letters.setAttribute('aria-hidden', 'true');
      rest.setAttribute('aria-hidden', 'true');
      line.classList.add('told');
      // 読み上げでは、全文を1回だけ読めるようにする。
      line.replaceChildren(
        el('span', { className: 'spoken' }, text),
        letters,
        rest,
      );
      return { text, letters, rest };
    });
    const total = texts.reduce((sum, { text }) => sum + text.length, 0);
    const time = display.letterTime();
    const begun = performance.now() - from * time;
    const paint = (count: number) => {
      let left = count;
      for (const { text, letters, rest } of texts) {
        letters.textContent = text.slice(0, Math.max(0, left));
        rest.textContent = text.slice(Math.max(0, left));
        left -= text.length;
      }
      onCount(count);
    };
    let isDone = false;
    const finish = () => {
      if (isDone) return false;
      isDone = true;
      paint(total);
      done();
      return true;
    };
    const step = () => {
      if (isDone) return;
      const count =
        time === 0 ? total : Math.floor((performance.now() - begun) / time);
      if (count >= total) {
        finish();
        return;
      }
      paint(count);
      later(step, time);
    };
    return { start: step, finish };
  };

  /** 1文字ずつ出す。途中で「次へ」を押すと、全部出る。 */
  const tellLine = (
    { talk }: Shell,
    who: Avatar | null,
    text: string,
    page: Page,
    ...extra: readonly (HTMLElement | false)[]
  ) => {
    const line = el('p', { className: 'line' }, text);
    const more = extra.filter((item) => item !== false);
    const typing = typeOut([line], () => {
      talk.classList.remove('telling');
      controls.start();
    });
    const controls = page(typing.finish);
    // 「結果まで飛ばす」は、読んでいる途中でも押せる。
    for (const item of more) {
      if (!item.matches('button')) item.classList.add('afterword');
    }
    talk.classList.add('telling');
    talk.replaceChildren(
      ...[
        who && nameTag(who),
        line,
        ...more,
        el('div', { className: 'row' }, controls.control),
      ].filter((item) => item !== null),
    );
    controls.listen();
    typing.start();
    controls.focus();
  };

  /** 選ぶ時間を、選択肢が見えてから数え始める。AC-018-9。 */
  const arrive = () => {
    if (isChoosing && asked.isDone) game?.friends?.arrive();
  };

  /** 文字を出し終えてから、選択肢や一覧、ボタンを出す。仕様022。 */
  const ask = (
    { talk }: Shell,
    key: string,
    nodes: readonly HTMLElement[],
    ready: () => void = () => undefined,
  ) => {
    if (asked.key !== key) asked = { key, count: 0, isDone: false };
    const isAgain = asked.isDone;
    talk.replaceChildren(...nodes);
    const lines: readonly HTMLElement[] = nodes.filter((node) =>
      node.matches('p'),
    );
    for (const node of nodes) {
      if (!lines.includes(node) && !node.matches('.speaker, h2')) {
        node.classList.add('afterword');
      }
    }
    // 自分に起きた変化は、結果の文章のすぐ後に出し、それから問いかける。
    const changes = nodes.find((node) => node.matches('.changes'));
    const before = nodes
      .slice(0, changes ? nodes.indexOf(changes) : 0)
      .filter((node) => lines.includes(node))
      .reduce((sum, { textContent }) => sum + textContent.length, 0);
    const typing = typeOut(
      lines,
      () => {
        asked.isDone = true;
        skipText = null;
        talk.classList.remove('telling');
        talk.classList.toggle('popping', !isAgain);
        arrive();
        ready();
      },
      asked.count,
      (count) => {
        asked.count = count;
        changes?.classList.toggle('afterword', count < before);
      },
    );
    if (isAgain) {
      typing.finish();
      return;
    }
    talk.classList.add('telling');
    skipText = typing.finish;
    typing.start();
  };

  /** きょうだいの今の暮らしを、言葉だけで見せる。 */
  const cornersAt = (view: MatchView, age: number) =>
    livingRoomAt(view.order, view.records, age, lifeCatalog);

  /** 居間の棚を今の年齢にそろえ、押すと持ち主の品が見えるようにする。 */
  const paintShelves = ({ stage, shelves }: Shell, view: MatchView) => {
    const corners = cornersAt(view, ageNow());
    stage.furnish(shelvesOf(corners, view.order.map(avatarOf)));
    shelves.replaceChildren(
      ...corners.flatMap(({ owner, shelf }, i) => {
        const place = SHELVES[i];
        if (!place || shelf.length === 0) return [];
        const open = button('', () => {
          opened = owner;
          render();
        });
        open.ariaLabel = `${nameOf(view, owner)}の思い出の品`;
        // 絵は真ん中を基準に切り取られるので、真ん中からの距離で置く。
        const middle = place.left + SHELF_WIDTH / 2 - 96;
        open.style.setProperty('--x', String(middle));
        open.style.setProperty('--y', String(place.top - 3));
        return [open];
      }),
    );
  };

  /** 押すと、何歳のどんな思い出かが見える。 */
  const keepsakeItem = ({
    name,
    picture: kind,
    milestone,
    path,
    text,
  }: Memento) => {
    const story = el(
      'p',
      { hidden: true },
      `${milestone}歳『${path}』。${text}`,
    );
    const open = el(
      'button',
      {
        type: 'button',
        className: 'keepsake',
        onclick: () => {
          story.hidden = !story.hidden;
          open.setAttribute('aria-expanded', String(!story.hidden));
        },
      },
      keepsakeIcon(kind),
      name,
    );
    open.setAttribute('aria-expanded', 'false');
    return el('li', {}, open, story);
  };

  const keepsakesOf = (view: MatchView, id: SiblingId): HTMLElement[] => {
    const corner = cornersAt(view, ageNow()).find(({ owner }) => owner === id);
    if (!corner || corner.shelf.length === 0) return [];
    const old = el(
      'ul',
      { className: 'keepsakes', hidden: true },
      ...corner.box.map(keepsakeItem),
    );
    const box = button(`思い出の箱（${corner.box.length}）`, () => {
      old.hidden = !old.hidden;
    });
    return [
      el('h3', {}, '居間にある品'),
      el('ul', { className: 'keepsakes' }, ...corner.shelf.map(keepsakeItem)),
      ...(corner.box.length > 0 ? [box, old] : []),
    ];
  };

  const lifeSheet = (view: MatchView, id: SiblingId) => {
    const close = () => {
      opened = null;
      render();
    };
    const lived = view.records.flatMap((record, i) =>
      progress.done.includes(`record:${i}`) &&
      record.type === 'chose' &&
      record.sibling === id
        ? [el('li', {}, `${record.milestone}歳: ${record.text}`)]
        : [],
    );
    const personality = game?.personalityOf(id);
    const about = personality
      ? `コンピューター。性格は「${personality.name}」`
      : id === view.me.id
        ? mySummary(view)
        : '一緒に遊んでいる友達。';
    const path = pathOf(view, id);
    const sheet = el(
      'section',
      { className: 'sheet', role: 'dialog' },
      el('h2', {}, `${nameOf(view, id)}のこれまで`),
      el('p', {}, about),
      ...(path && id !== view.me.id
        ? [el('p', {}, `進路: ${pathName(path)} ${stageMarks(path)}`)]
        : []),
      ...(id === view.me.id ? [pillarBars(view)] : []),
      lived.length > 0
        ? el('ul', {}, ...lived)
        : el('p', {}, 'まだ、人生は始まったばかり。'),
      ...keepsakesOf(view, id),
      button('閉じる', close, 'primary close'),
    );
    queueMicrotask(() =>
      sheet
        .querySelector<HTMLElement>('.close')
        ?.focus({ preventScroll: true }),
    );
    return sheet;
  };

  const mySummary = (view: MatchView) => {
    const { me } = view;
    const path = pathOf(view, me.id);
    const skills = Object.entries(me.skills)
      .filter(([, level]) => level > 0)
      .map(([skill, level]) => `${SKILL_NAMES[skill as Skill]}${level}`);
    return [
      path ? `進路: ${pathName(path)} ${stageMarks(path)}` : '',
      `得意: ${skills.join('、') || 'これから'}`,
    ]
      .filter(Boolean)
      .join(' ／ ');
  };

  /** 自分の5つの柱の今。 */
  const pillarBars = ({ me }: MatchView) =>
    el(
      'dl',
      { className: 'pillars' },
      ...LIFE_PILLARS.flatMap((pillar) => {
        const level = me.pillars[pillar];
        const bar = el('dd', {}, '■'.repeat(level) + '□'.repeat(10 - level));
        bar.ariaLabel = `10のうち${level}`;
        return [el('dt', {}, PILLAR_NAMES[pillar]), bar];
      }),
    );

  const card = (
    label: string,
    note: string,
    onclick: () => void,
    {
      disabled = false,
      active = false,
      sways = [] as readonly LifeChange[],
    } = {},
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
      el(
        'small',
        {},
        ...sways.map(({ text, direction }) =>
          el('span', { className: `sway ${direction}` }, text),
        ),
        note,
      ),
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

  /** 1マスずつ選んだ道で、今いる所。仕様033。 */
  const myWalk = ({ task, board, me }: MatchView): Walk | null =>
    task.kind === 'chooseSpot' && board.roll !== null
      ? walkOf(task.spots, board.squares[me.id] ?? HOME, board.roll, trail)
      : null;
  const step = (walk: Walk, square: number) => {
    const end = walk.ends.find((each) => each.square === square);
    if (!walk.next.includes(square) && !end) return;
    // 隣のマスなら1マスだけ、光っているマスなら、そこまで一度に進む。
    trail = walk.next.includes(square)
      ? [...trail, square]
      : [...trail, ...(end?.path ?? [])];
    render();
  };

  const stepBack = () => {
    trail = trail.slice(0, -1);
    render();
  };
  /** その矢印ですること。来た方向なら、1マス戻る。道がなければnull。仕様034。 */
  const moveBy = (
    { board, me }: MatchView,
    walk: Walk,
    arrow: Arrow,
  ): (() => void) | null => {
    const before = trail.at(-2) ?? board.squares[me.id] ?? HOME;
    if (trail.length > 0 && arrowTo(walk.at, before) === arrow) return stepBack;
    const next = walk.next.find((square) => arrowTo(walk.at, square) === arrow);
    if (next === undefined) return null;
    return () => {
      step(walk, next);
    };
  };
  /** 今、矢印キーでできること。地図で進んでいる間だけある。 */
  let steer: ((arrow: Arrow) => void) | null = null;

  /** 今いるマスに止まると、起きそうなこと。 */
  const stopCard = (view: MatchView, stop: Stop) => {
    const item = el(
      'div',
      { className: stop.goal ? 'stop on-goal' : `stop on-${stop.kind}` },
      el(
        'span',
        { className: 'marks' },
        el('b', {}, PLACE_NAMES[stop.place]),
        el(
          'i',
          { className: 'kind' },
          stop.goal ? '目的地' : squareName(stop.kind, view.age),
        ),
        stop.follows && el('i', { className: 'follows' }, 'あの日の続き'),
        stop.meets.length > 0 &&
          el(
            'i',
            { className: 'meets' },
            `${stop.meets.map((id) => nameOf(view, id)).join('と')}がいる`,
          ),
      ),
      el('strong', {}, stop.title),
    );
    item.append(
      el(
        'small',
        {},
        stop.goal && 'ミニゲームに成功すると、夢が進む',
        ...stop.rises.map((pillar) =>
          el('span', { className: 'sway up' }, `▲${PILLAR_NAMES[pillar]}`),
        ),
      ),
    );
    return item;
  };

  const stakeRow = (label: string, changes: readonly LifeChange[]) =>
    el(
      'small',
      { className: 'stake' },
      `${label} `,
      ...changes.map(({ text, direction }) =>
        el('span', { className: `sway ${direction}` }, text),
      ),
    );

  /** 手元のアイテム。押すと出し、もう一度押すと戻す。使う相手が何人もいれば、続けて選ぶ。 */
  const handRow = (
    view: MatchView,
    targets: readonly SiblingId[],
    ...more: readonly HTMLElement[]
  ) => {
    const pickCard = (next: Play | null) => {
      hold = next;
      render();
    };
    const target = targets.length === 1 ? targets[0] : undefined;
    const isUsable = (held: Card) =>
      isForOther(held) ? targets.length > 0 : view.task.kind !== 'read';
    const cards = view.me.hand
      .filter((held) => !isForWalk(held))
      .map((held) => {
        const { name, hint } = CARD_TEXTS[held];
        const isHeld = hold?.card === held;
        const item = el(
          'button',
          {
            type: 'button',
            className: isHeld ? 'held active' : 'held',
            disabled: !isUsable(held),
            onclick: () => {
              if (isHeld) pickCard(null);
              else if (isForOther(held) && target !== undefined) {
                pickCard({ card: held, to: target });
              } else pickCard({ card: held });
            },
          },
          el('b', {}, name),
          el('small', {}, hint),
        );
        item.setAttribute('aria-pressed', String(isHeld));
        return item;
      });
    const isAsking = hold && isForOther(hold.card) && target === undefined;
    const people = isAsking
      ? targets.map((to) => {
          const isTo = hold?.to === to;
          const item = button(
            `${nameOf(view, to)}に`,
            () => {
              if (hold) pickCard({ card: hold.card, to });
            },
            isTo ? 'active' : '',
          );
          item.setAttribute('aria-pressed', String(isTo));
          return item;
        })
      : [];
    return el(
      'div',
      { className: 'hand' },
      ...(cards.length > 0
        ? [el('span', {}, 'アイテム'), ...cards, ...people]
        : []),
      ...more,
    );
  };

  /** 使うために必要なことが、そろったアイテム。 */
  const readyWalk = (): WalkPlay | null => {
    if (walk?.card === 'twin') return { card: 'twin' };
    if (walk?.card === 'aim' && walk.value !== undefined)
      return { card: 'aim', value: walk.value };
    return walk?.card === 'swap' && walk.to !== undefined
      ? { card: 'swap', to: walk.to }
      : null;
  };

  /** 番の始め。アイテムを1つ使うか、そのままサイコロを振る。仕様032。 */
  const rollBody = (view: MatchView): HTMLElement[] => {
    const { task, me } = view;
    const take = (next: typeof walk) => {
      walk = next;
      render();
    };
    const items = me.hand.filter(isForWalk).map((held) => {
      const isHeld = walk?.card === held;
      const { name, hint } = CARD_TEXTS[held];
      const item = el(
        'button',
        {
          type: 'button',
          className: isHeld ? 'held active' : 'held',
          onclick: () => take(isHeld ? null : { card: held }),
        },
        el('b', {}, name),
        el('small', {}, hint),
      );
      item.setAttribute('aria-pressed', String(isHeld));
      return item;
    });
    const option = (label: string, isOn: boolean, next: typeof walk) => {
      const item = button(label, () => take(next), isOn ? 'active' : '');
      item.setAttribute('aria-pressed', String(isOn));
      return item;
    };
    const options =
      walk?.card === 'aim'
        ? [1, 2, 3, 4, 5, 6].map((value) =>
            option(`${value}`, walk?.value === value, { card: 'aim', value }),
          )
        : walk?.card === 'swap'
          ? view.others.map(({ id }) =>
              option(`${nameOf(view, id)}と`, walk?.to === id, {
                card: 'swap',
                to: id,
              }),
            )
          : [];
    const start = button(
      walk ? '使って、サイコロを振る' : 'サイコロを振る',
      () => {
        const use = readyWalk();
        putDown();
        sound.play('surprise');
        game?.act({ kind: 'roll', ...(use && { use }) });
      },
      'primary',
    );
    start.disabled = walk !== null && readyWalk() === null;
    const isCalled =
      task.kind === 'chooseSpot' && task.spots.some(({ calls }) => calls);
    const hasStory =
      task.kind === 'chooseSpot' && task.spots.some(({ follows }) => follows);
    return [
      el(
        'p',
        { className: 'line' },
        walk?.card === 'aim'
          ? 'どの目を出す？'
          : walk?.card === 'swap'
            ? 'だれと入れ替わる？'
            : 'さあ、サイコロを振ろう。',
      ),
      ...(items.length > 0
        ? [
            el(
              'div',
              { className: 'hand walk' },
              el('span', {}, 'アイテム'),
              ...items,
            ),
          ]
        : []),
      el(
        'div',
        { className: 'row rolling' },
        // 選ぶものがある間は、説明の代わりに並べて、1画面に収める。
        options.length > 0 &&
          el('div', { className: 'hand options' }, ...options),
        hasStory &&
          options.length === 0 &&
          el(
            'span',
            { className: 'note' },
            isCalled
              ? '★は「あの日の続き」。いちばん古い思い出へは、必ず行ける'
              : '★は「あの日の続き」。通るときに、止まれる',
          ),
        start,
      ),
    ];
  };

  /** 出た目の分だけ、1マスずつ進む。仕様033。 */
  const walkBody = (view: MatchView, here: Walk): HTMLElement[] => {
    const stop = here.canStop
      ? stopsOf(view, lifeCatalog).find(({ square }) => square === here.at)
      : undefined;
    steer = (arrow) => moveBy(view, here, arrow)?.();
    const pad = ARROWS.map((arrow) => {
      const move = moveBy(view, here, arrow);
      const item = button(arrow, () => move?.(), 'step');
      item.setAttribute('aria-label', ARROW_NAMES[arrow]);
      item.disabled = move === null;
      return item;
    });
    const go = () => {
      putDown();
      game?.act({ kind: 'go', square: here.at });
    };
    return [
      el(
        'p',
        { className: 'line' },
        here.left === 0
          ? 'ここに止まる？'
          : trail.length === 0
            ? `${here.left}が出た！ 光るマスまで、矢印で進もう。`
            : `あと${here.left}マス。`,
      ),
      ...(stop ? [stopCard(view, stop)] : []),
      el(
        'div',
        { className: 'row steps' },
        trail.length > 0 && button('1マス戻る', stepBack),
        ...(stop ? [button('ここに止まる', go, 'primary')] : []),
      ),
      el('div', { className: 'pad' }, ...pad),
    ];
  };

  /** 相手を選び終えたアイテムだけを、一緒に出す。 */
  const heldPlay = (): { play?: Play } =>
    hold && (!isForOther(hold.card) || hold.to !== undefined)
      ? { play: hold }
      : {};
  const putDown = () => {
    selected = null;
    trail = [];
    hold = null;
    walk = null;
  };

  /** 道を選んだ後に、堅実に進むか、全力で挑むかを決める。仕様023。 */
  const effortBody = (
    view: MatchView,
    choice: Choice,
    isFamily: boolean,
  ): HTMLElement[] => {
    const decide = (effort: Effort) => {
      const extras = { effort, ...heldPlay() };
      putDown();
      game?.act({ kind: 'choose', choiceId: choice.id, ...extras });
    };
    const isGood =
      choice.helpfulSkill && view.me.skills[choice.helpfulSkill] > 0;
    const isWaiting =
      hold !== null && isForOther(hold.card) && hold.to === undefined;
    return [
      handRow(view, isFamily ? view.others.map(({ id }) => id) : []),
      el(
        'div',
        { className: 'choices efforts' },
        card(
          choice.label,
          'ここを押すと、選び直せる',
          () => {
            putDown();
            render();
          },
          { active: true, sways: swaysOf(choice) },
        ),
        card(
          EFFORTS.steady,
          isWaiting ? 'アイテムの相手を選んでください' : '失敗しない',
          () => decide('steady'),
          { disabled: isWaiting },
        ),
        card(
          EFFORTS.all,
          isWaiting
            ? 'アイテムの相手を選んでください'
            : `${view.age === 65 ? '最後の大勝負！ ' : ''}成功なら大きく上がり、失敗なら下がる${isGood ? '。得意が生きて、成功しやすい' : ''}`,
          () => decide('all'),
          { disabled: isWaiting },
        ),
      ),
    ];
  };

  /** 札に出す短い説明。子どもは向かう場所、大人は給料。多いときは、給料の額だけにする。 */
  const pathNote = (id: string, isCrowded: boolean): string => {
    const dream = lifeCatalog.dreams.find((each) => each.id === id);
    if (dream) {
      const { payNote } = dream;
      return `給料: ${isCrowded ? payNote.replace(/。.*/, '') : payNote}`;
    }
    const places = lifeCatalog.directions.find(
      ({ skill }) => skill === id,
    )?.places;
    return (places ?? []).map((place) => PLACE_NAMES[place]).join('、');
  };

  const taskBody = (view: MatchView, task: Task): HTMLElement[] => {
    const current = game;
    if (!current) return [];
    switch (task.kind) {
      case 'choosePath': {
        const family = lifeCatalog.families.find(
          ({ id }) => id === view.familyId,
        );
        const isFirst = view.me.path === null;
        const isBranching = !isFirst && task.current === null;
        const isAdult = view.age >= BRANCHING;
        const picked = task.options.find((id) => id === selected);
        const decide = (goal: string) =>
          current.act({ kind: 'choosePath', goal });
        const { current: now } = task;
        return [
          ...(isFirst
            ? [
                el(
                  'h2',
                  {},
                  `${family?.name ?? ''}に、${BIRTHS[view.order.length]?.[0] ?? ''}が生まれた`,
                ),
                el('p', {}, family?.introduction ?? ''),
              ]
            : []),
          el(
            'p',
            { className: 'line' },
            isFirst
              ? 'どんな道へ、歩き出そう？'
              : isBranching
                ? '18歳。どの夢を、追いかける？'
                : `${view.age}歳。進路は、どうする？`,
          ),
          el(
            'p',
            { className: 'note' },
            picked && picked !== now
              ? pathCard(picked).note
              : isFirst || isBranching
                ? '選んだ進路の目的地が、地図に立つ。'
                : isAdult
                  ? '夢を変えると、★が1つ減る。'
                  : '進路を変えても、★はそのまま。',
          ),
          el(
            'div',
            { className: 'choices paths' },
            ...(now === null
              ? []
              : [
                  card(
                    `今のまま、${pathCard(now).name}`,
                    'このまま進む',
                    () => {
                      selected = null;
                      decide(now);
                    },
                    { active: picked === undefined },
                  ),
                ]),
            ...task.options
              .filter((id) => id !== now)
              .map((id) =>
                confirmable(
                  id,
                  pathCard(id).name,
                  pathNote(id, task.options.length > 5),
                  () => decide(id),
                ),
              ),
          ),
        ];
      }
      case 'chooseSpot': {
        const walk = myWalk(view);
        return walk ? walkBody(view, walk) : rollBody(view);
      }
      case 'chooseScene': {
        const scene = findScene(lifeCatalog, task.sceneId);
        const shared = usesSupport(scene);
        const picked = scene.choices.find(({ id }) => id === selected);
        return [
          el('p', { className: 'line' }, scripts[scene.id]?.ask ?? scene.title),
          ...(picked ? effortBody(view, picked, scene.family === true) : []),
          ...(shared && !picked
            ? [
                el(
                  'p',
                  { className: 'support power' },
                  `家の力: あと${view.support}人分`,
                ),
              ]
            : []),
          ...(picked
            ? []
            : [
                el(
                  'div',
                  { className: 'choices' },
                  ...scene.choices.map((choice) =>
                    card(
                      choice.label,
                      choiceNote(choice, view.me, view.support),
                      () => {
                        selected = choice.id;
                        render();
                      },
                      {
                        disabled: !isAvailable(choice, view.me, view.support),
                        sways: swaysOf(choice),
                      },
                    ),
                  ),
                ),
              ]),
        ];
      }
      case 'read': {
        const scene = findScene(lifeCatalog, task.sceneId);
        const guess = (choiceId: string | null) => {
          const extras = heldPlay();
          putDown();
          current.act({ kind: 'read', choiceId, ...extras });
        };
        return [
          el(
            'p',
            { className: 'line' },
            `${nameOf(view, task.sibling)}は、どれを選ぶと思う？ 当たると、仲が深まる。`,
          ),
          handRow(
            view,
            [task.sibling],
            button('読まずに見守る', () => guess(null), 'pass'),
          ),
          el(
            'div',
            { className: 'choices guesses' },
            ...scene.choices.map((choice) =>
              card(choice.label, '', () => guess(choice.id), {
                sways: swaysOf(choice),
              }),
            ),
          ),
        ];
      }
      case 'love': {
        const outlook = loveOutlookOf(
          loveProspect(view.me, view.records, lifeCatalog),
        );
        return [
          ...loveStory(view, task.rivals),
          el(
            'div',
            { className: 'choices' },
            ...task.options.map((choice) =>
              confirmable(
                choice,
                LOVE_CHOICES[choice].label,
                choice === 'confess'
                  ? LOVE_OUTLOOKS[outlook]
                  : LOVE_CHOICES[choice].hint,
                () => current.act({ kind: 'love', choice }),
              ),
            ),
          ),
        ];
      }
      case 'cheerLove':
        return [
          el(
            'p',
            { className: 'line' },
            'きょうだいが、告白しようとしている！',
          ),
          el(
            'div',
            { className: 'choices' },
            ...task.confessors.map((id) => {
              const bond = view.others.find((other) => other.id === id)?.bond;
              const name = bond ? characterOf(bond.character).name : '';
              return card(
                `${nameOf(view, id)}を応援する`,
                `${name}への告白がうまくいきやすくなり、きょうだい仲も深まる`,
                () => current.act({ kind: 'cheerLove', for: id }),
              );
            }),
            card('見守る', '何もしない', () =>
              current.act({ kind: 'cheerLove', for: null }),
            ),
          ),
        ];
      case 'upheaval': {
        const event = upheavalOf(task.upheavalId);
        const side = (id: 'join' | 'slip') => {
          const item = confirmable(id, SIDE_NAMES[id], event[id], () =>
            current.act({ kind: 'side', side: id }),
          );
          const { success, failure } = stakesOf(event.pillar, id);
          item.append(
            stakeRow('うまくいくと', success),
            stakeRow('足りないと', failure),
          );
          return item;
        };
        return [
          el('p', { className: 'line' }, event.story),
          el(
            'p',
            { className: 'note' },
            `${task.needed}人以上が力を合わせれば、うまくいく。答えは、まだだれにも見えない。`,
          ),
          el('div', { className: 'choices sides' }, side('join'), side('slip')),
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
      case 'askForHelp': {
        const { trouble, pillar, spare, candidates } = task;
        const back = PILLAR_NAMES[pillar];
        return [
          el('h2', {}, `${back}のピンチ！`),
          el('p', {}, `${trouble}。だれかに頼ろうか。`),
          el(
            'div',
            { className: 'choices' },
            ...candidates.map(({ id, owesMe }) =>
              confirmable(
                id,
                `${nameOf(view, id)}に頼る`,
                owesMe
                  ? `${back}▲▲。昔の恩を、返してくれるかも`
                  : `${back}▲▲。恩が残るが、断られるかも`,
                () => current.act({ kind: 'askForHelp', to: id }),
              ),
            ),
            ...(spare
              ? [
                  confirmable(
                    'alone',
                    '自分で立て直す',
                    `${back}▲▲。代わりに${PILLAR_NAMES[spare]}▼`,
                    () => current.act({ kind: 'standAlone' }),
                  ),
                ]
              : []),
            confirmable(
              'accept',
              '受け入れる',
              `何も失わず、少しだけ立ち直る。${back}▲`,
              () => current.act({ kind: 'askForHelp', to: null }),
            ),
          ),
        ];
      }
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
          el('p', { className: 'line' }, waitingLine(view)),
          ...(view.revealed.length > 0 ? [revealedList(view)] : []),
        ];
    }
  };

  const waitingLine = (view: MatchView) => {
    const { inTrouble } = view;
    if (inTrouble.length > 0) {
      const names = inTrouble.map((id) => nameOf(view, id)).join('と');
      return inTrouble.includes(view.me.id)
        ? 'きょうだいの答えを、待っている……。'
        : `${names}は、どう立ち直るか、考えている……。`;
    }
    if (view.onMap) {
      const { roll } = view.board;
      const name = nameOf(view, view.onMap);
      return roll
        ? `${name}は、${roll}を出した！ どっちへ進むのかな。`
        : `${name}が、サイコロを振ろうとしている。`;
    }
    if (view.turn) {
      return `${nameOf(view, view.turn.sibling)}が、考えている……。`;
    }
    return 'ほかの人を待っています。みんなが決めると、いっせいに公開されます。';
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

  const recordLine = (view: MatchView, record: LifeRecord): string =>
    describeRecord(record, (id) => nameOf(view, id));

  /** 今の見せ場を終えて、次へ進む。 */
  const finish = (beat: Beat) => {
    progress = finishBeat(progress, beat);
    lineAt = 0;
    putDown();
    save();
    render();
  };

  const showYears = (
    { stage, talk, place, year }: Shell,
    view: MatchView,
    beat: Extract<Beat, { kind: 'years' }>,
  ) => {
    const everyone = view.order;
    const years = yearsBetween(beat.from, beat.to);
    const total = years.reduce(
      (sum, { milliseconds }) => sum + milliseconds,
      0,
    );
    const done = () => {
      year.hidden = true;
      finish(beat);
    };
    const paint = (age: number, season: Season) => {
      const cast = {
        ...castOf(view, null),
        age: MILESTONES.findLast((each) => each <= age) ?? 5,
      };
      stage.show(
        {
          place: 'living-room',
          season,
          night: false,
          actors: lineUp(cast, everyone),
          prop: null,
        },
        `${age}歳のきょうだい`,
      );
      year.textContent = `${age}歳`;
    };
    place.textContent = '';
    year.hidden = false;
    sound.play('years');
    const go = button('次へ', done, 'primary');
    talk.replaceChildren(
      el(
        'p',
        { className: 'line' },
        beat.from === 0
          ? 'きょうだいは、毎日いっしょに大きくなった。'
          : `あれから、${beat.to - beat.from}年がたった。`,
      ),
      ...(view.trend && view.age === beat.to
        ? [
            el(
              'p',
              { className: 'thanks' },
              `時代の追い風！ この節目は、${PILLAR_NAMES[view.trend]}が伸びやすい。`,
            ),
          ]
        : []),
      ...(beat.to === 65
        ? [
            el(
              'p',
              {},
              '最後の大勝負。全力の成功も失敗も、今までより大きく動く。',
            ),
          ]
        : []),
      el('div', { className: 'row' }, go),
    );
    go.focus();
    if (display.isCalm()) {
      paint(beat.to, 'spring');
      if (game?.friends) later(done, CALM_TIME);
      return;
    }
    paint(beat.from, 'spring');
    for (let time = 0; time < total; time += SEASON_TIME) {
      later(() => {
        const passed = years.filter(
          (_, i) => (i + 1) * (years[0]?.milliseconds ?? 0) <= time,
        ).length;
        const age = beat.from + passed;
        paint(age, SEASONS[Math.floor(time / SEASON_TIME) % 4] ?? 'spring');
      }, time);
    }
    later(() => {
      paint(beat.to, 'spring');
      stage.hop(...everyone);
    }, total);
    later(done, total + (view.trend ? 2600 : 1100));
  };

  const showTalk = (
    parts: Shell,
    view: MatchView,
    beat: Extract<Beat, { kind: 'talk' }>,
  ) => {
    const script = scripts[beat.sceneId];
    const line = script?.lines[lineAt];
    if (!script || !line) {
      finish(beat);
      return;
    }
    const cast = castOf(view, beat.owner);
    const setting = settingAt(beat.sceneId, script, lineAt, cast);
    const who = line.who ? speakerOf(line.who, cast) : null;
    parts.place.textContent = `${ageNow()}歳 ${script.when}`;
    parts.stage.show(setting, script.when);
    if (line.cue) sound.play(line.cue);
    if (line.cue === 'enter' && who) parts.stage.enter(who.key);
    else if (line.cue) {
      parts.stage.hop(
        ...setting.actors.flatMap(({ key, bubble }) => (bubble ? [key] : [])),
      );
    }
    const canSkip =
      !game?.friends && beat.owner !== null && beat.owner !== view.me.id;
    tellLine(
      parts,
      who?.avatar ?? null,
      line.text,
      (isTyping) =>
        pager(
          view,
          beat,
          lineAt + 1,
          () => {
            lineAt += 1;
            render();
          },
          isTyping,
        ),
      canSkip &&
        button(
          '結果まで飛ばす',
          () => {
            // 話を飛ばす人には、何を選ぶかを読むかどうかも聞かない。
            if (view.task.kind === 'read')
              game?.act({ kind: 'read', choiceId: null });
            finish(beat);
          },
          'skip',
        ),
    );
  };

  const familyScript = (view: MatchView, index: number | undefined) => {
    const record = view.records[index ?? -1];
    return record?.type === 'chose' || record?.type === 'recovered'
      ? scripts[record.sceneId]
      : undefined;
  };

  /** 1人を真ん中に立たせて、その後の季節を見せる。 */
  const spotlight = (
    view: MatchView,
    id: SiblingId,
    script: (typeof scripts)[string] | undefined,
    mood: 'good' | 'soso' | 'bad',
  ): Setting => {
    const [actor] = lineUp(castOf(view, null), [id]);
    const place = script?.place ?? 'living-room';
    const seated = place === 'shopping-street' ? '立つ' : '座る';
    return {
      place,
      season: laterSeason(script?.season ?? 'winter'),
      night: false,
      prop: null,
      actors: actor
        ? [
            {
              ...actor,
              pose: mood === 'good' ? '喜ぶ' : seated,
              bubble: mood === 'good' ? '♪' : mood === 'bad' ? '…' : '',
            },
          ]
        : [],
    };
  };

  /** 自分の結果で、何が変わったか。 */
  const changeList = (view: MatchView, record: LifeRecord | undefined) => {
    const changes = record ? changesOf(record, view.me.id) : [];
    return (
      changes.length > 0 &&
      el(
        'ul',
        { className: 'changes', ariaLabel: 'あなたに起きた変化' },
        ...changes.map(({ text, direction }) =>
          el('li', { className: direction }, text),
        ),
      )
    );
  };

  /** 全力、アイテム、読みが、結果にどう効いたか。 */
  const deedList = (view: MatchView, record: LifeRecord | undefined) => {
    const deeds =
      record?.type === 'chose'
        ? deedsOf(record, view.me.id, (id) =>
            id === view.me.id ? 'あなた' : nameOf(view, id),
          )
        : [];
    return (
      deeds.length > 0 &&
      el(
        'ul',
        { className: 'deeds', ariaLabel: '全力、アイテム、読みの結果' },
        ...deeds.map(({ text, direction }) =>
          el('li', { className: direction }, text),
        ),
      )
    );
  };

  /** 結果を見せる前に、円の上で針を回す。押すと飛ばせる。仕様023。 */
  const spinFirst = (
    parts: Shell,
    view: MatchView,
    index: number,
    slices: readonly WheelPart[],
    landed: string,
    notes: readonly HTMLElement[],
    open: () => void,
  ) => {
    const record = view.records[index];
    if (!record) return;
    const { sibling } = record;
    const { element, spin, finish } = createWheel(slices, landed, later, () => {
      spun.add(index);
      skipText = null;
      open();
      paintSize(parts);
    });
    wheel?.remove();
    wheel = element;
    parts.stage.canvas.after(element);
    const waiting = spotlight(view, sibling, familyScript(view, index), 'soso');
    parts.place.textContent = '全力で挑んだ結果';
    parts.stage.show(
      {
        ...waiting,
        actors: waiting.actors.map((actor) => ({ ...actor, bubble: '…' })),
      },
      '結果を待っている',
    );
    sound.play('suspense');
    if (display.isCalm()) {
      finish();
      return;
    }
    const see = button('結果を見る', finish, 'primary');
    parts.talk.replaceChildren(
      nameTag(avatarOf(sibling)),
      el('p', { className: 'line' }, 'さあ、どうなる……？'),
      ...notes,
      el('div', { className: 'row' }, see),
    );
    see.focus();
    skipText = finish;
    spin();
  };

  /** 全力で挑んだ結果なら、先に円を見せる。見せるものがあれば、trueを返す。 */
  const spinAllOut = (
    parts: Shell,
    view: MatchView,
    index: number,
    open: () => void,
  ) => {
    const record = view.records[index];
    if (record?.type !== 'chose' || !record.wheel || spun.has(index))
      return false;
    const { slices, landed } = record.wheel;
    spinFirst(
      parts,
      view,
      index,
      slices.map(({ kind, share }) => ({ ...SLICES[kind], share })),
      SLICES[landed].name,
      [],
      open,
    );
    return true;
  };

  const showResult = (
    parts: Shell,
    view: MatchView,
    beat: Extract<Beat, { kind: 'result' }>,
  ) => {
    const last = beat.records.at(-1) ?? 0;
    const record = view.records[last];
    if (record?.type !== 'chose') return;
    if (spinAllOut(parts, view, last, () => showResult(parts, view, beat)))
      return;
    sound.play(MOOD_SOUNDS[record.tone]);
    const { sibling } = record;
    const gave = beat.records.length > 1 && view.records[beat.records[0] ?? 0];
    const thanks = view.records.flatMap((other) =>
      other.type === 'yielded' &&
      other.milestone === record.milestone &&
      other.to.includes(sibling)
        ? [nameOf(view, other.sibling)]
        : [],
    );
    parts.place.textContent = 'それから、しばらくして';
    parts.stage.show(
      spotlight(view, sibling, familyScript(view, last), record.tone),
      `${nameOf(view, sibling)}のその後`,
    );
    parts.stage.hop(sibling);
    tellLine(
      parts,
      avatarOf(sibling),
      record.text,
      (isTyping) => pager(view, beat, 1, () => finish(beat), isTyping),
      changeList(view, record),
      deedList(view, record),
      gave ? el('p', { className: 'note' }, recordLine(view, gave)) : false,
      record.support === 'missed' &&
        el(
          'p',
          { className: 'note' },
          `望みはかなわず、別の道『${record.path}』へ進んだ。`,
        ),
      thanks.length > 0 &&
        el('p', { className: 'thanks' }, `${thanks.join('と')}のおかげ。`),
    );
  };

  const topicOf = (name: string) => {
    const topic = TOPICS.find((each) => each.name === name);
    if (!topic) throw new Error(`題材がありません: ${name}`);
    return topic;
  };

  const scoreText = (name: string, score: number) => {
    if (score === NO_RECORD) return '時間切れ';
    const seconds = (-score / 1000).toFixed(2);
    return {
      memory: `3問中 ${score}問 正解`,
      find: `${seconds}秒で 見つけた`,
      stop: `ずれ ${seconds}秒`,
    }[topicOf(name).kind];
  };

  /** 居間に、きょうだいがそろっている。 */
  const gathering = (
    view: MatchView,
    ids: readonly SiblingId[],
    winner?: SiblingId,
  ): Setting => ({
    place: 'living-room',
    season: 'summer',
    night: false,
    prop: null,
    actors: lineUp(castOf(view, null), ids).map((actor) => ({
      ...actor,
      ...(actor.key === winner && { pose: '喜ぶ' as const, bubble: '♪' }),
    })),
  });

  const characterOf = (id: string) => {
    const character = lifeCatalog.characters.find((each) => each.id === id);
    if (!character) throw new Error(`恋の相手がいません: ${id}`);
    return character;
  };

  /** きょうだいのひとりと、恋の相手が並ぶ。 */
  const couple = (
    view: MatchView,
    id: SiblingId,
    character: string,
    mood: 'good' | 'soso' | 'bad' = 'soso',
  ): Setting => {
    const { place, name } = characterOf(character);
    const looks = view.order.map(avatarOf);
    const pose: Actor['pose'] = mood === 'good' ? '喜ぶ' : '立つ';
    const bubbles = { good: '♪', soso: '', bad: '…' } as const;
    const actors = lineUp(castOf(view, null), [id], 1).map((actor) => ({
      ...actor,
      pose,
      bubble: bubbles[mood],
    }));
    return {
      // 15歳は、まだ会社にいない。
      place: ageNow() === 15 && place === 'office' ? 'shopping-street' : place,
      season: 'spring',
      night: false,
      prop: null,
      actors: [
        ...actors.map((actor) => ({
          ...actor,
          x: 78,
          front: true as const,
        })),
        {
          key: character,
          avatar: characterAvatar(character, name, looks),
          age: ageNow(),
          pose,
          x: 118,
          front: true,
          bubble: mood === 'good' ? '♪' : '',
          dim: false,
        },
      ],
    };
  };

  const showLove = (
    parts: Shell,
    view: MatchView,
    record: Extract<LifeRecord, { type: 'loved' }>,
    page: Page,
  ) => {
    const { sibling, character, choice, refused } = record;
    const isBig = choice === 'confess' || choice === 'marry';
    const mood = refused ? 'bad' : isBig ? 'good' : 'soso';
    const cheers = record.cheeredBy.map((id) => nameOf(view, id)).join('と');
    const { name } = characterOf(character);
    const title =
      choice === 'marry'
        ? `${nameOf(view, sibling)}と${name}が、結婚した！`
        : choice === 'confess'
          ? refused
            ? `${nameOf(view, sibling)}の告白は、届かなかった……`
            : `${nameOf(view, sibling)}と${name}が、恋人になった！`
          : '';
    parts.place.textContent = `${ageNow()}歳 恋のゆくえ`;
    if (isBig) sound.play(refused ? 'worry' : 'love');
    parts.stage.show(couple(view, sibling, character, mood), title || name);
    parts.stage.hop(sibling, ...(mood === 'good' ? [character] : []));
    tellLine(
      parts,
      avatarOf(sibling),
      record.text,
      page,
      title !== '' &&
        el('p', { className: `turned ${refused ? 'worse' : 'better'}` }, title),
      cheers !== '' &&
        el(
          'p',
          { className: 'thanks' },
          `${cheers}が応援した。きょうだい仲が深まった。`,
        ),
    );
  };

  const showLoves = (
    parts: Shell,
    view: MatchView,
    beat: Extract<Beat, { kind: 'loves' }>,
  ) => {
    const records = beat.records.flatMap((i) => {
      const record = view.records[i];
      return record?.type === 'loved' ? [record] : [];
    });
    const ids = records.map(({ sibling }) => sibling);
    parts.place.textContent = `${ageNow()}歳 きょうだいの恋`;
    parts.stage.show(gathering(view, ids), 'きょうだいの恋');
    parts.stage.hop(...ids);
    const controls = pager(view, beat, 1, () => finish(beat));
    parts.talk.replaceChildren(
      el(
        'ul',
        { className: 'revealed' },
        ...records.map((record) =>
          el(
            'li',
            { className: 'love' },
            nameTag(avatarOf(record.sibling)),
            el('span', {}, record.text),
          ),
        ),
      ),
      el('div', { className: 'row' }, controls.control),
    );
    controls.listen();
    controls.start();
    controls.focus();
  };

  /** 恋の場面で、選ぶ前に伝えること。 */
  const loveStory = (view: MatchView, rivals: readonly SiblingId[]) => {
    const { bond } = view.me;
    if (!bond) return [];
    const { name, meet } = characterOf(bond.character);
    const value = knownValue(bond, lifeCatalog);
    const line =
      bond.stage === 'married'
        ? `${name}との暮らしが続いている。今は、何を大事にする？`
        : bond.stage === 'lover'
          ? `${name}と恋人になって、しばらくたった。これから、どうする？`
          : bond.closeness === 0
            ? meet
            : `${name}と過ごす時間が、ふえている。どうする？`;
    return [
      el('p', { className: 'line' }, line),
      ...(value
        ? [el('p', {}, `${name}が大事にしているもの: ${VALUE_NAMES[value]}`)]
        : []),
      ...(rivals.length > 0 && bond.stage === 'met'
        ? [
            el(
              'p',
              { className: 'support' },
              `${rivals.map((id) => nameOf(view, id)).join('と')}も、${name}のことが気になっている。`,
            ),
          ]
        : []),
    ];
  };

  const showRanking = (
    parts: Shell,
    view: MatchView,
    record: Extract<LifeRecord, { type: 'contested' }>,
    page: Page,
  ) => {
    const { ranking, topic, occasion } = record;
    const ids = ranking.map(({ id }) => id);
    parts.place.textContent = `${ageNow()}歳 ${topic}`;
    parts.stage.show(gathering(view, ids, ids[0]), `${topic}の順位`);
    sound.play('win');
    parts.stage.hop(ids[0] ?? '');
    const controls = page();
    const nodes = [
      el(
        'p',
        { className: 'line' },
        `${nameOf(view, ids[0] ?? '')}が、${occasion === 'showdown' ? '勝負に勝った！' : '1番！'}`,
      ),
      el(
        'ol',
        { className: 'revealed ranking' },
        ...ranking.map(({ id, score, replayScore }, place) => {
          const { siblings, freeTime } = eventReward(
            place,
            ranking.length,
            record.milestone,
          );
          const rewards = [
            siblings && `${PILLAR_NAMES.siblings}が上がった`,
            freeTime && `${PILLAR_NAMES.freeTime}が上がった`,
          ].filter(Boolean);
          return el(
            'li',
            {},
            el('b', {}, `${place + 1}位`),
            nameTag(avatarOf(id)),
            el(
              'span',
              {},
              scoreText(topic, score),
              replayScore !== undefined &&
                el(
                  'small',
                  { className: 'replay-score' },
                  '再挑戦 ' + scoreText(topic, replayScore),
                ),
            ),
            occasion === 'family' &&
              rewards.length > 0 &&
              el('small', { className: 'thanks' }, rewards.join('・')),
          );
        }),
      ),
      el('div', { className: 'row' }, controls.control),
    ];
    controls.listen();
    ask(parts, `ranking:${view.records.indexOf(record)}`, nodes, () => {
      controls.start();
      controls.focus();
    });
  };

  /** 大事件の、全員の答えと結果。仕様030。 */
  const showUpheaval = (
    parts: Shell,
    view: MatchView,
    record: Extract<LifeRecord, { type: 'upheaval' }>,
    page: Page,
  ) => {
    const { sides, succeeded, upheavalId } = record;
    const event = upheavalOf(upheavalId);
    const joined = view.order.filter((id) => sides[id] === 'join');
    parts.place.textContent = `${ageNow()}歳 ${event.title}`;
    parts.stage.show(
      {
        ...gathering(view, view.order),
        place: event.place,
        actors: lineUp(castOf(view, null), view.order).map((actor) => ({
          ...actor,
          ...(succeeded && { pose: '喜ぶ' as const }),
          bubble: succeeded ? '♪' : '…',
        })),
      },
      event.title,
    );
    sound.play(succeeded ? 'better' : 'worse');
    parts.stage.hop(...(succeeded ? view.order : []));
    const controls = page();
    const nodes = [
      el(
        'p',
        { className: 'line' },
        `力を合わせたのは、${joined.length}人。${succeeded ? 'うまくいった！' : '人手が足りなかった……'}`,
      ),
      el('p', {}, succeeded ? event.success : event.failure),
      el(
        'ul',
        { className: 'revealed sides' },
        ...view.order.map((id) =>
          el(
            'li',
            {},
            nameTag(avatarOf(id)),
            el(
              'b',
              { className: sides[id] === 'slip' ? 'slip' : '' },
              sides[id] === 'slip' ? '抜け駆けした' : '力を合わせた',
            ),
          ),
        ),
      ),
      ...[changeList(view, record)].filter((node) => node !== false),
      el('div', { className: 'row' }, controls.control),
    ];
    controls.listen();
    ask(parts, `upheaval:${view.records.indexOf(record)}`, nodes, () => {
      controls.start();
      controls.focus();
    });
  };

  /** 節目の終わりに、順位と、追い抜いたことを見せる。仕様029。 */
  const showStanding = (
    parts: Shell,
    view: MatchView,
    beat: Extract<Beat, { kind: 'standing' }>,
  ) => {
    const news = announceStandings(view, beat.age, (id) => nameOf(view, id));
    if (!news) return;
    const { headline, rows } = news;
    const leaders = rows.flatMap(({ id, rank }) => (rank === 1 ? [id] : []));
    const setting = gathering(view, view.order);
    parts.place.textContent = `${beat.age}歳の終わり 途中の順位`;
    parts.stage.show(
      {
        ...setting,
        actors: setting.actors.map((actor) => ({
          ...actor,
          ...(leaders.includes(actor.key) && {
            pose: '喜ぶ' as const,
            bubble: '♪',
          }),
        })),
      },
      headline,
    );
    parts.stage.hop(...leaders);
    sound.play(leaders.length > 0 ? 'win' : 'item');
    const most = Math.max(1, ...rows.map(({ points }) => points));
    const controls = pager(view, beat, 1, () => finish(beat));
    const nodes = [
      el('p', { className: 'line' }, headline),
      el(
        'ol',
        { className: 'revealed standings' },
        ...rows.map(({ id, points, rank, gain, climbed }) => {
          const bar = el('span', { className: 'bar' }, el('i'));
          bar.style.setProperty('--share', `${(points / most) * 100}%`);
          bar.style.setProperty('--own', ownColors[avatarOf(id).own]);
          return el(
            'li',
            { className: rank === 1 ? 'first' : '' },
            el('b', {}, rank ? `${rank}位` : '同点'),
            nameTag(avatarOf(id)),
            bar,
            el('b', {}, `${points}点`),
            el(
              'small',
              { className: gain < 0 ? 'down' : 'up' },
              gain === 0 ? '±0' : signed(gain),
            ),
            el(
              'small',
              {},
              climbed > 0 ? '▲ 上がった' : climbed < 0 ? '▼ 下がった' : '',
            ),
          );
        }),
      ),
      el('div', { className: 'row' }, controls.control),
    ];
    controls.listen();
    ask(parts, `standing:${beat.age}`, nodes, () => {
      controls.start();
      controls.focus();
    });
  };

  const playContest = (
    { main }: Shell,
    contest: ContestView,
    replay: boolean,
    hurdle?: string,
  ) => {
    const overlay = el('div', { className: 'contest' });
    main.append(overlay);
    const dispose = mountMinigame(overlay, {
      topic: topicOf(contest.topic),
      replay,
      hurdle,
      random: Math.random,
      onFinish: (score) => {
        // 自分の記録を読めるように、少しだけ待つ。
        later(() => game?.act({ kind: 'play', score }), RECORD_TIME);
      },
    });
    closeContest = () => {
      dispose();
      overlay.remove();
      closeContest = () => undefined;
    };
  };

  /** 遊ぶ前に、何のためのミニゲームかを伝える。 */
  const showContest = (parts: Shell, view: MatchView, contest: ContestView) => {
    const { task } = view;
    const isMine = task.kind === 'playMinigame';
    const names = contest.players.map((id) => nameOf(view, id)).join('と');
    const { trial } = contest;
    const reason = trial
      ? `${PLACE_NAMES[trial.place]}で、進路の試練に挑む。`
      : contest.occasion === 'showdown'
        ? `${names}が、家の力をかけて勝負する。`
        : 'きょうだい全員で参加する、家族の行事。';
    const hurdle = trial && markText(contest.topic, trial.mark);
    parts.place.textContent = trial
      ? `${ageNow()}歳 ${PLACE_NAMES[trial.place]}「${trial.name}」`
      : `${ageNow()}歳 ${contest.topic}`;
    parts.stage.show(
      {
        ...gathering(view, contest.players),
        ...(trial && { place: trial.place }),
      },
      trial?.name ?? contest.topic,
    );
    parts.stage.hop(...contest.players);
    if (!isMine) {
      ask(parts, `watch:${ageNow()}:${view.records.length}:${contest.topic}`, [
        el(
          'p',
          { className: 'line' },
          trial
            ? `${names}が、「${trial.name}」に挑んでいる……`
            : `「${contest.topic}」の最中……`,
        ),
        el(
          'p',
          {},
          hurdle
            ? `ミニゲーム「${contest.topic}」。成功の条件は、${hurdle}こと。`
            : reason,
        ),
      ]);
      return;
    }
    const play = () => {
      clearTimers();
      start.disabled = true;
      playContest(parts, contest, task.replay, hurdle);
    };
    const start = button(task.replay ? 'もう1回' : '始める', play, 'primary');
    const nodes = [
      el(
        'p',
        { className: 'line' },
        task.replay
          ? '同じ記録だった！ もう1回だけ勝負。'
          : trial
            ? `「${trial.name}」に挑もう！`
            : `${contest.topic}: ${topicOf(contest.topic).description}`,
      ),
      el(
        'p',
        {},
        `${trial ? `${contest.topic}: ` : ''}${instructionOf(topicOf(contest.topic))}`,
      ),
      el(
        'p',
        { className: 'note' },
        hurdle
          ? `成功の条件: ${hurdle}（${easeText(task.trial?.ease ?? 0)}）。得意が育つと、やさしくなる。`
          : reason,
      ),
      el('div', { className: 'row' }, start),
    ];
    ask(
      parts,
      `contest:${ageNow()}:${view.records.length}:${task.replay}`,
      nodes,
      () => {
        start.focus();
        // 友達を待たせすぎないよう、押さなくても始まる。
        if (game?.friends) later(play, START_TIME);
      },
    );
  };

  const showEvent = (
    parts: Shell,
    view: MatchView,
    beat: Extract<Beat, { kind: 'event' }>,
  ) => {
    const record = view.records[beat.record];
    if (!record) return;
    const who = avatarOf(record.sibling);
    const page: Page = (isTyping) =>
      pager(view, beat, 1, () => finish(beat), isTyping);
    if (record.type === 'loved') {
      showLove(parts, view, record, page);
      return;
    }
    if (record.type === 'upheaval') {
      showUpheaval(parts, view, record, page);
      return;
    }
    if (record.type === 'contested') {
      showRanking(parts, view, record, page);
      return;
    }
    if (record.type === 'landed') {
      showLanded(parts, view, beat.record, record, page);
      return;
    }
    if (record.type === 'tried') {
      showTried(parts, view, record, page);
      return;
    }
    const pair = [
      record.sibling,
      ...('to' in record ? [record.to].flat() : []),
      ...('by' in record ? [record.by] : []),
    ].filter((id) => view.order.includes(id));
    const isRecovered = record.type === 'recovered';
    if (isRecovered) sound.play('better');
    parts.place.textContent = `${ageNow()}歳 そのあとのこと`;
    parts.stage.show(
      {
        place:
          scripts[isRecovered ? record.sceneId : '']?.place ?? 'living-room',
        season: 'winter',
        night: false,
        prop: null,
        actors: lineUp(castOf(view, null), pair).map((actor) => ({
          ...actor,
          bubble: record.type === 'refused' ? '…' : '♪',
        })),
      },
      'そのあとのこと',
    );
    parts.stage.hop(...pair);
    tellLine(
      parts,
      who,
      recordLine(view, record),
      page,
      isRecovered && el('p', { className: 'turned better' }, '立ち直った！'),
      changeList(view, record),
    );
  };

  /** 試練の結果。仕様035。 */
  const showTried = (
    parts: Shell,
    view: MatchView,
    record: Extract<LifeRecord, { type: 'tried' }>,
    page: Page,
  ) => {
    const { place, trial, topic, score, mark, succeeded, sibling } = record;
    parts.place.textContent = `${ageNow()}歳 ${PLACE_NAMES[place]}「${trial}」`;
    const setting = gathering(view, [sibling], succeeded ? sibling : undefined);
    parts.stage.show({ ...setting, place }, `「${trial}」の結果`);
    if (succeeded) parts.stage.hop(sibling);
    sound.play(succeeded ? 'win' : 'worry');
    tellLine(
      parts,
      avatarOf(sibling),
      recordLine(view, record),
      page,
      el(
        'p',
        { className: succeeded ? 'turned better' : 'turned' },
        `${succeeded ? `成功！ ${stageMarks(record.path)}` : '残念……'}（${scoreText(topic, score)}。条件は、${markText(topic, mark)}こと）`,
      ),
      changeList(view, record),
    );
  };

  /** 地図を広げて、全員のいるマスを見せる。 */
  const openTown = (
    { main, town, place }: Shell,
    view: MatchView,
    who: SiblingId,
    squares: Readonly<Record<SiblingId, number>>,
    dice: readonly number[],
    active: number | null = null,
    here: Walk | null = null,
  ) => {
    /** 番の人の、目的地。 */
    const goalOf = (id: SiblingId) => {
      const goal = destinationFrom(pathOf(view, id), squares[id] ?? HOME);
      return (
        goal && {
          ...goal,
          isArrived: !here || trail.length > 0,
          own: ownColors[avatarOf(id).own],
        }
      );
    };
    place.textContent = '';
    main.classList.add('map');
    town.show({
      squares: squaresOf(view),
      lit: here?.ends.map(({ square }) => square) ?? [],
      next: here?.next ?? [],
      trail: here ? trail : [],
      pick: (square) => {
        if (here) step(here, square);
      },
      active,
      dice,
      camera: squares[who] ?? HOME,
      goal: goalOf(who),
      walkers: view.order.map((id) => ({
        id,
        square: squares[id] ?? HOME,
        own: ownColors[avatarOf(id).own],
        flag: destinationFrom(pathOf(view, id), 0)?.square ?? null,
        face: () => face(avatarOf(id), ageNow()),
      })),
    });
  };

  /** 自分の番か、ほかの人が行き先を選んでいる間だけ、地図を広げる。 */
  const paintTown = (parts: Shell, view: MatchView) => {
    if (!view.onMap) return;
    const { squares, dice } = view.board;
    const here = myWalk(view);
    openTown(
      parts,
      view,
      view.onMap,
      here ? { ...squares, [view.me.id]: here.at } : squares,
      dice,
      here?.left === 0 ? here.at : null,
      here,
    );
  };

  /** 進んで、止まったところ。仕様032。 */
  const showLanded = (
    parts: Shell,
    view: MatchView,
    index: number,
    record: Extract<LifeRecord, { type: 'landed' }>,
    page: Page,
  ) => {
    const { square, roll, card, lucky, sibling } = record;
    openTown(
      parts,
      view,
      sibling,
      whereabouts(view, index),
      roll > 6 || record.used?.card === 'twin' ? [] : [roll],
      square,
    );
    sound.play(lucky === false ? 'surprise' : 'better');
    tellLine(
      parts,
      avatarOf(sibling),
      recordLine(view, record),
      page,
      card
        ? el(
            'p',
            { className: 'turned better' },
            `「${CARD_TEXTS[card].name}」をもらった！ ${CARD_TEXTS[card].hint}`,
          )
        : false,
      changeList(view, record),
    );
  };

  const showNow = (parts: Shell, view: MatchView) => {
    const { task } = view;
    if (view.contest) {
      showContest(parts, view, view.contest);
      return;
    }
    const sceneId =
      task.kind === 'chooseScene' ? task.sceneId : (view.turn?.sceneId ?? null);
    const script = sceneId ? scripts[sceneId] : undefined;
    if (view.upheavalId) {
      const event = upheavalOf(view.upheavalId);
      parts.place.textContent = `${ageNow()}歳 大事件！`;
      parts.stage.show(
        {
          ...gathering(view, view.order),
          place: event.place,
          actors: lineUp(castOf(view, null), view.order).map((actor) => ({
            ...actor,
            bubble: '!',
          })),
        },
        event.title,
      );
      announceUpheaval(parts, event.title);
    } else if (task.kind === 'love' && view.me.bond) {
      const { character } = view.me.bond;
      parts.place.textContent = `${ageNow()}歳 ${characterOf(character).name}とのこと`;
      parts.stage.show(couple(view, view.me.id, character), '恋の場面');
    } else if (task.kind === 'askForHelp') {
      const mine = view.records.findLastIndex(
        ({ type, sibling }) => type === 'chose' && sibling === view.me.id,
      );
      parts.place.textContent = `${ageNow()}歳 ピンチ！`;
      parts.stage.show(
        spotlight(view, view.me.id, familyScript(view, mine), 'bad'),
        'ピンチの場面',
      );
    } else if (task.kind === 'cheerLove') {
      parts.place.textContent = `${ageNow()}歳 恋のゆくえ`;
      parts.stage.show(gathering(view, task.confessors), '告白の前');
      parts.stage.hop(...task.confessors);
    } else if (progress.age === 0) {
      parts.place.textContent = '誕生';
      parts.stage.show(
        {
          place: 'living-room',
          season: 'spring',
          night: false,
          actors: lineUp(castOf(view, null), view.order),
          prop: null,
        },
        '家の居間にいる、きょうだい',
      );
    } else if (sceneId && script) {
      const owner = view.turn?.sibling ?? null;
      const last = script.lines.length - 1;
      const setting = settingAt(sceneId, script, last, castOf(view, owner));
      const asked = owner ?? view.me.id;
      parts.place.textContent = `${ageNow()}歳 ${script.when}`;
      parts.stage.show(
        {
          ...setting,
          actors: setting.actors.map((actor) => ({
            ...actor,
            bubble: actor.key === asked ? '…' : '',
            dim: actor.key !== asked,
          })),
        },
        script.when,
      );
    } else if (task.kind === 'choosePath') {
      parts.place.textContent = `${ageNow()}歳 節目の始まり`;
      parts.stage.show(
        {
          place: 'living-room',
          season: 'spring',
          night: false,
          actors: lineUp(castOf(view, null), view.order),
          prop: null,
        },
        '家の居間にいる、きょうだい',
      );
    }
    paintTown(parts, view);
    const isMine = !['wait', 'read', 'love', 'cheerLove', 'upheaval'].includes(
      task.kind,
    );
    const speaker = isMine
      ? view.me.id
      : (view.onMap ?? view.turn?.sibling ?? view.inTrouble[0]);
    ask(
      parts,
      JSON.stringify([
        ageNow(),
        task,
        view.turn,
        view.onMap,
        view.board.roll,
        view.inTrouble,
      ]),
      [
        ...(speaker && progress.age > 0 ? [nameTag(avatarOf(speaker))] : []),
        ...taskBody(view, task),
      ],
    );
    if (selected) {
      parts.stage.hop(view.me.id);
      parts.main.querySelector<HTMLElement>('.choice.active')?.focus();
    }
  };

  /** 読む場面では絵を、選ぶ場面と一覧では下の欄を大きくする。 */
  const paintSize = ({ main, talk }: Shell) => {
    main.classList.toggle(
      'reading',
      !talk.querySelector('.choices, .revealed, .deeds'),
    );
    // 知らせることが多くて収まらないときは、文章の場所を広げる。
    if (talk.scrollHeight > talk.clientHeight) main.classList.remove('reading');
  };

  const showBeat = (parts: Shell, view: MatchView, beat: Beat) => {
    switch (beat.kind) {
      case 'years':
        showYears(parts, view, beat);
        break;
      case 'standing':
        showStanding(parts, view, beat);
        break;
      case 'talk':
        showTalk(parts, view, beat);
        break;
      case 'reveal': {
        const chosen = beat.records.flatMap((i) => {
          const record = view.records[i];
          return record?.type === 'chose' ? [record] : [];
        });
        sound.play('reveal');
        parts.stage.hop(...view.order);
        const controls = pager(view, beat, 1, () => finish(beat));
        const nodes = [
          el('p', { className: 'line' }, 'みんなの答えが、出そろった。'),
          el(
            'ul',
            { className: 'revealed' },
            ...chosen.map((record) =>
              el(
                'li',
                {},
                nameTag(avatarOf(record.sibling)),
                ` ${choiceLabel(record)}`,
              ),
            ),
          ),
          el('div', { className: 'row' }, controls.control),
        ];
        controls.listen();
        ask(parts, `reveal:${beat.records.join()}`, nodes, () => {
          controls.start();
          controls.focus();
        });
        break;
      }
      case 'answer': {
        const record = view.records[beat.record];
        if (record?.type !== 'chose') return;
        parts.stage.hop(record.sibling);
        tellLine(
          parts,
          avatarOf(record.sibling),
          choiceLabel(record),
          (isTyping) => pager(view, beat, 1, () => finish(beat), isTyping),
        );
        break;
      }
      case 'result':
        showResult(parts, view, beat);
        break;
      case 'event':
        showEvent(parts, view, beat);
        break;
      case 'loves':
        showLoves(parts, view, beat);
        break;
      case 'now':
        showNow(parts, view);
    }
  };

  const choiceLabel = (record: Extract<LifeRecord, { type: 'chose' }>) => {
    const { choices } = findScene(lifeCatalog, record.sceneId);
    const label = choices.find(({ id }) => id === record.choiceId)?.label ?? '';
    const words = label.startsWith('「') ? label : `「${label}」`;
    return record.effort === 'all' ? `${words} 全力で！` : words;
  };

  /** 終わった対戦の、全員の一生を並べて見比べる。 */
  const livesOf = (match: PastMatch) =>
    el(
      'div',
      { className: 'lives' },
      ...match.lives.map((life) => {
        const article = el(
          'article',
          {},
          face(life.avatar, 65),
          el('h2', {}, `${life.rank}位 ${life.avatar.name}`),
          el('p', { className: 'nickname' }, `「${life.nickname}」`),
          el('p', { className: 'total' }, `幸せ点 ${life.total}`),
          el(
            'p',
            {},
            life.stage === undefined
              ? `目標「${life.goal}」は、${OLD_PROGRESS.find(([points]) => points <= life.goalPoints)?.[1] ?? ''}（${life.goalPoints}点）`
              : `「${life.goal}」は、${stageMarks({ stage: life.stage })}まで進んだ（${life.goalPoints}点）`,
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
            'section',
            { className: 'type' },
            el('small', {}, '今回の人生のタイプ'),
            el('h3', {}, life.type.name),
            el('p', {}, life.type.description),
          ),
          el('h3', {}, '大事な選択'),
          timeline(life.highlights),
          el(
            'details',
            {},
            el('summary', {}, 'たどった人生を、全部見る'),
            timeline(life.story),
          ),
        );
        article.style.setProperty('--own', ownColors[life.avatar.own]);
        return article;
      }),
    );

  const timeline = (chapters: readonly Chapter[]) =>
    el(
      'ol',
      {},
      ...chapters.map(({ age, text }) =>
        el('li', {}, el('b', {}, `${age}歳 `), text),
      ),
    );

  const finale = (view: MatchView) => {
    const results = game?.results();
    if (!results) return;
    const match = pastMatchOf(
      results.map((life) => ({ ...life, avatar: avatarOf(life.id) })),
      view.records,
      view.me.id,
      game?.entrusted(),
    );
    // 続きから開き直しても、同じ対戦を2回残さない。
    if (!progress.done.includes('kept')) {
      progress = { ...progress, done: [...progress.done, 'kept'] };
      storage.set(PAST_KEY, JSON.stringify(addMatch(pastMatches(), match)));
      save();
    }
    if (finaleRow) {
      finaleRow.replaceChildren(...farewell(view));
      return;
    }
    sound.music('finale');
    if (!progress.done.includes('ceremony')) {
      if (isCeremony) return;
      isCeremony = true;
      stopCeremony = mountCeremony(
        root,
        results.map((life) => ({
          ...life,
          avatar: avatarOf(life.id),
          isMe: life.id === view.me.id,
        })),
        () => {
          isCeremony = false;
          progress = { ...progress, done: [...progress.done, 'ceremony'] };
          save();
          render();
        },
      );
      return;
    }
    finaleRow = el('div', { className: 'row' }, ...farewell(view));
    show(
      el(
        'main',
        { className: 'finale' },
        el('h1', {}, BIRTHS[results.length]?.[1] ?? ''),
        roomPicture(
          [],
          65,
          '全員の思い出の品がそろった居間',
          shelvesOf(cornersAt(view, Infinity), view.order.map(avatarOf)),
        ),
        livesOf(match),
        finaleRow,
      ),
    );
  };

  /** 結果発表の後にできること。 */
  const farewell = (view: MatchView): HTMLElement[] => {
    const friends = game?.friends;
    if (!friends) {
      const restart = () => {
        game?.stop();
        game = null;
        storage.remove(SAVE_KEY);
        title();
      };
      return [button('新しい人生を始める', restart, 'primary')];
    }
    const again = friends.again();
    const isWaiting = again.includes(view.me.id);
    const more = button(
      isWaiting ? 'みんなを待っています' : 'もう一度、同じ部屋で',
      () => friends.playAgain(),
      'primary',
    );
    const present = friends.present();
    more.disabled = isWaiting || present.length < 2;
    const wishes = again.map((id) => nameOf(view, id)).join('と');
    return [
      ...(wishes ? [el('p', {}, `${wishes}が、もう一度遊びたい！`)] : []),
      ...(present.length < 2
        ? [el('p', {}, 'ほかの人は、もう部屋にいません。')]
        : []),
      button('部屋を出る', () => {
        friends.leave();
        storage.remove(ROOM_KEY);
        leaveRoom();
      }),
      more,
    ];
  };

  /** 前回までの記録。端末にだけ残っている。 */
  const album = (at = 0) => {
    const matches = pastMatches();
    const match = matches[at];
    if (!match) {
      title();
      return;
    }
    const remove = button('この記録を消す', () => {
      if (remove.classList.contains('active')) {
        storage.set(PAST_KEY, JSON.stringify(removeMatch(matches, at)));
        album();
        return;
      }
      remove.classList.add('active');
      remove.textContent = 'もう一度押すと、消える';
    });
    show(
      el(
        'main',
        { className: 'finale' },
        el('h1', {}, '前回までの記録'),
        el(
          'div',
          { className: 'row pages' },
          ...matches.map((each, i) => {
            const me = each.lives.find(({ isMe }) => isMe);
            const label = i === 0 ? '前回' : `${i + 1}回前`;
            return button(
              `${label} ${me?.rank ?? ''}位`,
              () => album(i),
              i === at ? 'active' : '',
            );
          }),
        ),
        livesOf(match),
        el(
          'div',
          { className: 'row' },
          remove,
          button('戻る', title, 'primary'),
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
    const beat = nextBeat(view, progress, lifeCatalog);
    if (beat.kind === 'now' && view.task.kind === 'finished') {
      closeShell();
      finale(view);
      return;
    }
    if (!shell) return;
    paintRoad(shell);
    const guide = turnGuideOf(view, beat, lifeCatalog);
    paintGuide(shell, view, guide);
    noticeGains(view);
    paintAside(shell, view, beat, guide);
    paintNotice(shell, view);
    paintReactions(shell, view, beat);
    isChoosing = beat.kind === 'now' && view.task.kind !== 'wait';
    paintClock();
    shell.main.querySelector('.sheet')?.remove();
    if (opened) shell.main.append(lifeSheet(view, opened));

    // ほかの人が決めただけのときは、読んでいる途中の内容を作り直さない。
    const key = JSON.stringify([
      beat,
      lineAt,
      pacingOf(beat, view, game.friends?.present() ?? null).lead,
      beat.kind === 'now' && [
        view.task,
        selected,
        trail,
        hold,
        walk,
        view.turn,
        view.onMap,
        view.board.roll,
        view.inTrouble,
        view.revealed,
        view.contest?.topic,
      ],
    ]);
    if (key === shownKey) {
      // つなぎ直した後にも、伝わるようにする。
      arrive();
      return;
    }
    shownKey = key;
    paintShelves(shell, view);
    clearTimers();
    closeContest();
    shell.year.hidden = true;
    shell.town.hide();
    shell.main.classList.remove('map');
    wheel?.remove();
    wheel = null;
    shell.talk.classList.remove('telling', 'popping');
    if (beat.kind !== 'now') asked = { key: '', count: 0, isDone: false };
    showBeat(shell, view, beat);
    paintSize(shell);
    sound.music(tuneOf(shell.place.textContent, shell.stage.place()));
    shell.shelves.hidden = shell.stage.place() !== 'living-room';
  };

  document.addEventListener('keydown', (event) => {
    const isFree = document.activeElement === document.body;
    const arrow = ARROW_KEYS[event.key];
    const isBusy = document.querySelector('dialog[open], .sheet') !== null;
    if (arrow && !isBusy && root.querySelector('.pad')) {
      event.preventDefault();
      if (!event.repeat) steer?.(arrow);
      return;
    }
    const main = root.querySelector<HTMLButtonElement>(
      ':is(.steps, .rolling) .primary',
    );
    if (event.key === 'Enter' && main && !skipText) {
      if (isBusy || !isFree) return;
      event.preventDefault();
      if (!event.repeat) main.click();
      return;
    }
    if (!skipText || !isFree || event.repeat) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    skipText();
  });

  // 招待のリンクで開いたか、対戦の途中で画面を閉じたときは、部屋へ進む。
  const invited = readCode(
    new URLSearchParams(location.search).get('room') ?? '',
  );
  const seat = savedSeat();
  if (invited && invited !== seat?.code) gather(null, invited);
  else if (seat && (invited || !seat.left)) gather(seat);
  else if (storage.get(OPENING_KEY) || seat || storage.get(SAVE_KEY)) title();
  else showGate(root, opening);
}
