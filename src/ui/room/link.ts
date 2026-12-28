import type { RoomLink } from '../../application/online-game.ts';
import {
  CLOSE,
  type ClientMessage,
  PING,
  PONG,
  type Refusal,
  type RoomView,
  type ServerMessage,
} from '../../application/room-protocol.ts';

/** つながっていることを知らせる間隔。 */
const PING_EVERY = 20_000;
/** つなぎ直すまでの時間。失敗するたびに延ばす。 */
const RETRIES = [500, 1000, 2000, 4000, 8000];

export type Ending = Refusal | 'moved';

export interface OpenLink extends RoomLink {
  readonly close: () => void;
}

const addressOf = (path: string) => new URL(path, location.origin);

/** 部屋を作り、合言葉を受け取る。 */
export async function makeRoom(): Promise<string> {
  const response = await fetch(addressOf('/api/rooms'), { method: 'POST' });
  if (!response.ok) throw new Error('部屋を作れませんでした');
  const { code } = (await response.json()) as { code: string };
  return code;
}

/** 部屋につなぐ。切れたら、自分で閉じるまでつなぎ直す。 */
export function openLink({
  code,
  token: known,
  onToken,
  onEnd,
}: {
  readonly code: string;
  readonly token: string | null;
  readonly onToken: (token: string) => void;
  /** 入れなかったか、別の画面に移った。もうつなぎ直さない。 */
  readonly onEnd: (reason: Ending) => void;
}): OpenLink {
  let token = known;
  let room: RoomView | null = null;
  let socket: WebSocket | null = null;
  let isConnected = false;
  let isClosed = false;
  let failures = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let heard = true;
  const changed = new Set<() => void>();
  const told = new Set<(message: ServerMessage) => void>();
  const notify = () => {
    for (const listener of [...changed]) listener();
  };

  const finish = () => {
    isClosed = true;
    clearTimeout(retry);
    clearInterval(pinging);
    window.removeEventListener('online', hurry);
    document.removeEventListener('visibilitychange', hurry);
  };

  const receive = (message: ServerMessage) => {
    switch (message.type) {
      case 'welcome':
        token = message.token;
        onToken(token);
        failures = 0;
        isConnected = true;
        break;
      case 'refused':
        finish();
        onEnd(message.reason);
        break;
      case 'room':
        room = message.room;
        notify();
        break;
      default:
        for (const listener of [...told]) listener(message);
    }
  };

  const connect = () => {
    clearTimeout(retry);
    if (isClosed) return;
    const url = addressOf(`/api/rooms/${code}`);
    url.protocol = url.protocol.replace('http', 'ws');
    const current = new WebSocket(url);
    socket = current;
    heard = true;
    current.addEventListener('open', () =>
      current.send(JSON.stringify({ type: 'enter', token })),
    );
    current.addEventListener('message', ({ data }) => {
      heard = true;
      if (socket !== current || data === PONG) return;
      receive(JSON.parse(String(data)) as ServerMessage);
    });
    current.addEventListener('close', (event) => {
      if (socket !== current || isClosed) return;
      lose(event.code);
    });
  };

  const lose = (reason?: number) => {
    socket = null;
    isConnected = false;
    if (reason === CLOSE.moved) {
      finish();
      onEnd('moved');
      return;
    }
    notify();
    retry = setTimeout(connect, RETRIES[failures] ?? 8000);
    failures += 1;
  };

  /** 画面に戻ったときや、通信が戻ったときは、待たずにつなぎ直す。 */
  const hurry = () => {
    if (!socket && document.visibilityState === 'visible') connect();
  };

  const pinging = setInterval(() => {
    const current = socket;
    if (current?.readyState !== WebSocket.OPEN) return;
    // 前の合図に返事がなければ、切れたことに気づいていないだけ。
    if (!heard) {
      current.close();
      lose();
      return;
    }
    heard = false;
    current.send(PING);
  }, PING_EVERY);
  window.addEventListener('online', hurry);
  document.addEventListener('visibilitychange', hurry);
  connect();

  return {
    room: () => room,
    isConnected: () => isConnected,
    send: (message: ClientMessage) => {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(message));
      }
    },
    onChange: (listener) => {
      changed.add(listener);
      return () => changed.delete(listener);
    },
    onTold: (listener) => {
      told.add(listener);
      return () => told.delete(listener);
    },
    close: () => {
      finish();
      socket?.close();
      socket = null;
    },
  };
}
