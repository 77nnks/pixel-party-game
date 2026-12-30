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
  const { me, others, task, turn, inTrouble, onMap, contest } = view;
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
    case 'standing':
      return everyone('途中の順位', `${beat.age}歳の終わり`);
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
      if (record.type === 'upheaval') return everyone('大事件', 'みんなの答え');
      if (record.type === 'contested') return everyone('みんなの順位');
      if (record.type === 'landed')
        return turnOf(record.sibling, `${record.roll}マス進みました`);
      if (record.type === 'tried')
        return turnOf(record.sibling, `「${record.trial}」の結果`);
      const what = record.type === 'loved' ? '恋' : 'その後';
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

  if (contest?.trial) {
    const [who = me.id] = contest.players;
    return {
      ...turnOf(who, `「${contest.trial.name}」に挑んでいます`),
      isMyMove: task.kind === 'playMinigame',
    };
  }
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
    case 'choosePath':
      return {
        ...everyone('みんなで選ぶ', '自分の進路を選んでください'),
        isMyMove: true,
      };
    case 'chooseSpot':
      return {
        ...turnOf(
          me.id,
          task.reachable.length === 0
            ? 'アイテムを使うか、サイコロを振ってください'
            : '矢印か地図のマスで、進んでください',
        ),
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
    case 'upheaval':
      return {
        ...everyone('大事件！', 'どうするか、こっそり選んでください'),
        isMyMove: true,
      };
    case 'reconsider':
      return mine('あなたの答え', '勝負するか、ゆずるか選んでください');
    case 'askForHelp':
      return mine('あなたのピンチ', 'どう立ち直るか選んでください');
    case 'answerRequests':
      return mine('あなたへのお願い', '助けるか選んでください');
    case 'love':
      return mine('あなたの恋', 'どうするか選んでください');
    case 'cheerLove':
      return {
        ...everyone('きょうだいの恋', 'あなたは、応援するか選んでください'),
        isMyMove: true,
      };
    case 'wait':
      if (view.upheavalId) return everyone('大事件！', waitFor(waiting));
      if (inTrouble.length > 0) {
        const [who = null] = inTrouble;
        return {
          ...everyone(`${names(inTrouble)}のピンチ`, waitFor(waiting)),
          who: inTrouble.length === 1 ? who : null,
        };
      }
      if (onMap)
        return turnOf(
          onMap,
          view.board.roll === null
            ? 'サイコロを振っています'
            : '行き先を選んでいます',
        );
      return turn
        ? turnOf(turn.sibling, '考えています', turn.sceneId)
        : everyone('みんなで選ぶ', waitFor(waiting));
    case 'playMinigame':
    case 'finished':
      return everyone('');
  }
}
