import { scripts } from '../domain/life-catalog/scripts.ts';
import type { LifeRecord } from '../domain/match/match-state.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import { CARD_TEXTS } from './stakes.ts';
import { placeOfSquare } from '../domain/match/board.ts';
import { PLACE_NAMES, squareName } from './town.ts';
import { upheavalOf } from './upheaval.ts';

/** 記録を、年表に並べる1行の言葉にする。 */
export function describeRecord(
  record: LifeRecord,
  nameOf: (id: SiblingId) => string,
): string {
  switch (record.type) {
    case 'chose': {
      const missed = record.support === 'missed' ? '望みはかなわず、' : '';
      return `${missed}『${record.path}』。${record.text}`;
    }
    case 'yielded':
      if (record.to.length === 0) return 'みんなで、ゆずり合った。';
      return `${record.to.map((id) => nameOf(id)).join('と')}に、道をゆずった。`;
    case 'helped':
      return `${nameOf(record.to)}を助けた。${record.owed ? '昔の恩を返した。' : ''}`;
    case 'refused':
      return `${nameOf(record.to)}の頼みを断った。${record.forced ? '助ける余裕がなかった。' : ''}`;
    case 'loved': {
      const cheers = record.cheeredBy.map(nameOf).join('と');
      return `${record.text}${cheers && `${cheers}が、応援してくれた。`}`;
    }
    case 'upheaval': {
      const event = upheavalOf(record.upheavalId);
      return `【大事件】${event.title}。${record.succeeded ? event.success : event.failure}`;
    }
    case 'landed': {
      const { used, met, roll, kind, square, text = '' } = record;
      const item = used ? `「${CARD_TEXTS[used.card].name}」を使った。` : '';
      const swapped =
        used?.card === 'swap'
          ? `${nameOf(used.to)}と、場所が入れ替わった！`
          : '';
      const name = squareName(kind, record.milestone);
      const place = PLACE_NAMES[placeOfSquare(square)];
      const meeting =
        met.length > 0
          ? `${met.map(nameOf).join('と')}にばったり会って、仲が深まった。`
          : '';
      return `${item}${swapped}${roll}が出て、${place}の${name}に止まった。${text}${meeting}`;
    }
    case 'contested':
      return record.occasion === 'showdown'
        ? `「${record.topic}」の勝負に勝った。`
        : `家族の行事「${record.topic}」で、1番になった。`;
    case 'recovered': {
      const after = scripts[record.sceneId]?.better ?? '';
      if (record.by === 'outsider')
        return 'まわりの人に助けられ、少し立ち直った。';
      return record.by === 'self'
        ? `自分の力で、立て直した。${after}`
        : `${nameOf(record.by)}のおかげで、立ち直った。${after}`;
    }
  }
}
