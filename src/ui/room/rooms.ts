import { type RoomView, readCode } from '../../application/room-protocol.ts';
import type { Avatar, TakenColors } from '../../domain/avatar/index.ts';
import type { LifeLength } from '../../domain/life-catalog/types.ts';
import { SEATS } from '../../domain/room/room.ts';
import { mountAvatarMaker } from '../avatar/index.ts';
import { ownColors } from '../avatar/sprites.ts';
import { el } from '../dom.ts';
import { button, face } from '../parts.ts';
import { type Ending, makeRoom, type OpenLink, openLink } from './link.ts';
import './rooms.css';

const LENGTHS: Readonly<
  Record<LifeLength, readonly [name: string, note: string]>
> = {
  short: ['短め', '節目ごとに、出来事が1つ'],
  normal: ['ふつう', '節目ごとに、出来事が2つ'],
  long: ['じっくり', '節目ごとに、出来事が4つ'],
};
const ENDINGS: Readonly<Record<Ending, string>> = {
  unknown: 'その合言葉の部屋は、見つかりません。数字を確かめてください。',
  full: 'その部屋は、もう4人でいっぱいです。',
  playing: 'その部屋では、もう対戦が始まっています。',
  moved: '別の画面で、同じ部屋を開きました。続きは、そちらで遊べます。',
};
const TOAST_TIME = 5000;

export interface RoomsOptions {
  /** 前に入っていた部屋。 */
  readonly seat: { readonly code: string; readonly token: string } | null;
  /** 招待のリンクの合言葉。 */
  readonly invited: string | null;
  readonly avatar: Avatar;
  readonly keepAvatar: (avatar: Avatar) => void;
  /** 部屋に入れた。端末に残すと、後で戻れる。 */
  readonly onSeat: (code: string, token: string) => void;
  /** 対戦中に、部屋の様子が変わるたびに呼ぶ。 */
  readonly onPlay: (link: OpenLink) => void;
  /** 部屋から出た。isOverなら、もう戻れない。 */
  readonly onLeave: (isOver: boolean) => void;
  /** 部屋に入れなかったか、別の画面に移った。 */
  readonly onEnd: (reason: Ending) => void;
}

/** 合言葉を1つ決めて集まり、対戦が始まるまでの画面。戻り値で片付ける。 */
export function mountRooms(
  root: HTMLElement,
  options: RoomsOptions,
): () => void {
  let link: OpenLink | null = null;
  let closeMaker: (() => void) | null = null;
  let avatar = options.avatar;
  let isClosed = false;

  const show = (...children: readonly HTMLElement[]) => {
    closeMaker?.();
    closeMaker = null;
    root.replaceChildren(...children);
  };

  const toast = (text: string) => {
    const note = el('p', { className: 'toast', role: 'alert' }, text);
    document.body.append(note);
    setTimeout(() => note.remove(), TOAST_TIME);
  };

  /** 部屋を作るか、合言葉を入れる。 */
  const entrance = (message = '', filled = '') => {
    const input = el('input', {
      inputMode: 'numeric',
      autocomplete: 'off',
      maxLength: 12,
      placeholder: '123 456',
      value: filled,
      ariaLabel: '合言葉の6つの数字',
    });
    const problem = el('p', { className: 'problem', role: 'alert' }, message);
    const make = button(
      '部屋を作る',
      () => {
        make.disabled = true;
        makeRoom().then(
          (code) => {
            if (!isClosed) connect(code, null);
          },
          () => {
            make.disabled = false;
            problem.textContent =
              '部屋を作れませんでした。通信を確かめて、もう一度押してください。';
          },
        );
      },
      'primary',
    );
    const form = el(
      'form',
      {
        onsubmit: (event: SubmitEvent) => {
          event.preventDefault();
          const code = readCode(input.value);
          if (code) connect(code, null);
          else problem.textContent = '合言葉は、6つの数字です。';
        },
      },
      el('h2', {}, '合言葉で入る'),
      el('p', {}, '友達から聞いた、6つの数字を入れます。'),
      input,
      el('button', { type: 'submit' }, '部屋に入る'),
    );
    show(
      el(
        'main',
        { className: 'rooms' },
        el('h1', {}, '友達と遊ぶ'),
        problem,
        el(
          'div',
          { className: 'doors' },
          el(
            'section',
            {},
            el('h2', {}, '部屋を作る'),
            el(
              'p',
              {},
              '合言葉が決まります。友達に教えて、2人から4人で遊びます。',
            ),
            make,
          ),
          form,
        ),
        el(
          'div',
          { className: 'row' },
          button('戻る', () => options.onLeave(false)),
        ),
      ),
    );
    (filled ? input : make).focus();
  };

  const connect = (code: string, token: string | null) => {
    link?.close();
    show(
      el(
        'main',
        { className: 'rooms' },
        el('h1', {}, '部屋につないでいます……'),
        el(
          'div',
          { className: 'row' },
          button('やめる', () => options.onLeave(false)),
        ),
      ),
    );
    const open = openLink({
      code,
      token,
      onToken: (fresh) => {
        options.onSeat(code, fresh);
        // 開き直しても同じ部屋に戻れるので、招待の合言葉はもう要らない。
        history.replaceState(null, '', location.pathname);
      },
      onEnd: (reason) => {
        link = null;
        options.onEnd(reason);
        ended(reason, code);
      },
    });
    link = open;
    open.onChange(() => {
      const room = open.room();
      if (!room || isClosed) return;
      if (room.play) {
        closeMaker = null;
        options.onPlay(open);
      } else if (!closeMaker) lobby(open, room);
    });
    open.onTold((message) => {
      if (message.type !== 'sorry') return;
      toast(message.text);
    });
  };

  const ended = (reason: Ending, code: string) => {
    if (reason !== 'moved') {
      entrance(ENDINGS[reason], reason === 'unknown' ? '' : code);
      return;
    }
    show(
      el(
        'main',
        { className: 'rooms' },
        el('h1', {}, '別の画面に移りました'),
        el('p', {}, ENDINGS.moved),
        el(
          'div',
          { className: 'row' },
          button('最初の画面へ', () => options.onLeave(false)),
          button('この画面に戻す', () => location.reload(), 'primary'),
        ),
      ),
    );
  };

  const takenIn = (room: RoomView): TakenColors =>
    Object.fromEntries(
      room.members.flatMap(({ id, avatar: look }) =>
        id !== room.me && look ? [[look.own, look.name]] : [],
      ),
    );

  const makeAvatar = (open: OpenLink, room: RoomView) => {
    show();
    const close = mountAvatarMaker(root, {
      initial: avatar,
      taken: takenIn(room),
      save: options.keepAvatar,
      onConfirm: (made) => {
        avatar = made;
        const now = open.room() ?? room;
        const owner = takenIn(now)[made.own];
        if (owner !== undefined) {
          toast(`その色は、${owner}が先に選びました。別の色になりました。`);
          makeAvatar(open, now);
          return;
        }
        closeMaker?.();
        closeMaker = null;
        open.send({ type: 'avatar', avatar: made });
      },
    });
    closeMaker = close;
  };

  const invite = async (code: string) => {
    const address = new URL(location.pathname, location.origin);
    address.searchParams.set('room', code);
    try {
      await navigator.clipboard.writeText(address.href);
      toast('招待のリンクを写しました。友達に送ってください。');
    } catch {
      toast(`このリンクを送ってください: ${address.href}`);
    }
  };

  const lobby = (open: OpenLink, room: RoomView) => {
    const me = room.members.find(({ id }) => id === room.me);
    if (!me) return;
    if (!me.avatar) {
      makeAvatar(open, room);
      return;
    }
    const isHost = room.hostId === room.me;
    const host = room.members.find(({ id }) => id === room.hostId);
    const start = button(
      '人生を始める',
      () => open.send({ type: 'start' }),
      'primary',
    );
    start.disabled = !room.canStart;
    const focused = document.activeElement?.textContent;
    show(
      el(
        'main',
        { className: 'rooms lobby' },
        el(
          'header',
          {},
          el(
            'div',
            {},
            el('p', {}, '合言葉'),
            el(
              'p',
              { className: 'code' },
              `${room.code.slice(0, 3)} ${room.code.slice(3)}`,
            ),
          ),
          button('招待のリンクを写す', () => void invite(room.code)),
        ),
        el(
          'ol',
          { className: 'seats' },
          ...Array.from({ length: SEATS }, (_, i) => seatOf(room, i)),
        ),
        el(
          'fieldset',
          { className: 'lengths' },
          el(
            'legend',
            {},
            isHost
              ? '人生の長さ'
              : `人生の長さ（${host?.avatar?.name ?? '部屋を作った人'}が決めます）`,
          ),
          ...(Object.keys(LENGTHS) as LifeLength[]).map((lifeLength) => {
            const [name, note] = LENGTHS[lifeLength];
            const isChosen = room.lifeLength === lifeLength;
            const choice = el(
              'button',
              {
                type: 'button',
                className: isChosen ? 'choice active' : 'choice',
                disabled: !isHost && !isChosen,
                onclick: () => {
                  if (isHost) open.send({ type: 'length', lifeLength });
                },
              },
              el('b', {}, name),
              el('small', {}, note),
            );
            choice.setAttribute('aria-pressed', String(isChosen));
            return choice;
          }),
        ),
        el('p', { className: 'hint', role: 'status' }, hintOf(room, isHost)),
        el(
          'div',
          { className: 'row' },
          button('部屋を出る', () => {
            open.send({ type: 'leave' });
            options.onLeave(true);
          }),
          button('分身を作り直す', () => makeAvatar(open, room)),
          button(
            me.ready ? '準備をやり直す' : '準備できた！',
            () => open.send({ type: 'ready', ready: !me.ready }),
            me.ready ? '' : 'primary',
          ),
          isHost && start,
        ),
      ),
    );
    // 作り直しても、キーボードで選んでいた所を保つ。
    [...root.querySelectorAll('button')]
      .find(({ textContent }) => textContent === focused)
      ?.focus();
  };

  const hintOf = (room: RoomView, isHost: boolean) => {
    if (!link?.isConnected()) return 'つなぎ直しています……';
    if (room.members.length < 2) {
      return '友達が合言葉で入るのを、待っています。2人から始められます。';
    }
    if (!room.canStart) return '全員が「準備できた！」を押すと、始められます。';
    return isHost
      ? '全員の準備ができました。さあ、生まれよう！'
      : '全員の準備ができました。始まるのを待っています。';
  };
  const seatOf = (room: RoomView, at: number) => {
    const member = room.members[at];
    if (!member) return el('li', { className: 'empty' }, '空いている席');
    const { id, avatar: look, ready, presence } = member;
    const state =
      presence === 'away'
        ? '通信が切れた'
        : !look
          ? '分身を作っている'
          : ready
            ? '✓ 準備できた'
            : '…準備中';
    const roles = [
      id === room.me && 'あなた',
      id === room.hostId && '部屋を作った人',
    ].filter(Boolean);
    const seat = el(
      'li',
      { className: ready ? 'ready' : '' },
      look && face(look, 5),
      el('b', {}, look?.name ?? 'だれか'),
      el('small', {}, roles.join('・') || '友達'),
      el('span', { className: 'mark' }, state),
    );
    if (look) seat.style.setProperty('--own', ownColors[look.own]);
    return seat;
  };

  if (options.seat) connect(options.seat.code, options.seat.token);
  else if (options.invited) connect(options.invited, null);
  else entrance();

  return () => {
    isClosed = true;
    closeMaker?.();
    // 「部屋を出る」が届いてから閉じる。
    const last = link;
    setTimeout(() => last?.close(), 300);
  };
}
