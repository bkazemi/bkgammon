import assert from 'assert';

import { BoardView, Board } from '../board/core';
import { Player } from '../players/player';
import { Point } from '../board/point';
import { validMove, validBearMove } from '../board/moves';
import { terminate } from '../util';

import log, { printLocalStack } from '../log/log';

import type { PlayerEngineAdapter } from '../type';

export default class GameEngine implements PlayerEngineAdapter {
  curPlayer?: Player;
  players: Player[];

  constructor(private board: BoardView) {
    this.curPlayer = undefined;
    this.players = [
      new Player(board, this, 'white'),
      new Player(board, this, 'black'),
    ];
  }

  writePips(prevPipCount: number, diff: number): void {
    const curP = this.curPlayer;
    const otherP = this.otherPlayer;

    log.debug(`<pip> ${curP.color}: ${prevPipCount} => ${curP.pipCount} (${diff}) | ${otherP.color}: ${otherP.pipCount}\n`);
  }

  // XXX rm later
  assertPipCount(p?: Player) {
    if (!p)
      p = this.curPlayer;

    const barPips = p.barCheckerCount * 24;

    const expected = p.points
      .reduce((sum, pt) => sum + this.board.pointDistToEnd(pt) * pt.count, 0)
      + barPips;

    if (p.pipCount !== expected) {
      throw new Error(`pip mismatch! ${p.color}: actual=${p.pipCount}, expected=${expected}`);
    }

    log.debug(`no pip mismatch for ${p.color} actual=${p.pipCount} expected=${expected}`);
  }

  assertPipCounts(): void {
    for (const p of this.players)
      this.assertPipCount(p);
  }

  tryMove(src: Point, dst: Point, bearDist, endOfTurnCB?: () => void): MoveResult {
    if (this.curPlayer.canBearOff) {
      log.info(`${this.curPlayer.color} CBA | lastPoint: ${this.curPlayer.lastPoint.index} bearDist: ${bearDist}\n`);
      if (bearDist)
        dst = bearDist;
    }

    const move = (this.curPlayer.canBearOff ? validBearMove : validMove)(
      this.board, this.curPlayer, src, dst
    );

    let wasInBar = false;
    if (move.ok) {
      if (this.curPlayer.isInBar) {
        this.curPlayer.removeFromBar(move.dist);
        wasInBar = true;
      } else {
        // remove from intermediate points in multi move
        this.removeIntermediatePointsOf(this.curPlayer, src, move.diceUsed);
        src.removeChecker();
      }

      // rm dice used
      for (const idx of [...move.diceUsed].sort((a, b) => b - a))
        this.curPlayer.dice.splice(idx, 1);

      if (move.bear) {
        this.curPlayer.bearOff();
      } else {
        if (this.curPlayer.canCapture(dst)) {
          assert(dst.count === 1);

          this.otherPlayer.addToBar(dst);
          dst.removeChecker();
        }

        dst.addChecker(this.curPlayer);
      }

      const prevPipCount = this.curPlayer.pipCount;
      // bar 'point' is not part of on board pip calc,
      // so we make sure that is dist-1
      this.curPlayer.pipCount -= move.dist - (wasInBar ? 1 : 0);

      this.writePips(prevPipCount, move.dist);

      log.info(`curP: ${this.curPlayer.color} dice now: ${this.curPlayer.dice}\n`);

      if (!this.curPlayer.pipCount) {
        log.info(`game over, ${this.curPlayer.color} wins\n`);
        terminate();
      }

      this.postMove(endOfTurnCB);

      return move;
    } else {
      return { ok: false, error: `bad move: ${this.curPlayer?.color} ${move} ${move.error}` };
    }
  }

  postMove(cb: () => void): { turnOver: boolean, reason: string } {
    if (!this.curPlayer.dice.length) {
      this.swapCurPlayer();
      cb();
    }

    if (this.curPlayer.isInBar && this.curPlayer.isTrappedInBar) {
      log.info(`${this.curPlayer.color} is trapped. dice ${this.curPlayer.dice}\n`);
      this.swapCurPlayer();
      cb();
    }

    // TODO FIXME: need to handle when only one valid bar move
    if (!this.curPlayer.canBearOff && this.curPlayer.hasNoValidMoves) {
      log.info(`${this.curPlayer.color} has no valid moves. dice ${this.curPlayer.dice}\n`);
      this.swapCurPlayer();
      cb();
    }
  }

  noValidMovesFor(p: Player): Point {
    return !this.board.pointsOf(p)
      .some(pt => {
          try {
          return p.dice.some(
            d => p.canMoveTo(this.board.pointAt(p.color === 'white' ? pt.index + d : pt.index - d))
          );
          } catch (e) {
            log.error(`! ${e} ! pt.index: ${pt.index} p: ${p.color} p.d: ${p.dice}\n`);
            //printLocalStack();
            return false;
          }
      });
  }

  removeIntermediatePointsOf(p: Player, start: Point, diceUsed: number[]): void {
    let curPoint = start.index;
    for (const d of diceUsed.slice(0, -1).map(idx => p.dice[idx])) {
      curPoint = p.entryPoint(d, curPoint);

      const pt = this.board.pointAt(curPoint);
      if (p.canCapture(pt)) {
        assert(pt.count === 1);

        this.otherPlayer.addToBar(pt);

        log.debug(`canCap: d: ${d} curPoint: ${curPoint} pt.idx ${pt.index}\n`);

        pt.removeChecker();
      } else {
        log.debug(`!canCap: d: ${d} curPoint: ${curPoint} pt.idx ${pt.index}\n`);
      }
    }
  }

  get otherPlayer(): Player {
    if (!this.curPlayer)
      throw new Error("no curPlayer");

    return this.curPlayer === this.players[0]
      ? this.players[1]
      : this.players[0];
  }

  swapCurPlayer(): void {
    this.curPlayer = this.otherPlayer;
    this.curPlayer.rollDice();
  }

  isTrappedInBar(p: Player): boolean {
    for (const d of p.dice) {
      const point = this.board.pointAt(p.entryPoint(d));

      assert(point, p.dice);

      if (!(point.count > 1 && point.color !== p.color))
        return false;
    }

    return true;
  }
}
