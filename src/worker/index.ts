import { readCode } from '../application/room-protocol.ts';
import type { RoomObject } from './room-object.ts';

export { RoomObject } from './room-object.ts';

export interface Env {
  readonly ROOMS: DurableObjectNamespace<RoomObject>;
}

const TRIES = 5;
const LARGEST = 1_000_000;

const newCode = () => {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return String(value % LARGEST).padStart(6, '0');
};

/** ほかのサイトのページからは、部屋を使わせない。 */
const isSameSite = (request: Request) => {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try {
    return new URL(origin).hostname === new URL(request.url).hostname;
  } catch {
    return false;
  }
};

/** 使われていない合言葉で、部屋を作る。 */
const makeRoom = async ({ ROOMS }: Env): Promise<Response> => {
  for (let i = 0; i < TRIES; i += 1) {
    const code = newCode();
    if (await ROOMS.getByName(code).open(code)) {
      return Response.json({ code }, { status: 201 });
    }
  }
  return new Response('部屋を作れませんでした', { status: 503 });
};

/** 画面のファイルは先に配られ、ここには /api/ だけが届く。 */
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const [, api, rooms, name = '', ...rest] = pathname.split('/');
    if (api !== 'api' || rooms !== 'rooms' || rest.length > 0) {
      return new Response('ありません', { status: 404 });
    }
    if (!isSameSite(request))
      return new Response('使えません', { status: 403 });
    if (name === '') {
      return request.method === 'POST'
        ? makeRoom(env)
        : new Response('使えません', { status: 405 });
    }
    const code = readCode(name);
    if (!code) return new Response('ありません', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('WebSocketでつないでください', { status: 426 });
    }
    return env.ROOMS.getByName(code).fetch(request);
  },
} satisfies ExportedHandler<Env>;
