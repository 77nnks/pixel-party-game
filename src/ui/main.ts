import './game/game.css';
import { el } from './dom.ts';
import { listenForTaps } from './sound/index.ts';
import { mountGame } from './game/game-screen.ts';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('#app が見つかりません');

listenForTaps();
mountGame(app);
document.body.append(
  el('div', { className: 'turn' }, '画面を横向きにしてください'),
);
