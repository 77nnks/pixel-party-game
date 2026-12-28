import type { Avatar } from '../domain/avatar/index.ts';
import type { Personality } from '../domain/computer/personality.ts';
import type { Action } from '../domain/match/action.ts';
import type { MatchView } from '../domain/match/view.ts';
import type { EntrustedChoice, Vote } from '../domain/room/room.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import type { LifeResult } from './results.ts';
import type { Absentee, Pace, Reaction } from './room-protocol.ts';

/** 進んでいる対戦。ひとりで遊ぶときも、友達と遊ぶときも、画面は同じように使う。 */
export interface Game {
  readonly me: SiblingId;
  readonly avatarOf: (id: SiblingId) => Avatar;
  /** コンピューターの性格。人ならnull。 */
  readonly personalityOf: (id: SiblingId) => Personality | null;
  readonly view: () => MatchView;
  readonly act: (action: Action) => void;
  /** 対戦が終わるまではnull。 */
  readonly results: () => readonly LifeResult[] | null;
  /** おまかせで選んだ場面。対戦が終わるまでは空。 */
  readonly entrusted: () => readonly EntrustedChoice[];
  readonly onChange: (listener: () => void) => void;
  readonly stop: () => void;
  /** 一緒に遊んでいる友達。ひとりで遊ぶときはnull。 */
  readonly friends: Friends | null;
}

/** 友達と、同じ時間を一緒に過ごすために使うもの。 */
export interface Friends {
  /** つながっている人。自分も含む。 */
  readonly present: () => readonly SiblingId[];
  readonly presenceOf: (id: SiblingId) => 'here' | 'away' | 'quit';
  readonly isEntrusted: (id: SiblingId) => boolean;
  /** 自分の端末が、部屋につながっているか。 */
  readonly isConnected: () => boolean;
  /** 選択肢が出た。ここから時間を数える。 */
  readonly arrive: () => void;
  /** 選ぶ時間の残り。数えていないときはnull。 */
  readonly timeLeft: () => number | null;
  /** 自分が、どこまで見たかを伝える。 */
  readonly tellPace: (pace: Pace) => void;
  /** その人が、どこまで見たか。 */
  readonly paceOf: (id: SiblingId, talk: string) => number;
  readonly react: (reaction: Reaction) => void;
  readonly onPace: (listener: () => void) => void;
  readonly onReact: (
    listener: (from: SiblingId, reaction: Reaction) => void,
  ) => void;
  /** 通信が切れて、待つかおまかせにするかを決められる人。 */
  readonly absentees: () => readonly Absentee[];
  readonly vote: (absentee: SiblingId, vote: Vote) => void;
  /** 「もう一度」を選んだ人。 */
  readonly again: () => readonly SiblingId[];
  readonly playAgain: () => void;
  readonly leave: () => void;
}
