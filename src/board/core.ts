import { Player } from '../players/player';
import Point from './point';
import log, { printLocalStack } from '../log/log';

import type { PlayerColor } from '../core/types';
import { makeOrientations, Orientation } from '../core/orientation';

export class Bar {
  constructor(
    private board: BoardView,
    private player: Player,
    public count = 0,
  ) {}

  addToBar(capturedAt: Point): void {
    const pipBefore = this.board.pointDistToEnd(capturedAt);

    log.debug(`<pip> ${this.player.color} pb4 ${pipBefore} ${this.player.pipCount} => ${(this.player.pipCount-pipBefore)+24}\n`)

    this.player.pipCount -= pipBefore;
    this.player.pipCount += 24;
    this.count++;
  }

  removeFromBar(dist: number): void {
    if (!dist)
      throw new Error("bad dist");

    //log.debug(`<pip> ${this.player?.color} dist ${dist} ${this.player.pipCount} => ${this.player.pipCount - dist}`);
    //this.player.pipCount -= dist;
    this.count--;
  }

  isEmpty(): boolean {
    return !this.count;
  }
}

export interface BoardView {
  readonly entryPointOf(p: Player, die: number, offset?: Point | number): number;
  readonly pointAt(idx: number): Point;
  readonly pointsOf(p: Player): Point[];
  readonly prevPointOf(p: Player): Point;
  readonly nextPointOf(p: Player): Point;
  readonly lastPointOf(p: Player): Point;

  readonly pointDistToEnd(pt: Point): number;
  readonly checkerCountOf(p: Player): number;

  readonly orientationFor(color: PlayerColor): Orientation;
}

export class Board implements BoardView {
  points: Point[];
  whiteBarPoint: Point;
  blackBarPoint: Point;
  curPoint?: Point;

  private static readonly orientations = makeOrientations({
    points: 24, // XXX
    whiteHome: [18, 23],
    whiteRel0Index: 0,
    whiteBearOffIndex: 23,
  });

  private static readonly O = {
    white: Board.orientations.forColor('white'),
    black: Board.orientations.forColor('black'),
  };

  orientationFor(color: PlayerColor): Orientation {
    return Board.orientations.forColor(color);
  }

  constructor() {
    this.setupPoints();

    // XXX: terrible! fix later!
    this.whiteBarPoint = new Point('white', 0, -1); // TODO: clean this up later
    this.blackBarPoint = new Point('black', 0, 24); // TODO: clean this up later

    this.curPoint = undefined;
  }

  private setupPoints() {
    this.points = Array.from({ length: 24 }, () => new Point('', 0));

    const end = this.points.length - 1;

    this.points[0] = new Point('white', 2);
    this.points[end] = new Point('black', 2);

    this.points[0 + 5] = new Point('black', 5);
    this.points[end - 5] = new Point('white', 5);

    this.points[0 + 7] = new Point('black', 3);
    this.points[end - 7] = new Point('white', 3);

    this.points[0 + 11] = new Point('white', 5);
    this.points[end - 11] = new Point('black', 5);

    for (let idx = 0; idx < this.points.length; idx++)
      this.points[idx].index = idx;
  }

  pointDistToStart(pt: Point): number {
    if (!pt.color)
      throw new Error('empty point');

    const o = this.orientationFor(pt.color);

    return Math.abs(pt.index - o.rel0Index) + 1;
  }

  pointDistToEnd(pt: Point): number {
    if (!pt.color)
      throw new Error('empty point');

    const o = this.orientationFor(pt.color);

    return Math.abs(pt.index - o.bearOffIndex) + 1;
  }

  // BoardView impl

  pointAt(idx: number): Point {
    if (idx < 0 || idx > this.points.length-1)
      throw new Error(`pointAt called with invalid index (${idx})`);

    return this.points[idx];
  }

  pointsOf(p: Player): Point[] {
    return this.points
      .filter(pt => pt.color === p.color);
  }

  checkerCountOf(p: Player): number {
    return this.pointsOf(p).reduce((sum, pt) => sum + pt.count, 0);
  }

  forwardIndex(p: Player, from: number, dist: number): number {
    return from + p.forwardDir * dist;
  }

  entryPointOf(p: Player, die: number, offset?: Point | number): Point {
    if (offset !== undefined) {
      offset = offset.index ?? offset;

      return p.color === 'white'
        ? offset + die
        : offset - die;
    }

    return p.color === "white"
        ? die - 1
        : this.points.length - die;
  }

  prevPointOf(p: Player, start: Point): Point {
    if (!start)
      return p.lastPoint;

    let b;
    if (p.color === 'white')
      b = this.points.slice(0, start.index);
    else
      b = this.points.slice(start.index + 1);

    return b.filter(pt => pt.color === p.color).at(p.color === 'white' ? -1 : 0) || start;
  }

  nextPointOf(p: Player, start: Point): Point {
    if (!start)
      return p.lastPoint;

    let b;
    if (p.color === 'white')
      b = this.points.slice(start.index + 1);
    else
      b = this.points.slice(0, start.index);

    return b.filter(pt => pt.color === p.color).at(p.color === 'white' ? 0 : -1) || start;
  }

  lastPointOf(p: Player): Point {
    return p
      .points
      .at(p.color === 'white' ? 0 : -1);
  }
}

const board = new Board();

export default board;
