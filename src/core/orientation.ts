import type { PlayerColor } from './types';

export type PointIdx = number;
export type RelIdx   = number;
export type DieVal   = 1|2|3|4|5|6;

/*
 * direction in absolute index space (0..P-1):
 * Forward = +1 (toward increasing absolute index)
 * Backward = -1 (toward decreasing absolute index)
 * this is rules-forward, not screen-forward
 */
export const Forward = 1 as const;
export const Backward = -1 as const;
export type AbsDir = typeof Forward | typeof Backward;
export const invert = (dir: Dir): Dir => (dir === Forward: Backward : Forward);
export const stepBy = (dir: Dir, n: number) => dir * n;

export interface Orientation {
  readonly color: PlayerColor;
  readonly dir: AbsDir;            // forward sign in absolute indices
  readonly rel0Index: PointIdx;    // abs index where relative 0 maps
  readonly bearOffIndex: PointIdx; // abs index where bearing off happens
  readonly homeStart: PointIdx;    // abs inclusive
  readonly homeEnd: PointIdx;      // abs inclusive

  toRel(abs: PointIdx): RelIdx;
  toAbs(rel: RelIdx): PointIdx;
  step(fromAbs: PointIdx, die: DieVal): PointIdx;
  entryFromBar(die: DieVal): PointIdx;
  inHome(abs: PointIdx): boolean;
  toViewer(abs: PointIdx, viewer: PlayerColor): PointIdx;
}

export function makeOrientations(cfg: {
  points: number;
  whiteHome: [PointIdx, PointIdx];
  whiteRel0Index: PointIdx;
  whiteBearOffIndex: PointIdx;
}) {
  const P = cfg.points;
  const mir = (abs: PointIdx) => (P - 1 - abs);
  const DIR: Record<PlayerColor, 1|-1> = { white: 1, black: -1 };

  const homeStart: Record<PlayerColor, PointIdx> = {
    white: cfg.whiteHome[0],
    black: mir(cfg.whiteHome[1]),
  };
  const homeEnd: Record<PlayerColor, PointIdx> = {
    white: cfg.whiteHome[1],
    black: mir(cfg.whiteHome[0]),
  };
  const rel0Index: Record<PlayerColor, PointIdx> = {
    white: cfg.whiteRel0Index,
    black: mir(cfg.whiteRel0Index),
  };
  const bearOffIndex: Record<PlayerColor, PointIdx> = {
    white: cfg.whiteBearOffIndex,
    black: mir(cfg.whiteBearOffIndex),
  };

  const toRelFor = (c: PlayerColor) => (abs: PointIdx): RelIdx =>
    c === 'white' ? (abs - rel0Index.white) : (rel0Index.black - abs);

  const toAbsFor = (c: PlayerColor) => (rel: RelIdx): PointIdx =>
    c === 'white' ? (rel0Index.white + rel) : (rel0Index.black - rel);

  const toViewer = (abs: PointIdx, viewer: PlayerColor) =>
    viewer === 'white' ? abs : (P - 1 - abs);

  const isInHomeFor = (c: PlayerColor) => (abs: PointIdx) => {
    const lo = Math.min(homeStart[c], homeEnd[c]);
    const hi = Math.max(homeStart[c], homeEnd[c]);
    return abs >= lo && abs <= hi;
  };

  function make(color: PlayerColor): Orientation {
    const toRel = toRelFor(color);
    const toAbs = toAbsFor(color);
    return {
      color,
      dir: DIR[color],
      rel0Index: rel0Index[color],
      bearOffIndex: bearOffIndex[color],
      homeStart: homeStart[color],
      homeEnd: homeEnd[color],
      toRel,
      toAbs,
      step(fromAbs, die) { return fromAbs + DIR[color] * die; },
      entryFromBar(die) { return toAbs((die - 1) as RelIdx); },
      isInHome: isInHomeFor(color),
      toViewer,
    };
  }

  return {
    forColor(c: PlayerColor) { return make(c); },
  };
}
