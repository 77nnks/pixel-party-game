import type { LoveChoice } from '../romance/bond.ts';
import type { SiblingId } from '../shared/types.ts';
import type { Play } from './cards.ts';
import type { Effort } from './effort.ts';
import {
  answerRequest,
  askForHelp,
  choose,
  cheerLove,
  chooseGoal,
  decideCheer,
  decideGamble,
  love,
  read,
  reconsider,
  submitScore,
} from './match.ts';
import type {
  Answer,
  MatchContext,
  MatchState,
  Reconsideration,
} from './match-state.ts';

/** 1人の遊ぶ人ができること。人もコンピューターも、同じ形で伝える。 */
export type Action =
  | { readonly kind: 'chooseGoal'; readonly goalId: string }
  | {
      readonly kind: 'choose';
      readonly choiceId: string;
      readonly effort?: Effort;
      readonly play?: Play;
    }
  /** 番の人が何を選ぶかを読む。nullは、読まないこと。 */
  | {
      readonly kind: 'read';
      readonly choiceId: string | null;
      readonly play?: Play;
    }
  | { readonly kind: 'reconsider'; readonly answer: Reconsideration }
  | { readonly kind: 'gamble'; readonly gambles: boolean }
  | { readonly kind: 'cheer'; readonly cheers: boolean }
  | { readonly kind: 'love'; readonly choice: LoveChoice }
  | { readonly kind: 'cheerLove'; readonly for: SiblingId | null }
  /** ミニゲームの記録。大きいほど上位。 */
  | { readonly kind: 'play'; readonly score: number }
  | { readonly kind: 'askForHelp'; readonly to: SiblingId | null }
  | {
      readonly kind: 'answer';
      readonly from: SiblingId;
      readonly answer: Answer;
    };

export function act(
  state: MatchState,
  id: SiblingId,
  action: Action,
  context: MatchContext,
): MatchState {
  switch (action.kind) {
    case 'chooseGoal':
      return chooseGoal(state, id, action.goalId, context);
    case 'choose':
      return choose(state, id, action.choiceId, context, action);
    case 'read':
      return read(state, id, action.choiceId, context, action.play);
    case 'reconsider':
      return reconsider(state, id, action.answer, context);
    case 'gamble':
      return decideGamble(state, id, action.gambles, context);
    case 'cheer':
      return decideCheer(state, id, action.cheers, context);
    case 'love':
      return love(state, id, action.choice, context);
    case 'cheerLove':
      return cheerLove(state, id, action.for, context);
    case 'play':
      return submitScore(state, id, action.score, context);
    case 'askForHelp':
      return askForHelp(state, id, action.to, context);
    case 'answer':
      return answerRequest(state, id, action.from, action.answer, context);
  }
}
