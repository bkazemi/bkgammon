import { Player } from '../players/player';

export interface PlayerEngineAdapter {
  noValidMovesFor(p: Player): boolean;
  isTrappedInBar(p: Player): boolean;
}

interface MoveResult {
  ok: boolean,
  error?: string
  dir?: number,
  dist?: number,
  bear?: boolean,
}

export const enum MovementDirection {
  Foward = 1,
  Backward = -1,
}

export type PlayerColor = 'black' | 'white';
