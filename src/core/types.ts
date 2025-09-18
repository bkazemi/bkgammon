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

export type PlayerColor = 'black' | 'white';
