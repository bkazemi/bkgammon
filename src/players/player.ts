import fs from 'fs';

import { Dice, rollDice } from '../core/dice';
import { BoardView, Bar } from '../board/core';
import { Point } from '../board/point'
import log from '../log/log';

import type { PlayerColor, PlayerEngineAdapter, MovementDirection } from '../core/types';
import type { Orientation } from '../core/orientation';

export interface IPlayer {
  color: PlayerColor;
  name: string;
  dice: Dice;
  pipCount: number;
  //isBarEmpty(): boolean;
  bearOff(p: Point): void;
  rollDice(): void;
}

export class Player implements IPlayer {
  public dice: Dice;
  private bar: Bar;
  readonly o: Orientation;

  constructor(
    private board: BoardView,
    private engine: PlayerEngineAdapter,
    public color: PlayerColor,
    public checkersBorneOff = 0,
    public pipCount = 167,
  ) {
      this.bar = new Bar(board, this);

      this.o = this.board.orientationFor(this.color);
  }

  addToBar(capturedAt: point) {
    return this.bar.addToBar(capturedAt);
  }

  removeFromBar(dst: number) {
    return this.bar.removeFromBar(dst);
  }

  bearOff(p: Point): void {
    //p.removeChecker();

    //this.pipCount--;
    this.checkersBorneOff++;
  }

  rollDice(one?: boolean): void {
    this.dice = rollDice(one);
  }

  get forwardDir(): MovementDirection {
    return this.color === 'white'
      ? MovementDirection.Foward
      : MovementDirection.Backward;
  }

  get points(): Point[] {
    return this.board.pointsOf(this);
  }

  get barCheckerCount(): number {
    return this.bar.count;
  }

  get checkerCount(): number {
    return this.board.checkerCountOf(this);
  }

  get hasNoValidMoves(): boolean {
    return this.engine.noValidMovesFor(this);
  }

  canMoveTo(dst: Point): boolean {
    if (!dst) { //TODO: fix and rm, happening in noValidMovesFor()
      log.warn(`canMoveTo(): dst is falsy\n`);
      return false;
    }

    if (dst.color === this.color || dst.count < 2)
      return true;

    return false;
  }

  canCapture(dst: Point): boolean {
    if (dst.color !== this.color && dst.count === 1)
      return true;

    return false;
  }

  get canBearOff(): boolean {
    if (this.isInBar || !this.lastPoint)
      return false;

    return this.o.isInHome(this.lastPoint.index);
  }

  // NOTE: only used in bear mode
  isLastPointBeyond(p: Point): boolean {
    return this.color === 'white'
      ? this.lastPoint.index < p.index
      : this.lastPoint.index > p.index;
  }

  ownsPoint(pt: Point) {
    return this.color === pt.color;
  }

  // TODO: rm later
  entryPoint(die: number, offset?: Point | number): number {
    return this.board.entryPointOf(this, die, offset);
  }

  prevPoint(start: Point): Point {
    return this.board.prevPointOf(this, start);
  }

  nextPoint(start: Point): Point {
    return this.board.nextPointOf(this, start);
  }

  get lastPoint(): Point {
    return this.board.lastPointOf(this);
  }

  get isInBar(): boolean {
    return !this.bar.isEmpty();
  }

  get isTrappedInBar(): boolean {
    return this.engine.isTrappedInBar(this);
  }
}
