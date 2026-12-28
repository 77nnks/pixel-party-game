import type { SiblingId } from '../shared/types.ts';
import {
  answerRequest,
  askForHelp,
  choose,
  chooseGoal,
  decideCheer,
  decideGamble,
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
  | { readonly kind: 'choose'; readonly choiceId: string }
  | { readonly kind: 'reconsider'; readonly answer: Reconsideration }
  | { readonly kind: 'gamble'; readonly gambles: boolean }
  | { readonly kind: 'cheer'; readonly cheers: boolean }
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
      return choose(state, id, action.choiceId, context);
    case 'reconsider':
      return reconsider(state, id, action.answer, context);
    case 'gamble':
      return decideGamble(state, id, action.gambles, context);
    case 'cheer':
      return decideCheer(state, id, action.cheers, context);
    case 'play':
      return submitScore(state, id, action.score, context);
    case 'askForHelp':
      return askForHelp(state, id, action.to, context);
    case 'answer':
      return answerRequest(state, id, action.from, action.answer, context);
  }
}
