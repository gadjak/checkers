'use strict';

function inB(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

function emptyBoard() {
  return Array.from({ length: 8 }, () => Array(8).fill(0));
}

function createBoard() {
  const b = emptyBoard();
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++)
      if ((r + c) % 2 === 1) {
        if (r < 3) b[r][c] = -1;
        else if (r > 4) b[r][c] = 1;
      }
  return b;
}

function movesFor(board, r, c) {
  const p = board[r][c];
  if (!p) return { moves: [], caps: [] };
  const s = Math.sign(p), king = Math.abs(p) === 2;
  const caps = [], moves = [];
  const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of dirs) {
    const forward = king || (s === 1 ? dr === -1 : dr === 1);
    let rr = r + dr, cc = c + dc;
    while (inB(rr, cc) && !board[rr][cc]) {
      if (king || forward) moves.push([rr, cc]);
      if (!king) break;
      rr += dr; cc += dc;
    }
    if (inB(rr, cc) && board[rr][cc] && Math.sign(board[rr][cc]) !== s) {
      const lr = rr + dr, lc = cc + dc;
      if (inB(lr, lc) && !board[lr][lc]) caps.push({ r: lr, c: lc, cap: [rr, cc] });
      if (king) {
        let r2 = lr, c2 = lc;
        while (inB(r2, c2) && !board[r2][c2]) {
          if (r2 !== lr || c2 !== lc) caps.push({ r: r2, c: c2, cap: [rr, cc] });
          r2 += dr; c2 += dc;
        }
      }
    }
  }
  return { moves, caps };
}

function allCaps(board, s) {
  const res = [];
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++)
      if (board[r][c] && Math.sign(board[r][c]) === s) {
        const { caps } = movesFor(board, r, c);
        if (caps.length) res.push({ r, c, caps });
      }
  return res;
}

function anyMoves(board, s) {
  if (allCaps(board, s).length) return true;
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++)
      if (board[r][c] && Math.sign(board[r][c]) === s && movesFor(board, r, c).moves.length)
        return true;
  return false;
}

function applyMove(board, from, to) {
  const [fr, fc] = from, [tr, tc] = to;
  const p = board[fr][fc];
  board[fr][fc] = 0;
  let np = p;
  if (Math.abs(p) === 1 && (tr === 0 || tr === 7)) np = 2 * Math.sign(p);
  board[tr][tc] = np;
  return np;
}

function applyJump(board, from, to, cap) {
  const [fr, fc] = from, [tr, tc] = to;
  const p = board[fr][fc];
  board[fr][fc] = 0;
  board[cap[0]][cap[1]] = 0;
  let np = p;
  if (Math.abs(p) === 1 && (tr === 0 || tr === 7)) np = 2 * Math.sign(p);
  board[tr][tc] = np;
  return { piece: np, king: Math.abs(np) === 2 };
}

if (typeof module !== 'undefined')
  module.exports = { inB, emptyBoard, createBoard, movesFor, allCaps, anyMoves, applyMove, applyJump };