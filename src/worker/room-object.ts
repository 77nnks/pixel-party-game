import { DurableObject } from 'cloudflare:workers';
import {
  type Delivery,
  hostRoom,
  openRoom,
  type RoomHost,
} from '../application/room-host.ts';
import {
  CLOSE,
  PING,
  PONG,
  readClientMessage,
  type ServerMessage,
} from '../application/room-protocol.ts';
import { isExpired } from '../domain/room/room.ts';
import type { SiblingId } from '../domain/shared/types.ts';
import type { Env } from './index.ts';

const KEY = 'room';
/** つながっているかを確かめる間隔。 */
const CHECK = 30_000;
/** 端末からの合図が、これより長く届かなければ、切れたことにする。 */
const SILENCE = 90_000;
const LONGEST = 16_000;

/** 1つの通信がだれのものか。休んでいる間も、通信と一緒に残る。 */
interface Seat {
  readonly id: SiblingId | null;
  readonly since: number;
}

const tools = {
  random: Math.random,
  newToken: () => crypto.randomUUID(),
};

/** 合言葉1つ分の部屋。ルールは持たず、通信、保存、時間だけを受け持つ。 */
export class RoomObject extends DurableObject<Env> {
  #host: RoomHost = hostRoom(null, tools);

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    void ctx.blockConcurrencyWhile(async () => {
      this.#host = hostRoom(await ctx.storage.get(KEY), tools);
    });
  }

  /** 部屋を作る。もう使われている合言葉ならfalse。 */
  async open(code: string): Promise<boolean> {
    const now = Date.now();
    const saved = this.#host.saved();
    if (saved && !isExpired(saved.room, now)) return false;
    this.#host = hostRoom(openRoom(code, now), tools);
    await this.#keep(now);
    return true;
  }

  override fetch(): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    this.#sit(server, null);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(
    socket: WebSocket,
    data: string | ArrayBuffer,
  ): Promise<void> {
    const message =
      typeof data === 'string' && data.length <= LONGEST
        ? readClientMessage(data)
        : null;
    if (!message) return;
    const now = Date.now();
    const { id } = this.#seatOf(socket);
    if (message.type === 'enter') {
      if (id === null) await this.#enter(socket, message.token, now);
      return;
    }
    if (id === null) return;
    const deliveries = this.#host.receive(id, message, now);
    if (message.type !== 'pace' && message.type !== 'react') {
      await this.#keep(now);
    }
    this.#deliver(deliveries);
    if (message.type === 'leave') this.#close(socket, CLOSE.left);
  }

  override async webSocketClose(
    socket: WebSocket,
    code: number,
  ): Promise<void> {
    // 相手の合図に応えて、通信を閉じ終える。1006は合図がないので応えない。
    if (code !== 1006) this.#close(socket, CLOSE.normal);
    await this.#lose(socket);
  }

  override async webSocketError(socket: WebSocket): Promise<void> {
    await this.#lose(socket);
  }

  override async alarm(): Promise<void> {
    const now = Date.now();
    for (const socket of this.ctx.getWebSockets()) {
      const heard =
        this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0;
      const { since } = this.#seatOf(socket);
      if (now - Math.max(heard, since) <= SILENCE) continue;
      this.#close(socket, CLOSE.silent);
      await this.#lose(socket);
    }
    this.#host.wake(now);
    await this.#keep(now);
    this.#deliver(this.#host.everyone(now));
  }

  async #enter(socket: WebSocket, token: string | null, now: number) {
    const entrance = this.#host.enter(token, now);
    if ('refused' in entrance) {
      this.#send(socket, { type: 'refused', reason: entrance.refused });
      this.#close(socket, CLOSE.refused);
      return;
    }
    // 同じ人が別の画面で開いたら、新しいほうだけを使う。
    for (const old of this.#socketsOf(entrance.id)) {
      this.#sit(old, null);
      this.#close(old, CLOSE.moved);
    }
    this.#sit(socket, entrance.id);
    await this.#keep(now);
    this.#send(socket, { type: 'welcome', token: entrance.token });
    this.#deliver(this.#host.everyone(now));
  }

  async #lose(socket: WebSocket) {
    const { id } = this.#seatOf(socket);
    if (id === null) return;
    this.#sit(socket, null);
    const now = Date.now();
    this.#host.drop(id, now);
    await this.#keep(now);
    this.#deliver(this.#host.everyone(now));
  }

  /** 保存し、次に起きる時刻を頼む。 */
  async #keep(now: number) {
    const saved = this.#host.saved();
    if (!saved) {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return;
    }
    await this.ctx.storage.put(KEY, saved);
    const change = this.#host.nextChange(now) ?? Infinity;
    const check = this.ctx.getWebSockets().length > 0 ? now + CHECK : Infinity;
    const next = Math.min(change, check);
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
  }

  #seatOf(socket: WebSocket): Seat {
    const seat = socket.deserializeAttachment() as Seat | null;
    return seat ?? { id: null, since: 0 };
  }

  #sit(socket: WebSocket, id: SiblingId | null) {
    const seat: Seat = { id, since: Date.now() };
    socket.serializeAttachment(seat);
  }

  #socketsOf(id: SiblingId) {
    return this.ctx
      .getWebSockets()
      .filter((socket) => this.#seatOf(socket).id === id);
  }

  #deliver(deliveries: readonly Delivery[]) {
    for (const { to, message } of deliveries) {
      for (const socket of this.#socketsOf(to)) this.#send(socket, message);
    }
  }

  #send(socket: WebSocket, message: ServerMessage) {
    try {
      socket.send(JSON.stringify(message));
    } catch {
      // 閉じかけている通信には届かない。閉じたときに、切れたことを扱う。
    }
  }

  #close(socket: WebSocket, code: number) {
    try {
      socket.close(code);
    } catch {
      // もう閉じている。
    }
  }
}
