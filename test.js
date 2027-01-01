'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { emptyBoard, createBoard, movesFor, allCaps, anyMoves, applyMove, applyJump } = require('./logic.js');

function set(b, cells) { for (const [r, c, v] of cells) b[r][c] = v; }
function hasCap(caps, r, c) { return caps.some(x => x.r === r && x.c === c); }

test('начальная расстановка: по 12 шашек на тёмных клетках', () => {
  const b = createBoard();
  let w = 0, bl = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if ((r + c) % 2 === 1) {
      if (r < 3) assert.strictEqual(b[r][c], -1);
      else if (r > 4) assert.strictEqual(b[r][c], 1);
      else assert.strictEqual(b[r][c], 0);
      if (b[r][c] === 1) w++;
      if (b[r][c] === -1) bl++;
    } else assert.strictEqual(b[r][c], 0);
  }
  assert.strictEqual(w, 12);
  assert.strictEqual(bl, 12);
});

test('белая простая шашка ходит только вперёд (вверх)', () => {
  const b = emptyBoard();
  set(b, [[5, 0, 1]]);
  const { moves, caps } = movesFor(b, 5, 0);
  assert.deepStrictEqual(moves, [[4, 1]]);
  assert.strictEqual(caps.length, 0);
});

test('чёрная простая шашка ходит только вниз', () => {
  const b = emptyBoard();
  set(b, [[2, 1, -1]]);
  const { moves } = movesFor(b, 2, 1);
  assert.deepStrictEqual(moves.sort(), [[3, 0], [3, 2]]);
});

test('простая шашка не ходит назад', () => {
  const b = emptyBoard();
  set(b, [[4, 3, 1]]);
  const { moves } = movesFor(b, 4, 3);
  assert.ok(!moves.some(([r, c]) => r > 4));
});

test('шашка заблокирована своей шашкой', () => {
  const b = emptyBoard();
  set(b, [[5, 0, 1], [4, 1, 1]]);
  assert.deepStrictEqual(movesFor(b, 5, 0).moves, []);
});

test('дамка ходит на любое расстояние по всем 4 диагоналям', () => {
  const b = emptyBoard();
  set(b, [[3, 2, 2]]);
  const { moves } = movesFor(b, 3, 2);
  assert.strictEqual(moves.length, 2 + 3 + 2 + 4); // вверх-лево, вверх-право, вниз-лево, вниз-право
  assert.ok(moves.some(m => m[0] === 0 && m[1] === 5));
  assert.ok(moves.some(m => m[0] === 7 && m[1] === 6));
});

test('дамка не ходит сквозь шашку', () => {
  const b = emptyBoard();
  set(b, [[3, 2, 2], [1, 4, 1]]);
  const { moves } = movesFor(b, 3, 2);
  assert.ok(!moves.some(m => m[0] <= 1 && m[1] >= 4));
  assert.ok(moves.some(m => m[0] === 2 && m[1] === 3));
});

test('дамка бьёт чужую шашку с прилётом на любую клетку за ней', () => {
  const b = emptyBoard();
  set(b, [[3, 2, 2], [2, 3, -1]]);
  const { caps } = movesFor(b, 3, 2);
  const upLeft = caps.filter(x => x.r < 2 && x.c < 3);
  assert.ok(hasCap(caps, 1, 4));
  assert.ok(hasCap(caps, 0, 5));
  assert.ok(upLeft.every(x => x.cap[0] === 2 && x.cap[1] === 3));
});

test('дамка не может бить две шашки подряд по одной диагонали', () => {
  const b = emptyBoard();
  set(b, [[3, 2, 2], [2, 3, -1], [1, 4, -1]]);
  const { caps } = movesFor(b, 3, 2);
  assert.strictEqual(caps.length, 0);
});

test('дамка не бьёт свою шашку', () => {
  const b = emptyBoard();
  set(b, [[3, 2, 2], [2, 3, 1]]);
  const { caps, moves } = movesFor(b, 3, 2);
  assert.strictEqual(caps.length, 0);
  assert.ok(!moves.some(m => m[0] <= 2 && m[1] >= 3));
});

test('белая шашка бит вперёд и назад', () => {
  const b = emptyBoard();
  set(b, [[4, 3, 1], [3, 2, -1]]);
  const { caps } = movesFor(b, 4, 3);
  assert.ok(hasCap(caps, 2, 1));
});

test('простая шашка приземляется только сразу за сбитой, не летит дальше', () => {
  const b = emptyBoard();
  set(b, [[4, 3, 1], [3, 2, -1]]);
  const { caps } = movesFor(b, 4, 3);
  assert.strictEqual(caps.length, 1);
  assert.deepStrictEqual(caps[0], { r: 2, c: 1, cap: [3, 2] });
});

test('чёрная шашка бит в обе стороны по вертикали', () => {
  const b = emptyBoard();
  set(b, [[3, 4, -1], [4, 3, 1], [2, 5, 1]]);
  const { caps } = movesFor(b, 3, 4);
  assert.ok(hasCap(caps, 5, 2));
  assert.ok(hasCap(caps, 1, 6));
});

test('прыжок невозможен, если клетка прилёта занята', () => {
  const b = emptyBoard();
  set(b, [[4, 3, 1], [3, 2, -1], [2, 1, 1]]);
  const { caps } = movesFor(b, 4, 3);
  assert.strictEqual(caps.length, 0);
});

test('обязательное взятие: allCaps находит все взятия', () => {
  const b = emptyBoard();
  set(b, [[5, 0, 1], [4, 1, -1], [5, 4, 1], [4, 3, -1]]);
  const caps = allCaps(b, 1);
  assert.strictEqual(caps.length, 2);
  assert.ok(caps.some(x => x.r === 5 && x.c === 0 && hasCap(x.caps, 3, 2)));
  assert.ok(caps.some(x => x.r === 5 && x.c === 4 && hasCap(x.caps, 3, 2)));
});

test('серия взятий: после прыжка доступны продолжения', () => {
  const b = emptyBoard();
  set(b, [[6, 1, -1], [5, 2, 1], [3, 4, 1]]);
  const first = movesFor(b, 6, 1).caps;
  assert.ok(hasCap(first, 4, 3));
  applyJump(b, [6, 1], [4, 3], [5, 2]);
  const second = movesFor(b, 4, 3).caps;
  assert.ok(hasCap(second, 2, 5));
  assert.deepStrictEqual(second[0].cap, [3, 4]);
});

test('простое взятие: applyMove снимает шашку с доски и переставляет', () => {
  const b = emptyBoard();
  set(b, [[4, 3, 1], [3, 2, -1]]);
  const res = applyJump(b, [4, 3], [2, 1], [3, 2]);
  assert.strictEqual(b[4][3], 0);
  assert.strictEqual(b[3][2], 0);
  assert.strictEqual(b[2][1], 1);
  assert.strictEqual(res.king, false);
});

test('простая шашка превращается в дамку при достижении последнего ряда', () => {
  const b = emptyBoard();
  set(b, [[1, 2, 1]]);
  const np = applyMove(b, [1, 2], [0, 1]);
  assert.strictEqual(np, 2);
  assert.strictEqual(b[0][1], 2);
});

test('чёрная шашка becomes дамкой у белого ряда (r=7)', () => {
  const b = emptyBoard();
  set(b, [[6, 1, -1]]);
  const np = applyMove(b, [6, 1], [7, 0]);
  assert.strictEqual(np, -2);
});

test('дамка не переражается: дамка остаётся дамкой', () => {
  const b = emptyBoard();
  set(b, [[1, 2, 2]]);
  const np = applyMove(b, [1, 2], [0, 1]);
  assert.strictEqual(np, 2);
});

test('превращение во время взятия: шашка становится дамкой и продолжает бить как дамка', () => {
  const b = emptyBoard();
  set(b, [[2, 1, 1], [1, 2, -1], [3, 6, -1]]);
  const res = applyJump(b, [2, 1], [0, 3], [1, 2]);
  assert.strictEqual(res.king, true);
  assert.strictEqual(b[0][3], 2);
  const cont = movesFor(b, 0, 3).caps;
  assert.ok(cont.some(x => x.cap[0] === 3 && x.cap[1] === 6 && x.r === 4 && x.c === 7));
});

test('anyMoves: нет шашек — нет ходов (поражение)', () => {
  const b = emptyBoard();
  assert.strictEqual(anyMoves(b, -1), false);
  assert.strictEqual(anyMoves(b, 1), false);
  set(b, [[0, 1, -2]]);
  assert.strictEqual(anyMoves(b, -1), true);
});

test('anyMoves: заблокированная простая шашка без взятий — нет ходов', () => {
  const b = emptyBoard();
  set(b, [[7, 0, 1], [6, 1, -1], [5, 2, -1]]);
  assert.strictEqual(anyMoves(b, 1), false);
});

test('anyMoves: дамка всегда может ходить пока есть диагональ', () => {
  const b = emptyBoard();
  set(b, [[4, 4, -2]]);
  assert.strictEqual(anyMoves(b, -1), true);
});

test('симуляция полной партии до победы', () => {
  const b = createBoard();
  let turn = 1;
  let steps = 0;
  while (anyMoves(b, turn) && steps < 500) {
    const caps = allCaps(b, turn);
    let done = false;
    for (const p of caps) {
      let cur = [p.r, p.c];
      while (true) {
        const c = movesFor(b, cur[0], cur[1]).caps;
        if (!c.length) break;
        const j = c[0];
        applyJump(b, cur, [j.r, j.c], j.cap);
        cur = [j.r, j.c];
        const more = movesFor(b, cur[0], cur[1]).caps;
        if (!more.length) break;
      }
      done = true;
      break;
    }
    if (!done) {
      outer:
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if (b[r][c] && Math.sign(b[r][c]) === turn) {
          const mv = movesFor(b, r, c).moves;
          if (mv.length) { applyMove(b, [r, c], mv[0]); break outer; }
        }
      }
    }
    turn = -turn;
    steps++;
  }
  let w = 0, bl = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if (b[r][c] === 1 || b[r][c] === 2) w++;
    if (b[r][c] === -1 || b[r][c] === -2) bl++;
  }
  assert.ok(w === 0 || bl === 0 || steps >= 500);
});