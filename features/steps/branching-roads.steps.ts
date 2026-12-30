import assert from 'node:assert/strict';
import { Given, Then, When, World } from '@cucumber/cucumber';
import { type Walk, walkOf } from '../../src/application/town.ts';
import {
  type Landing,
  neighborsOf,
  SQUARES,
} from '../../src/domain/match/board.ts';

interface RoadWorld extends World {
  /** 「町のマス」と「目が出る」の手順と、同じ名前を使う。 */
  landings: Landing[];
  from: number;
  roll: number;
  trail: number[];
}

const all = Array.from({ length: SQUARES }, (_, square) => square);

Then(
  '町には {int} のマスがあり、分かれ道が {int} つ以上ある',
  function (this: RoadWorld, squares: number, forks: number) {
    assert.equal(SQUARES, squares);
    const found = all.filter((square) => neighborsOf(square).length >= 3);
    assert.ok(found.length >= forks);
  },
);
Then(
  '行き止まりはなく、どのマスからも、どのマスへも行ける',
  function (this: RoadWorld) {
    assert.ok(all.every((square) => neighborsOf(square).length >= 2));
    const seen = new Set([0]);
    // 見つけたマスは、続けて調べる。
    for (const square of seen) {
      for (const next of neighborsOf(square)) seen.add(next);
    }
    assert.equal(seen.size, SQUARES);
  },
);
Then(
  '止まれるマスに、マス {int} がある',
  function (this: RoadWorld, to: number) {
    assert.ok(this.landings.some(({ square }) => square === to));
  },
);

const walkIn = ({ from, roll, trail }: RoadWorld): Walk =>
  walkOf(
    all.map((square) => ({ square, kind: 'event', follows: false, meets: [] })),
    from,
    roll,
    trail,
  );
Given(
  'マス {int} で、{int} の目が出ている',
  function (this: RoadWorld, from: number, roll: number) {
    this.from = from;
    this.roll = roll;
    this.trail = [];
  },
);
When('マス {int} へ進む', function (this: RoadWorld, square: number) {
  assert.ok(walkIn(this).next.includes(square));
  this.trail = [...this.trail, square];
});
When('1マス戻る', function (this: RoadWorld) {
  this.trail = this.trail.slice(0, -1);
});
Then(
  /^隣の ([\d ]+) へ進めて、残りは (\d+) である$/,
  function (this: RoadWorld, next: string, left: string) {
    const walk = walkIn(this);
    assert.deepEqual(
      [...walk.next].sort((a, b) => a - b),
      next.split(' ').map(Number),
    );
    assert.equal(walk.left, Number(left));
    assert.equal(walk.canStop, false);
  },
);
Then(
  'どこへも進めず、残りは {int} である',
  function (this: RoadWorld, left: number) {
    const walk = walkIn(this);
    assert.deepEqual(walk.next, []);
    assert.equal(walk.left, left);
    assert.equal(walk.canStop, true);
  },
);
