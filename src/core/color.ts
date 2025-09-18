import { PlayerColor } from './types';

export enum Color { White = 1, Black = -1 }
export const opposite = (c: Color) => (c === Color.White ? Color.Black : Color.White);

export const toEnum = (s: PlayerColor) => (s === 'white' ? Color.White : Color.Black);
export const toString = (c: Color): PlayerColor => (c === Color.White ? 'white' : 'black');
