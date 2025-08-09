import terminalKit from 'terminal-kit';

import { Player, entryPoint } from './players/player';
import board from '../board/core';
import Point from '../board/point';
import GameEngine from '../core/engine';

import log, { printLocalStack } from '../log/log';
import { terminate } from '../util';

const term = terminalKit.terminal;

const exit = () => {
  terminate(() => term.grabInput(false));
}

process.on('SIGWINCH', () => {
  //process.exit();
  term.emit('resize');
});

term.grabInput();

// these are unified 'visual' directions rather than
// the per-player logical directions, which are opposites
enum Direction {
  Up = -12,
  Down = 12,
  Left = -1,
  Right = 1,
}

export default class CLI {
  _selectedPoint?: Point;

  prevPoint?: Point;
  srcPoint?: Point;
  dstPoint?: Point;
  bearDist?: number;

  engine: GameEngine;

  screen: Object;

  constructor(public engine: GameEngine) {
    this.screen = this.generateScreenConstants();

    // bind these so that we can use them in a ternary
    // XXX make a simpler solution later
    this.moveToPoint = this.moveToPoint.bind(this);
    this.moveToPointWhileInBar = this.moveToPointWhileInBar.bind(this);
  }

  generateScreenConstants(): Object {
      const termW = term.width;
      const termH = term.height;

      const padding = 2;
      const gap = 4;

      const usableWidth = termW - padding * 2 - gap;
      const rectW = ~~(usableWidth / 2);
      const rectH = ~~(termH * 0.8);

      const wGap = ~~(rectW / 6);

      const y = ~~((termH - rectH) / 2);
      const leftX = padding;
      const rightX = (leftX + rectW + gap);

      return {
        termW, termH,

        padding, gap, wGap,

        usableWidth,

        rectW, rectH,

        y, leftX, rightX,
      };
  }

  drawTriangleOutline(
    xCenter: number,
    yStart: number,
    width: number,
    height: number,
    downward: boolean,
    color: (str: string) => void
  ): void {
    // ensure odd base width
    if (width % 2 === 0) width--;

    const halfBase = Math.floor(width / 2);
    const baseLeft = xCenter - halfBase;

    // draw the base
    //term.moveTo(baseLeft, yStart);
    //color('-'.repeat(width));

    // choose slash chars
    const leftSlash  = downward ? '\\' : '/';
    const rightSlash = downward ? '/' : '\\';

    // draw each row
    for (let row = 1; row <= height; row++) {
      const y = downward
        ? yStart + row
        : yStart - row;

      if (row === 1) {
        // second‐to‐bottom row: full base width
        term.moveTo(baseLeft, y);
        color(leftSlash + ' '.repeat(width - 2) + rightSlash);

      } else if (row <= halfBase) {
        // slope rows: inset one unit per row
        const inset    = row - 1;
        const rowWidth = width - inset * 2;
        const left     = baseLeft + inset;

        term.moveTo(left, y);
        color(
          leftSlash +
          ' '.repeat(rowWidth - 2) +
          rightSlash
        );

      } else if (row === halfBase+1) {
        // tip
        term.moveTo(xCenter, y);
        color('.');
      }
    }
  }

  drawRect(x: number, y: number, w: number, h: number): void {
    term.styleReset().bgBlack();

    term.moveTo(x, y)(`┌${'─'.repeat(w - 2)}┐`);
    for (let i = 1; i < h - 1; i++) {
      term.moveTo(x, y + i)(`│${' '.repeat(w - 2)}│`);
    }
    term.moveTo(x, y + h - 1)(`└${'─'.repeat(w - 2)}┘`);
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    for (let i = 0; i < h; i++) {
      term.moveTo(x, y + i);
      term.eraseLineAfter(); // clear everything to the right of x
    }
  }

  drawBoard(): void {
    term.saveCursor().styleReset.bgBlack();

    const sc = this.screen;

    // clear and draw the outer rectangles
    this.clearRect(sc.leftX,  sc.y,     sc.rectW, sc.rectH);
    this.clearRect(sc.rightX, sc.y,     sc.rectW, sc.rectH);
    this.drawRect(sc.leftX,   sc.y,     sc.rectW, sc.rectH);
    this.drawRect(sc.rightX,  sc.y,     sc.rectW, sc.rectH);

    // compute triangle dimensions (odd width for perfect centering)
    let triW = sc.wGap - 1;
    if (triW % 2 === 0) triW--;

    // figure out the max size we can draw without crossing the midpoint
    // (reserve 1 row of padding)
    const maxDim = Math.floor(sc.rectH / 2) - 1;

    // if our base is wider than that, shrink it and use the same for height
    if (triW > maxDim) triW = maxDim;
    const triH = triW;

    // draw 6 downward‐pointing spikes on left
    for (let i = 0; i < 6; i++) {
      const cx = sc.leftX  + 1 + i * sc.wGap + Math.floor(triW / 2);
      const cy = sc.y + 1;
      this.drawTriangleOutline(cx, cy, triW, triH, true,  term.white);
    }

    // draw 6 upward‐pointing spikes on left
    for (let i = 0; i < 6; i++) {
      const cx = sc.leftX  + 1 + i * sc.wGap + Math.floor(triW / 2);
      const cy = sc.y + sc.rectH - 2;
      this.drawTriangleOutline(cx, cy, triW, triH, false, term.white);
    }

    // draw 6 downward‐pointing spikes on right
    for (let i = 0; i < 6; i++) {
      const cx = sc.rightX + 1 + i * sc.wGap + Math.floor(triW / 2);
      const cy = sc.y + 1;
      this.drawTriangleOutline(cx, cy, triW, triH, true,  term.white);
    }

    // draw 6 upward‐pointing spikes on right
    for (let i = 0; i < 6; i++) {
      const cx = sc.rightX + 1 + i * sc.wGap + Math.floor(triW / 2);
      const cy = sc.y + sc.rectH - 2;
      this.drawTriangleOutline(cx, cy, triW, triH, false, term.white);
    }

    this.drawCheckers(sc.leftX  + 1, sc.y + 1, sc.rectW, sc.rectH, true);
    this.drawCheckers(sc.rightX + 1, sc.y + 1, sc.rectW, sc.rectH, false);

    this.drawBar(board, sc.usableWidth, sc.rectH);

    term.restoreCursor();
  }

  drawBoardOld(): void {
    term.saveCursor().styleReset.bgBlack();

    const sc = this.screen;

    this.clearRect(sc.leftX, sc.y, sc.rectW, sc.rectH);
    this.clearRect(sc.rightX, sc.y, sc.rectW, sc.rectH);

    this.drawRect(sc.leftX, sc.y, sc.rectW, sc.rectH);
    this.drawRect(sc.rightX, sc.y, sc.rectW, sc.rectH);

    this.drawCheckers(sc.leftX+1, sc.y+1, sc.rectW, sc.rectH, true);
    this.drawCheckers(sc.rightX+1, sc.y+1, sc.rectW, sc.rectH, false);

    let triW = sc.wGap - 1;
    const triH = ~~(sc.rectH / 3);

    // ensure triangle width is odd for symmetry
    if (triW % 2 === 0) triW--;

    // draw 6 downward-pointing triangles on left
    for (let i = 0; i < 6; i++) {
      const cx = sc.leftX + 1 + i * sc.wGap + ~~(triW / 2);
      const cy = sc.y + 1;
      this.drawTriangleOutline(cx, cy, triW, triH, true, term.white);
    }

    // draw 6 upward-pointing triangles on left
    for (let i = 0; i < 6; i++) {
      const cx = sc.leftX + 1 + i * sc.wGap + ~~(triW / 2);
      const cy = sc.y + sc.rectH - 2;
      this.drawTriangleOutline(cx, cy, triW, triH, false, term.white);
    }

    // repeat on right
    for (let i = 0; i < 6; i++) {
      const cx = sc.rightX + 1 + i * sc.wGap + ~~(triW / 2);
      const cy = sc.y + 1;
      this.drawTriangleOutline(cx, cy, triW, triH, true, term.white);
    }
    for (let i = 0; i < 6; i++) {
      const cx = sc.rightX + 1 + i * sc.wGap + ~~(triW / 2);
      const cy = sc.y + sc.rectH - 2;
      this.drawTriangleOutline(cx, cy, triW, triH, false, term.white);
    }

    this.drawBar(board, sc.usableWidth, sc.rectH);

    term.restoreCursor();
  }

  moveToPoint(point: Point | number): Point {
    const idx = Math.clamp(point.index ?? point, 0, board.points.length - 1);

    //log.debug(`idx: ${idx} p ${point.index ?? point}`);

    const sc = this.screen;

    const y = sc.y + 1;
    const leftX = sc.leftX + 1;
    const rightX = sc.rightX + 1;

    // compute center‐offset under each triangle
    const triW         = sc.wGap - 1;
    const centerOffset = ~~(triW / 2);

    const quadrant = ~~(idx / 6);
    const quadrantMap = [
      { x: rightX, yOffset: 0,            gapFn: (idx: number) => 5 - idx  }, // q0: top right
      { x: leftX,  yOffset: 0,            gapFn: (idx: number) => 11 - idx }, // q1: top left
      { x: leftX,  yOffset: sc.rectH - 3, gapFn: (idx: number) => idx - 12 }, // q2: bottom left
      { x: rightX, yOffset: sc.rectH - 3, gapFn: (idx: number) => idx - 18 }, // q3: bottom right
    ];

    const { x, yOffset, gapFn } = quadrantMap[quadrant];
    const compGap = sc.wGap * gapFn(idx);

    this.writeTo(`idx: ${idx} rx:${rightX} gap:${compGap} y:${y}`);
    term.green.moveTo(x + compGap + centerOffset, y + yOffset);

    return board.points[idx];
  }

  drawCheckersOld(x: number, y: number, w: number, h: number, isLeft: boolean): void {
    const wGap = ~~(w / 6);

    const drawRow = (indices: number[], baseY: number, reverse: boolean) => {
      let gap = 0;
      for (const idx of indices) {
        const pt = board.points[idx];
        term.styleReset().bgBlack();

        if (!pt.count) {
          term.white.moveTo(x + gap, baseY)('n');
        }

        for (let j = 0; j < pt.count; d++) {
          const drawY = reverse ? baseY - j : baseY + j;
          term[pt.color === 'black' ? 'red' : 'blue'].moveTo(x + gap, drawY)('O');
        }

        gap += wGap;
      }
    };

    if (isLeft) {
      drawRow([11,10,9,8,7,6], y, false);
      drawRow([12,13,14,15,16,17], y + h - 3, true);
    } else {
      drawRow([5,4,3,2,1,0], y, false);
      drawRow([18,19,20,21,22,23], y + h - 3, true);
    }
  }

  drawCheckers(x: number, y: number, w: number, h: number, isLeft: boolean): void {
    const wGap         = ~~(w / 6);
    const triW         = wGap - 1;
    const centerOffset = ~~((triW-1) / 2);

    const drawRow = (indices: number[], baseY: number, reverse: boolean) => {
      for (let idx = 0; idx < indices.length; idx++) {
        const pt = board.points[indices[idx]];
        const cx = x + idx * wGap + centerOffset; // center of the triangle

        term.styleReset().bgBlack();
        if (!pt.count) {
          term.white.moveTo(cx, baseY)('n');
        }
        for (let j = 0; j < pt.count; j++) {
          const drawY = reverse ? baseY - j : baseY + j;
          term[pt.color === 'black' ? 'red' : 'blue']
              .moveTo(cx, drawY)('O');
        }
      }
    };

    if (isLeft) {
      drawRow([11,10,9,8,7,6],    y,       false);
      drawRow([12,13,14,15,16,17], y + h - 3, true);
    } else {
      drawRow([5,4,3,2,1,0],      y,       false);
      drawRow([18,19,20,21,22,23], y + h - 3, true);
    }
  }

  drawBar(board: Board, w: number, h: number): void {
    const midX = ~~(w / 2);
    const midY = ~~(h / 2);

    const barSpacing = 2; // horizontal spacing between the two bars

    for (const p of this.engine.players) {
      const bar = p.bar;
      if (!bar.count) continue;

      const color = p.color === 'black' ? 'red' : 'blue';
      const x = midX + (p.color === 'white' ? -barSpacing : barSpacing);
      const yStart = midY - bar.count;

      for (let idx = 0; idx < bar.count; idx++)
        term[color].moveTo(x, yStart + idx)('O');
    }
  }

  printDice(p: Player): void {
    this.writeTo(`${p.color} ${p.dice}`, term.height-2);
  }

  writeTo(msg: any, y?: number): void {
    if (y === undefined)
      y = term.height;

    term
      .saveCursor()
      .white
      .moveTo(0, y)
      .eraseLine()(msg)
      .restoreCursor();
  }

  get selectedPoint() {
    return this._selectedPoint;
  }

  set selectedPoint(value: number | undefined) {
    //log.debug(`selectedPoint was set to ${value}\n`);
    //printLocalStack();
    this._selectedPoint = value;
    return this._selectedPoint;
  }

  clearState(clearSelectedPoint?: boolean): void {
    this.srcPoint = this.dstPoint = this.bearDist = undefined;

    if (clearSelectedPoint)
      this.selectedPoint = undefined;
  }

  swapPlayers(): void {
    this.prevPoint = undefined;

    if (this.engine.curPlayer.isInBar)
      this.selectedPoint = this.moveToPoint(this.engine.curPlayer.color === 'white' ? 0 : board.points.length-1);
    else
      this.selectedPoint = this.moveToPoint(this.engine.curPlayer.lastPoint);

    this.printDice(this.engine.curPlayer);
  }

  moveToPointWhileInBar(num: number): Point {
    const beg = 0;
    const end = board.points.length-1;

    // NOTE: OOO checked and corrected in moveToPoint(), this is crucial
    const newPointIdx = this.engine.curPlayer.color === 'white'
      ? Math.min(beg + 5, num)
      : Math.max(end - 5, num > 9 ? num : end - num); // < 9 is when [0-9] is pressed

    //log.debug(`b ${beg} e ${end} num ${num} npidx ${newPointIdx}\n`);

    this.prevPoint = this.selectedPoint;
    this.selectedPoint = this.moveToPoint(newPointIdx);

    //log.debug(`this.selectedPoint: ${!!this.selectedPoint}\n`);
    return this.selectedPoint;
  }

  private navigateSelection(direction: Direction, onlyOwned = false): void {
    const p = this.engine.curPlayer;

    // first‐time: pick start index
    if (!this.selectedPoint) {
      this.selectedPoint = this.moveToPoint(
        onlyOwned
          ? p.lastPoint
          : (p.color === 'white' ? 0 : board.points.length - 1)
      );
      return;
    }

    this.prevPoint = this.selectedPoint;

    // bar logic
    if (p.isInBar) {
      this.selectedPoint = this.moveToPointWhileInBar(
        this.selectedPoint.index + direction
      );
      return;
    }

    if (this.selectedPoint.index < 12) {
      // only move up from bottom half
      if (direction === Direction.Up)
        return;

      // flip direction on top half
      direction = -direction
    }

    if (onlyOwned) {
      // XXX we need to 'flip' black because they move
      // backwards in the point array, which makes their
      // left and rights backwards
      if (p.color === 'black')
          direction = -direction;

      const nextPt = direction === Direction.Right
        ? p.nextPoint(this.selectedPoint)
        : p.prevPoint(this.selectedPoint);
      this.selectedPoint = this.moveToPoint(nextPt);
      return;
    } else {
      // full‐board steps
      this.selectedPoint = this.moveToPoint(
        this.selectedPoint.index + direction
      );
    }
  }


  private navigateSelectionOld(delta: number, onlyOwned = false): void {
    const p = this.engine.curPlayer;

    if (!this.selectedPoint) {
      // first‐time start positions
      this.selectedPoint = this.moveToPoint(
        onlyOwned
          ? p.lastPoint
          : (p.color === 'white' ? 0 : board.points.length - 1)
      );

      return;
    }

    this.prevPoint = this.selectedPoint;

    if (this.selectedPoint && p.isInBar) {
      // still use bar logic when in bar
      this.selectedPoint = this.moveToPointWhileInBar(
        this.selectedPoint.index + delta
      );
    } else if (onlyOwned) {
      // hop only between owned points
      const nextPt = delta > 0
        ? p.nextPoint(this.selectedPoint)
        : p.prevPoint(this.selectedPoint);
      this.selectedPoint = this.moveToPoint(nextPt);
    } else {
      // cycle through all points
      const isTop = this.selectedPoint.index < 12;
      this.selectedPoint = this.moveToPoint(
        this.selectedPoint.index + (isTop ? -delta : delta)
      );
    }
  }

  initKeyHandler(): void {
    // XXX move
    term.on('resize', () => {
      if (term.width < 80 || term.height < 30) {
        term.clear().styleReset();
        term.moveTo(1,1);
        term(`window too small (${term.width}x${term.height}. please resize to at least 80x30`);
      } else {
        this.drawBoard();
      }
    });

    term.on('key', (name, matches, data) => {
      if (/[0-9]+/.test(name)) {
        let beg = 0;
        let end = board.points.length-1;

        const num = Number(name);

        if (this.engine.curPlayer.isInBar) {
          this.moveToPointWhileInBar(num);
          return;
        }

        if (this.engine.curPlayer.canBearOff) {
          log.info(`${this.engine.curPlayer.color} CBA 0-9 | lastPoint: ${this.engine.curPlayer.lastPoint.index}\n`);
          beg--, end++;
        }

        const curPointIdx = this.selectedPoint?.index ?? 0;
        const newPointIdx = this.engine.curPlayer?.color === 'white'
          ? Math.min(end, curPointIdx + num)
          : Math.max(beg, curPointIdx - num);

        if (newPointIdx == -1 || newPointIdx == board.points.length) { // bear off mode
          log.info(`${this.engine.curPlayer.color} in bear off mode | curPt: ${curPointIdx}\n`);
          this.bearDist = num;
          this.prevPoint = undefined;
          this.selectedPoint = board.pointAt(curPointIdx);
        } else {
          this.prevPoint = this.selectedPoint;
          this.selectedPoint = this.moveToPoint(newPointIdx);
        }

        return;
      }

      switch (name) {
      case 'P':
        //drawTo()

        const printStats = (p) =>
          `${p.color}: ${p.points.map(pt => pt.index)} chkcnt: ${p.checkerCount} bchkcnt ${p.barCheckerCount} pipcnt: ${p.pipCount}\n`;

        log.info('\n\n'+
          printStats(this.engine.curPlayer) +
          printStats(this.engine.otherPlayer)
        );

        break;
      case 's':
        if (this.srcPoint)
          this.selectedPoint = this.moveToPoint(this.srcPoint);

        break;
      case 'p':
        if (this.prevPoint) {
          this.selectedPoint = this.moveToPoint(this.prevPoint);
          this.prevPoint = undefined;
        }

        break;
      case 'a':
        this.navigateSelection(Direction.Left, true);

        break;
      case 'd':
        this.navigateSelection(Direction.Right, true);

        break;
      case 'q':
        exit();
        break;
      case 'r':
        this.drawBoard();
        break;
      case 'ESCAPE':
        if (this.srcPoint) {
          this.srcPoint = this.dstPoint = undefined;
          this.writeTo('', term.height-1);
        }

        break;
      case 'LEFT':
        this.navigateSelection(Direction.Left);

        break;
      case 'RIGHT':
        this.navigateSelection(Direction.Right);

        break;
      case 'UP':
        this.navigateSelection(Direction.Up);

        break;
      case 'DOWN':
        this.navigateSelection(Direction.Down);

        break;
      case 'ENTER':
        if (!this.selectedPoint) {
          log.debug('enter no sel point\n');
          break;
        }

        if (this.engine.curPlayer.isInBar)
          this.srcPoint = this.engine.curPlayer.color === "white" ? board.whiteBarPoint : board.blackBarPoint;

        if (!this.srcPoint) {
          this.srcPoint = this.selectedPoint;
          this.writeTo(`src: ${this.srcPoint.index}`, term.height-1);
        } else if (!this.dstPoint) {
          this.dstPoint = this.selectedPoint;
          this.writeTo(`dst: ${this.dstPoint?.index}`, term.height-1);
          log.info(`dst: ${this.dstPoint?.index}\n`);
          try {
            const move = this.engine.tryMove(
              this.srcPoint, this.dstPoint, this.bearDist, () => {
                //this.engine.assertPipCounts();
                this.swapPlayers();
              }
            );

            if (move.ok) {
              this.writeTo(`${this.srcPoint.index} => ${this.dstPoint?.index} valid. diceUsed: ${move.diceUsed}`);
            } else {
              this.writeTo(move.error || 'bad move');
            }

            //this.engine.assertPipCounts();

            this.drawBoard();
          } catch (e) {
            this.writeTo(`bad move: ${e}`, term.height-1);
            log.error(`bad move: ${e}`);
            printLocalStack(e.stack);
            //this.prevPoint = this.srcPoint = this.dstPoint = undefined;
          } finally {
            try { this.engine.assertPipCounts(); } catch(e) { log.error(e.message); this.writeTo(e, term.height-1); };
            log.debug(`! finally\n`);
            this.clearState(false);
          }
        } else { // sanity check
          log.error('! enter src && dst truthy');
        }
        break;
      }
    });
  }
}
