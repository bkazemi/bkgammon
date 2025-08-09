import Player from '../players/player';
import log from '../log/log';

import Point from '../board/point';

import type { MoveResult } from '../core/types';

function prelimMoveChecks(board: Object, player: Player, src: Point, dst: Point): MoveResult {
  if (!player.ownsPoint(src))
    throw new Error(`invalid player ${player.color} acted on src point ${src.index}`);

  if (!player.dice || !player.dice.length)
    return { ok: false, error: "no dice left to use" };

  // XXX
  if (!dst) {
    const dist = player.color === 'white'
      ? board.points.length - src.index
      : src.index + 1;

    //log.debug(`!dist === ${dist} src.idx ${src.index}\n`);
    log.debug(`!dist\n`);

    return { ok: true };
  }

  if (src === dst)
    throw new Error(`d=s? ${dst===src} player ${player.color}: source and destination points are the same`);

  const dir = player.color === 'white' ? 1 : -1;
  const dist = dir * (dst.index - src.index);

  if (dist <= 0)
    return { ok: false, error: 'invalid direction' };

  return { ok: true, dir, dist };
}

// (must be) called when all checkers in home.
export function validBearMove(board: Object, player: Player, src: Point, dst: Point | number): MoveReturn {
  log.debug('! in validBearMove()\n');

  // FIXME: super ugly, do it differently
  if (dst instanceof Point) {
    log.debug(`SRC ${src.index} DST ${dst.index}\n`);
    return validMove(board, player, src, dst);
  }

  const prelimChk = prelimMoveChecks(board, player, src);
  if (!prelimChk.ok) return prelimChk;

  const dieIdx = player.dice.indexOf(dst);
  if (dieIdx === -1)
    return {ok: false, error: `no matching die for dist ${dst}`};

  log.debug(`src: ${src.index} dst: ${dst} pointDistToEnd: ${board.pointDistToEnd(src)}\n`)

  if (dst === board.pointDistToEnd(src) || !player.isLastPointBeyond(src)) {
    log.debug(`${dst} === ${board.pointDistToEnd(src)} || ${player.lastPoint.index} <= ${src.index}\n`);
    return {ok: true, diceUsed: [dieIdx], dist: board.pointDistToEnd(src), bear: true };
  }

  return {ok: false, error: `last point (${player.lastPoint.index}) > src (${src.index})`};
}

export function validMove(board: Object, player: Player, src: Point, dst: Point): MoveReturn {
  log.debug('! in validMove()\n');

  const prelimChk = prelimMoveChecks(board, player, src, dst);
  if (!prelimChk.ok) return prelimChk;

  if (!player.canMoveTo(dst))
    throw new Error(`player ${player.color}: dst point ${dst.index} is blocked`);

  for (const perm of generateDicePerms(player.dice, true)) {
    const used = perm.map(idx => player.dice[idx]);
    const sum = used.reduce((a, b) => a + b, 0);

    if (sum !== prelimChk.dist) {
      log.debug(`${player.color} sum !== dist ${sum} ${prelimChk.dist} used: ${used}\n`);
      continue;
    }

    let blocked = false;

    let cur = src.index;
    for (const step of used.slice(0, -1)) {
      cur += prelimChk.dir * step;

      // for bar logic now
      if (cur < 0 || cur >= board.points.length) {
        log.debug(`${player.color} OOO blk ${point?.index} | perm: ${perm} | used: ${used} | sum: ${sum}\n`);
        blocked = true;
        break;
      }

      const point = board.points[cur];
      if (!player.canMoveTo(point)) {
        log.debug(`${player.color} blk ${point?.index} | perm: ${perm} | used: ${used} | sum: ${sum}\n`);
        blocked = true;
        break;
      }
    }

    if (!blocked)
      return { ok: true, diceUsed: perm, dist: prelimChk.dist };
  }

  log.debug(`bad perms: ${JSON.stringify(generateDicePerms(player.dice))}\n`)

  return { ok: false, error: `no valid move for distance ${prelimChk.dist}` };
}

// returns 2d array of all possible dice indice permutations
function generateDicePerms(dice: Dice, byIndex?: boolean): number[][] {
  const perms: number[][] = [];

  const dfs = (path: number[], rest: number[]) => {
    if (path.length) perms.push(path);

    for (let idx = 0; idx < rest.length; idx++)
      dfs([...path, rest[idx]], [...rest.slice(0, idx), ...rest.slice(idx + 1)]);
  };

  dfs([], byIndex ? dice.map((_, idx) => idx) : dice);

  return perms;
}
