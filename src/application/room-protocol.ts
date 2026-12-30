import { type Avatar, isAvatar } from '../domain/avatar/index.ts';
import { LIFE_PILLARS, type LifeLength } from '../domain/life-catalog/types.ts';
import type { Action } from '../domain/match/action.ts';
import { CARDS } from '../domain/match/cards.ts';
import type { MatchView } from '../domain/match/view.ts';
import { LOVE_CHOICES } from '../domain/romance/bond.ts';
import type {
  Closed,
  EntrustedChoice,
  Member,
  Vote,
} from '../domain/room/room.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import type { LifeResult } from './results.ts';

/** 端末と部屋の間でやり取りする言葉。どちらの側も、この形だけを使う。 */

export const REACTIONS = ['笑う', '驚く', '拍手', '泣く'] as const;
export type Reaction = (typeof REACTIONS)[number];

/** 会話のどこまで進んだか。 */
export interface Pace {
  /** どの会話か。 */
  readonly talk: string;
  readonly line: number;
}

export type ClientMessage =
  /** 最初に送る。前に入ったことがあれば、そのときの鍵を付ける。 */
  | { readonly type: 'enter'; readonly token: string | null }
  | { readonly type: 'avatar'; readonly avatar: Avatar }
  | { readonly type: 'ready'; readonly ready: boolean }
  | { readonly type: 'length'; readonly lifeLength: LifeLength }
  | { readonly type: 'start' }
  | { readonly type: 'leave' }
  | { readonly type: 'arrive'; readonly mark: string }
  | {
      readonly type: 'act';
      readonly mark: string;
      readonly action: Action;
    }
  | {
      readonly type: 'vote';
      readonly absentee: SiblingId;
      readonly vote: Vote;
    }
  | { readonly type: 'again' }
  | { readonly type: 'pace'; readonly pace: Pace }
  | { readonly type: 'react'; readonly reaction: Reaction };

export type Refusal = Closed | 'unknown';

export interface Absentee {
  readonly id: SiblingId;
  /** 自分の答え。まだならnull。 */
  readonly myVote: Vote | null;
}

/** 1人に見せてよい、部屋の様子。 */
export interface RoomView {
  readonly code: string;
  readonly me: SiblingId;
  readonly hostId: SiblingId | null;
  readonly lifeLength: LifeLength;
  readonly canStart: boolean;
  readonly members: readonly Pick<
    Member,
    'id' | 'avatar' | 'ready' | 'presence' | 'entrusted' | 'again'
  >[];
  readonly play: PlayView | null;
}

export interface PlayView {
  readonly number: number;
  readonly view: MatchView;
  readonly avatars: Readonly<Record<SiblingId, Avatar>>;
  /** 今することを見分ける値。選ぶときに、そのまま返す。 */
  readonly mark: string;
  /** 送ったときの残り時間。数え始めるまではnull。 */
  readonly left: number | null;
  /** 通信が切れて、おまかせにするかを決められる人。 */
  readonly absentees: readonly Absentee[];
  /** 終わるまではnull。 */
  readonly results: readonly LifeResult[] | null;
  readonly entrusted: readonly EntrustedChoice[];
}

export type ServerMessage =
  | { readonly type: 'welcome'; readonly token: string }
  | { readonly type: 'refused'; readonly reason: Refusal }
  | { readonly type: 'room'; readonly room: RoomView }
  | {
      readonly type: 'pace';
      readonly from: SiblingId;
      readonly pace: Pace;
    }
  | {
      readonly type: 'reacted';
      readonly from: SiblingId;
      readonly reaction: Reaction;
    }
  /** 決まりに合わず、受け付けられなかった。 */
  | { readonly type: 'sorry'; readonly text: string };

const LENGTHS: readonly unknown[] = ['short', 'normal', 'long'];
/** 端末から届く言葉の、長さの上限。 */
const TEXT = 2000;

type Data = Readonly<Record<string, unknown>>;
const isData = (value: unknown): value is Data =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= TEXT;
const isTextOrNull = (value: unknown) => value === null || isText(value);

const isPlay = (value: unknown) =>
  value === undefined ||
  (isData(value) &&
    CARDS.some((card) => card === value.card) &&
    (value.to === undefined || isText(value.to)));

const isWalkPlay = (value: unknown) =>
  value === undefined ||
  (isData(value) &&
    (value.card === 'twin' ||
      (value.card === 'aim' && typeof value.value === 'number') ||
      (value.card === 'swap' && isText(value.to))));

const isAction = (value: unknown): value is Action => {
  if (!isData(value)) return false;
  switch (value.kind) {
    case 'chooseGoal':
      return isText(value.goalId);
    case 'chooseFocus':
      return LIFE_PILLARS.some((pillar) => pillar === value.pillar);
    case 'roll':
      return isWalkPlay(value.use);
    case 'go':
      return typeof value.square === 'number';
    case 'choose':
      return (
        isText(value.choiceId) &&
        [undefined, 'steady', 'all'].includes(value.effort as undefined) &&
        isPlay(value.play)
      );
    case 'read':
      return isTextOrNull(value.choiceId) && isPlay(value.play);
    case 'reconsider':
      return value.answer === 'compete' || value.answer === 'yield';
    case 'standAlone':
      return true;
    case 'side':
      return value.side === 'join' || value.side === 'slip';
    case 'love':
      return LOVE_CHOICES.some((choice) => choice === value.choice);
    case 'cheerLove':
      return isTextOrNull(value.for);
    case 'play':
      return typeof value.score === 'number';
    case 'askForHelp':
      return isTextOrNull(value.to);
    case 'answer':
      return (
        isText(value.from) &&
        (value.answer === 'help' || value.answer === 'refuse')
      );
    default:
      return false;
  }
};

const isPace = (value: unknown): value is Pace =>
  isData(value) && isText(value.talk) && Number.isInteger(value.line);

const isClientMessage = (value: unknown): value is ClientMessage => {
  if (!isData(value)) return false;
  switch (value.type) {
    case 'enter':
      return isTextOrNull(value.token);
    case 'avatar':
      return isAvatar(value.avatar) && isText(value.avatar.name);
    case 'ready':
      return typeof value.ready === 'boolean';
    case 'length':
      return LENGTHS.includes(value.lifeLength);
    case 'start':
    case 'leave':
    case 'again':
      return true;
    case 'arrive':
      return isText(value.mark);
    case 'act':
      return isText(value.mark) && isAction(value.action);
    case 'vote':
      return (
        isText(value.absentee) &&
        (value.vote === 'wait' || value.vote === 'entrust')
      );
    case 'pace':
      return isPace(value.pace);
    case 'react':
      return REACTIONS.some((reaction) => reaction === value.reaction);
    default:
      return false;
  }
};

/** 端末から届いた文字を読む。決まった形でなければnull。 */
export function readClientMessage(text: string): ClientMessage | null {
  try {
    const value: unknown = JSON.parse(text);
    return isClientMessage(value) ? value : null;
  } catch {
    return null;
  }
}

export const CODE_LENGTH = 6;

/** 全角の数字や、間の空白があっても、同じ合言葉として読む。 */
export function readCode(text: string): string | null {
  const code = text.normalize('NFKC').replace(/[\s-]/g, '');
  return /^\d{6}$/.test(code) ? code : null;
}

/** つながっていることを確かめる合図。部屋を起こさずに、返事だけが届く。 */
export const PING = 'ping';
export const PONG = 'pong';

/** 通信を閉じる理由。 */
export const CLOSE = {
  normal: 1000,
  refused: 4000,
  /** 同じ人が、別の画面で開いた。 */
  moved: 4001,
  left: 4002,
  /** 合図が届かなくなった。つなぎ直してよい。 */
  silent: 4003,
} as const;
