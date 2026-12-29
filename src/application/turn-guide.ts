import { findScene } from '../domain/match/scenes.ts';
import type { MatchView } from '../domain/match/view.ts';
import type { LifeCatalog } from '../domain/life-catalog/types.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import type { Beat } from './playback.ts';

/** 今、だれの番で、自分は何をすればよいか。仕様021。 */
export interface TurnGuide {
  /** 番の人。全員で進める場面ではnull。 */
  readonly who: SiblingId | null;
  readonly title: string;
  readonly action: string;
  /** 自分が操作しないと進まない。 */
  readonly isMyMove: boolean;
  /** 1人の番であること。始まりを大きく見せる。 */
  readonly isTurn: boolean;
  /** 番の場面。同じ人の番が続いても、別の番だとわかる。 */
  readonly sceneId: string | null;
}

export function turnGuideOf(
  view: MatchView,
  beat: Beat,
  catalog: LifeCatalog,
): TurnGuide {
  const { me, others, task, turn, gambler, contest } = view;
  const nameOf = (id: SiblingId) =>
    id === me.id
      ? 'あなた'
      : (others.find((other) => other.id === id)?.name ?? '');
  const names = (ids: readonly SiblingId[]) => ids.map(nameOf).join('と');
  const everyone = (title: string, action = ''): TurnGuide => ({
    who: null,
    title,
    action,
    isMyMove: false,
    isTurn: false,
    sceneId: null,
  });
  const turnOf = (
    who: SiblingId,
    action = '',
    sceneId: string | null = null,
  ): TurnGuide => ({
    who,
    title: `${nameOf(who)}の番`,
    action,
    isMyMove: false,
    isTurn: true,
    sceneId,
  });
  /** 1人ずつの場面では番、家族の場面では1人分の結果。 */
  const partOf = (who: SiblingId, sceneId: string): TurnGuide =>
    findScene(catalog, sceneId).family
      ? { ...turnOf(who), title: `${nameOf(who)}の結果`, isTurn: false }
      : turnOf(who, '結果', sceneId);

  switch (beat.kind) {
    case 'years':
      return everyone('年月がたつ');
    case 'talk':
      return beat.owner === null
        ? everyone('家族の出来事', 'みんなで見ています')
        : turnOf(
            beat.owner,
            beat.owner === me.id ? 'あなたの出来事です' : '見守っています',
            beat.sceneId,
          );
    case 'reveal':
      return everyone('みんなの答え');
    case 'loves':
      return everyone('きょうだいの恋');
    case 'answer':
    case 'result': {
      const at = beat.kind === 'answer' ? beat.record : beat.records.at(-1);
      const record = view.records[at ?? -1];
      return record?.type === 'chose'
        ? partOf(record.sibling, record.sceneId)
        : everyone('');
    }
    case 'event': {
      const record = view.records[beat.record];
      if (!record) return everyone('');
      if (record.type === 'contested') return everyone('みんなの順位');
      const what =
        record.type === 'gambled'
          ? '賭け'
          : record.type === 'loved'
            ? '恋'
            : 'その後';
      return {
        ...turnOf(record.sibling),
        title: `${nameOf(record.sibling)}の${what}`,
        isTurn: false,
      };
    }
    case 'now':
  }

  const waiting = others.filter(({ decided }) => !decided).map(({ id }) => id);
  const waitFor = (ids: readonly SiblingId[]) =>
    ids.length > 0 ? `${names(ids)}を待っています` : 'まもなく進みます';
  const mine = (title: string, action: string): TurnGuide => ({
    who: me.id,
    title,
    action,
    isMyMove: true,
    isTurn: false,
    sceneId: null,
  });

  if (contest) {
    const title =
      contest.occasion === 'family'
        ? 'みんなで勝負'
        : `${names(contest.players)}の勝負`;
    return task.kind === 'playMinigame'
      ? { ...everyone(title, 'あなたも参加します'), isMyMove: true }
      : everyone(title, waitFor(contest.playing));
  }
  switch (task.kind) {
    case 'chooseGoal':
      return {
        ...everyone('みんなで選ぶ', 'あなたの目標を選んでください'),
        isMyMove: true,
      };
    case 'chooseScene':
      return turn
        ? {
            ...turnOf(me.id, 'どうするか選んでください', turn.sceneId),
            isMyMove: true,
          }
        : {
            ...everyone('みんなで選ぶ', 'あなたも、こっそり選んでください'),
            isMyMove: true,
          };
    case 'read':
      return {
        ...turnOf(
          task.sibling,
          `${nameOf(task.sibling)}が何を選ぶか、読んでください`,
          task.sceneId,
        ),
        isMyMove: true,
      };
    case 'reconsider':
      return mine('あなたの答え', '勝負するか、ゆずるか選んでください');
    case 'askForHelp':
      return mine('あなたの困りごと', '頼る人を選んでください');
    case 'answerRequests':
      return mine('あなたへのお願い', '助けるか選んでください');
    case 'love':
      return mine('あなたの恋', 'どうするか選んでください');
    case 'gamble':
      return mine('あなたの結果', '受け入れるか、賭けるか選んでください');
    case 'cheer':
      return {
        ...mine(
          `${nameOf(task.gambler)}の賭け`,
          'あなたは、応援するか選んでください',
        ),
        who: task.gambler,
      };
    case 'cheerLove':
      return {
        ...everyone('きょうだいの恋', 'あなたは、応援するか選んでください'),
        isMyMove: true,
      };
    case 'wait':
      if (gambler) {
        return {
          ...turnOf(
            gambler,
            gambler === me.id
              ? 'きょうだいの応援を待っています'
              : '結果を受け止めています',
          ),
          title: `${nameOf(gambler)}の結果`,
          isTurn: false,
        };
      }
      return turn
        ? turnOf(turn.sibling, '考えています', turn.sceneId)
        : everyone('みんなで選ぶ', waitFor(waiting));
    case 'playMinigame':
    case 'finished':
      return everyone('');
  }
}
