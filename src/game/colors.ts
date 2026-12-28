import type { Cell } from './puzzle';
import { getAdjacentCoords } from './puzzle';

export const CLUE_HEX: Record<number, string> = {
  1: '#1982C4', // Okyanus Mavisi (Blueberry)
  2: '#8AC926', // Çimen Yeşili (Apple)
  3: '#FF595E', // Mercan Kırmızısı (Strawberry)
  4: '#6A4C93', // Kraliyet Moru (Chocolate swirl)
  5: '#FF924C', // Turuncu
  6: '#FFCA3A', // Canlı Sarı
};

const COCOA_HEX = '#5E3E30';

export function getFilledTileColor(_cells: Cell[][], _row: number, _col: number): {
  hex: string;
  uniqueCount: number;
  touchingValues: number[];
} {
  return { hex: COCOA_HEX, uniqueCount: 1, touchingValues: [] };
}
