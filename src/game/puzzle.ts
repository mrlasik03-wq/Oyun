export const GRID_SIZE = 7;
export const LEVEL_SIZES: readonly number[] = [5, 6, 7, 8];
export const MAX_HEARTS = 3;
export const MAX_HINTS = 2;
export const STAGE_DURATION_SECONDS = 600;
export const TOTAL_LEVELS = 20000;
export const EASY_INTRO_LEVEL_COUNT = 20;

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

/**
 * Each difficulty maps to a fixed board size across every layer of a stage:
 * - easy (Çok Kolay): lowest grid (5x5), simplest clue mechanic
 * - medium (Orta): middle grid (7x7), sometimes timed (10 min)
 * - hard (Çok Zor): highest grid (8x8), untimed, hardest multi-step logic
 */
export const DIFFICULTY_BOARD_SIZE: Record<Difficulty, number> = {
  easy: 5,
  medium: 7,
  hard: 8,
};

export function getBoardSizeForDifficulty(difficulty: Difficulty): number {
  return DIFFICULTY_BOARD_SIZE[difficulty];
}

export function getDifficultyForLevel(level: number, rng: RngFn = Math.random): Difficulty {
  const normalized = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(level)));
  if (normalized <= EASY_INTRO_LEVEL_COUNT) {
    return 'easy';
  }
  // After level 20: 5 random easy/medium levels, then the 6th is always hard (26, 32, 38, ...)
  const cycleIndex = (normalized - (EASY_INTRO_LEVEL_COUNT + 1)) % 6;
  if (cycleIndex === 5) {
    return 'hard';
  }
  return rng() < 0.5 ? 'easy' : 'medium';
}

export function pickIsStageTimed(
  difficulty: Difficulty,
  rng: RngFn = Math.random,
  lastMediumTimed?: boolean
): boolean {
  if (difficulty !== 'medium') return false;
  if (lastMediumTimed === true) return false;
  return rng() < 0.5;
}

export function pickRandomDifficulty(
  excludeDifficulty?: Difficulty,
  rng: RngFn = Math.random
): Difficulty {
  const pool =
    excludeDifficulty !== undefined
      ? DIFFICULTIES.filter((d) => d !== excludeDifficulty)
      : [...DIFFICULTIES];
  return pool[Math.floor(rng() * pool.length)];
}

export function getHintsForSize(size: number): number {
  if (size <= 6) return 1;
  if (size <= 8) return 2;
  return 3;
}

export function pickRandomBoardSize(excludeSize?: number, rng: RngFn = Math.random): number {
  const pool =
    excludeSize !== undefined ? LEVEL_SIZES.filter((s) => s !== excludeSize) : [...LEVEL_SIZES];
  return pool[Math.floor(rng() * pool.length)];
}

/**
 * Randomly selects a board size from all available sizes (5x5 up to 8x8)
 * every stage while avoiding back-to-back repeats when possible.
 */
export function pickProgressiveBoardSize(
  _solvedCount: number,
  excludeSize?: number,
  rng: RngFn = Math.random
): number {
  const pool: readonly number[] = LEVEL_SIZES;
  const filtered = excludeSize !== undefined ? pool.filter((s) => s !== excludeSize) : [...pool];
  const candidates = filtered.length > 0 ? filtered : [...pool];
  return candidates[Math.floor(rng() * candidates.length)];
}

/**
 * Randomly picks how many stacked cake layers (5..8) a stage has.
 */
export function pickRandomLayerCount(rng: RngFn = Math.random): number {
  return 5 + Math.floor(rng() * 4);
}

/**
 * Pre-generates a full stack of distinct puzzles sharing the same board size
 * so all layers from first to last in a stage stay the exact same grid size.
 */
export function generateLayerStack(
  size: number,
  layerCount: number,
  rng: RngFn = Math.random,
  difficulty: Difficulty = 'medium'
): PuzzleData[] {
  const seen = new Set<string>();
  const stack: PuzzleData[] = [];
  for (let i = 0; i < layerCount; i++) {
    let puzzle = generatePuzzle(size, rng, difficulty);
    let guard = 0;
    while (seen.has(puzzle.id) && guard < 5) {
      puzzle = generatePuzzle(size, rng, difficulty);
      guard += 1;
    }
    seen.add(puzzle.id);
    stack.push(puzzle);
  }
  return stack;
}

export type CellKind = 'clue' | 'playable';
export type PlayerCellState = 'empty' | 'filled' | 'flagged' | 'wrong';
export type ToolMode = 'fill' | 'flag';
export type GamePhase = 'playing' | 'restarting' | 'won';

export interface Cell {
  row: number;
  col: number;
  kind: CellKind;
  clueValue: number; // 1..6 for clue cells (blue=1..yellow=6), 0 otherwise
  solutionFilled: boolean; // true only for target black squares
  playerState: PlayerCellState;
  autoFlagged?: boolean; // true when automatically crossed out after an adjacent clue finished
}

export interface PuzzleData {
  id: string;
  size: number;
  cells: Cell[][];
  totalTargets: number;
  clueCount: number;
}

export interface GameState {
  puzzle: PuzzleData;
  cells: Cell[][];
  hearts: number;
  maxHearts: number;
  hintsLeft: number;
  maxHints: number;
  combo: number;
  bestCombo: number;
  foundTargets: number;
  totalTargets: number;
  mistakes: number;
  phase: GamePhase;
  elapsedSeconds: number;
  lastErrorCell: { row: number; col: number; nonce: number } | null;
  lastFilledCell: { row: number; col: number; nonce: number } | null;
  lastHintCell: { row: number; col: number; nonce: number } | null;
  lastHeartBreakNonce: number;
  moveNonce: number;
}

export type MoveEvent = 'ignored' | 'correct' | 'wrong' | 'win' | 'gameover';

export interface ClueProgress {
  rowFilled: number;
  colFilled: number;
  rowSatisfied: boolean;
  colSatisfied: boolean;
  filled: number;
  target: number;
  isSatisfied: boolean;
}

export type RngFn = () => number;

export const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export const NEIGHBOR_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

function shuffle<T>(items: T[], rng: RngFn): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function getAdjacentCoords(size: number, row: number, col: number): Array<{ row: number; col: number }> {
  const result: Array<{ row: number; col: number }> = [];
  for (const [dr, dc] of ORTHO_DIRS) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      result.push({ row: nr, col: nc });
    }
  }
  return result;
}

/**
 * Returns all cells in the same row as (row, col), excluding itself.
 */
export function getClueRowCoords(size: number, row: number, col: number): Array<{ row: number; col: number }> {
  const result: Array<{ row: number; col: number }> = [];
  for (let c = 0; c < size; c++) {
    if (c !== col) result.push({ row, col: c });
  }
  return result;
}

/**
 * Returns all cells in the same column as (row, col), excluding itself.
 */
export function getClueColCoords(size: number, row: number, col: number): Array<{ row: number; col: number }> {
  const result: Array<{ row: number; col: number }> = [];
  for (let r = 0; r < size; r++) {
    if (r !== row) result.push({ row: r, col });
  }
  return result;
}

/**
 * Returns all cells watched by a clue at (row, col) — both its horizontal row
 * and vertical column (excluding itself).
 * Each clue with value k requires EXACTLY k targets in its row AND EXACTLY k targets in its column.
 */
export function getClueNeighborCoords(
  size: number,
  row: number,
  col: number,
  _clueValue?: number
): Array<{ row: number; col: number }> {
  const result: Array<{ row: number; col: number }> = [];
  for (let i = 0; i < size; i++) {
    if (i !== col) result.push({ row, col: i });
  }
  for (let i = 0; i < size; i++) {
    if (i !== row) result.push({ row: i, col });
  }
  return result;
}

export function isCellWatchedByClue(
  clueRow: number,
  clueCol: number,
  _clueValue: number,
  row: number,
  col: number
): boolean {
  if (clueRow === row && clueCol === col) return false;
  return clueRow === row || clueCol === col;
}

interface AxisConstraint {
  rem: number;
  unknowns: Array<{ row: number; col: number }>;
}

function collectAxisTargets(size: number, clueGrid: number[][]): { rowTargets: number[]; colTargets: number[] } {
  const rowTargets = new Array(size).fill(0);
  const colTargets = new Array(size).fill(0);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = clueGrid[r][c];
      if (v > 0) {
        rowTargets[r] = v;
        colTargets[c] = v;
      }
    }
  }
  return { rowTargets, colTargets };
}

function collectAxisConstraints(
  size: number,
  rowTargets: number[],
  colTargets: number[],
  known: number[][]
): AxisConstraint[] {
  const constraints: AxisConstraint[] = [];
  for (let r = 0; r < size; r++) {
    const target = rowTargets[r];
    if (target <= 0) continue;
    let filled = 0;
    const unknowns: Array<{ row: number; col: number }> = [];
    for (let c = 0; c < size; c++) {
      const v = known[r][c];
      if (v === 1) filled += 1;
      else if (v === 0) unknowns.push({ row: r, col: c });
    }
    if (unknowns.length > 0) constraints.push({ rem: target - filled, unknowns });
  }
  for (let c = 0; c < size; c++) {
    const target = colTargets[c];
    if (target <= 0) continue;
    let filled = 0;
    const unknowns: Array<{ row: number; col: number }> = [];
    for (let r = 0; r < size; r++) {
      const v = known[r][c];
      if (v === 1) filled += 1;
      else if (v === 0) unknowns.push({ row: r, col: c });
    }
    if (unknowns.length > 0) constraints.push({ rem: target - filled, unknowns });
  }
  return constraints;
}

function applyPairwiseDeductionStep(
  size: number,
  clueGrid: number[][],
  known: number[][]
): { changed: boolean; filledPositions: Array<{ row: number; col: number }> } {
  const { rowTargets, colTargets } = collectAxisTargets(size, clueGrid);
  const constraints = collectAxisConstraints(size, rowTargets, colTargets, known);
  let changed = false;
  const filledPositions: Array<{ row: number; col: number }> = [];

  for (let i = 0; i < constraints.length; i++) {
    const a = constraints[i];
    for (let j = i + 1; j < constraints.length; j++) {
      const b = constraints[j];

      const aOnly: Array<{ row: number; col: number }> = [];
      const bOnly: Array<{ row: number; col: number }> = [];
      let sharedCount = 0;

      for (const ua of a.unknowns) {
        if (b.unknowns.some((ub) => ub.row === ua.row && ub.col === ua.col)) {
          sharedCount += 1;
        } else {
          aOnly.push(ua);
        }
      }
      if (sharedCount === 0) continue;

      for (const ub of b.unknowns) {
        if (!a.unknowns.some((ua) => ua.row === ub.row && ua.col === ub.col)) {
          bOnly.push(ub);
        }
      }
      if (aOnly.length === 0 && bOnly.length === 0) continue;

      const minShared = Math.max(0, a.rem - aOnly.length, b.rem - bOnly.length);
      const maxShared = Math.min(sharedCount, a.rem, b.rem);
      if (minShared > maxShared) continue;

      if (aOnly.length > 0) {
        if (a.rem - maxShared === aOnly.length) {
          for (const pos of aOnly) {
            if (known[pos.row][pos.col] === 0) {
              known[pos.row][pos.col] = 1;
              filledPositions.push(pos);
              changed = true;
            }
          }
        } else if (a.rem - minShared === 0) {
          for (const pos of aOnly) {
            if (known[pos.row][pos.col] === 0) {
              known[pos.row][pos.col] = -1;
              changed = true;
            }
          }
        }
      }

      if (bOnly.length > 0) {
        if (b.rem - maxShared === bOnly.length) {
          for (const pos of bOnly) {
            if (known[pos.row][pos.col] === 0) {
              known[pos.row][pos.col] = 1;
              filledPositions.push(pos);
              changed = true;
            }
          }
        } else if (b.rem - minShared === 0) {
          for (const pos of bOnly) {
            if (known[pos.row][pos.col] === 0) {
              known[pos.row][pos.col] = -1;
              changed = true;
            }
          }
        }
      }
    }
  }

  return { changed, filledPositions };
}

/**
 * Pure-logic propagation solver for the dual-axis rule:
 * Each colored square at (r, c) with value k guarantees EXACTLY k targets
 * in row r AND EXACTLY k targets in column c.
 * Uses single-axis saturation (Pass 1) and pairwise row/column overlap (Pass 2).
 */
export function solveByOrthogonalNeighbors(
  size: number,
  clueGrid: number[][],
  solution: boolean[][]
): {
  allTargetsDeduced: boolean;
  allCellsDeduced: boolean;
  firstStepForced: number;
  steps: number;
  pairwiseSteps: number;
} {
  const { rowTargets, colTargets } = collectAxisTargets(size, clueGrid);
  // 0 = unknown, 1 = filled (target dark chocolate), -1 = empty (safe / clue)
  const known: number[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => (clueGrid[r][c] > 0 ? -1 : 0))
  );

  let changed = true;
  let firstStepForced = 0;
  let steps = 0;
  let pairwiseSteps = 0;
  let guard = 0;

  while (changed && guard < 120) {
    changed = false;
    guard += 1;
    let filledThisStep = 0;

    // Pass 1: Single-row and single-column deduction
    for (let r = 0; r < size; r++) {
      const target = rowTargets[r];
      if (target <= 0) continue;
      let filled = 0;
      const unknowns: Array<{ row: number; col: number }> = [];
      for (let c = 0; c < size; c++) {
        const v = known[r][c];
        if (v === 1) filled += 1;
        else if (v === 0) unknowns.push({ row: r, col: c });
      }
      if (unknowns.length === 0) continue;
      if (filled === target) {
        for (const nb of unknowns) {
          known[nb.row][nb.col] = -1;
          changed = true;
        }
      } else if (filled + unknowns.length === target) {
        for (const nb of unknowns) {
          known[nb.row][nb.col] = 1;
          filledThisStep += 1;
          changed = true;
        }
      }
    }

    for (let c = 0; c < size; c++) {
      const target = colTargets[c];
      if (target <= 0) continue;
      let filled = 0;
      const unknowns: Array<{ row: number; col: number }> = [];
      for (let r = 0; r < size; r++) {
        const v = known[r][c];
        if (v === 1) filled += 1;
        else if (v === 0) unknowns.push({ row: r, col: c });
      }
      if (unknowns.length === 0) continue;
      if (filled === target) {
        for (const nb of unknowns) {
          known[nb.row][nb.col] = -1;
          changed = true;
        }
      } else if (filled + unknowns.length === target) {
        for (const nb of unknowns) {
          known[nb.row][nb.col] = 1;
          filledThisStep += 1;
          changed = true;
        }
      }
    }

    // Pass 2: Pairwise row/column overlap deduction
    if (!changed) {
      const pairRes = applyPairwiseDeductionStep(size, clueGrid, known);
      if (pairRes.changed) {
        changed = true;
        pairwiseSteps += 1;
        filledThisStep += pairRes.filledPositions.length;
      }
    }

    if (steps === 0) firstStepForced = filledThisStep;
    if (changed) steps += 1;
  }

  let allTargetsDeduced = true;
  let allCellsDeduced = true;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (known[r][c] === 0) {
        allCellsDeduced = false;
      }
      if (solution[r][c] && known[r][c] !== 1) {
        allTargetsDeduced = false;
      }
    }
  }

  return { allTargetsDeduced, allCellsDeduced, firstStepForced, steps, pairwiseSteps };
}

function buildPuzzleFromGrid(
  size: number,
  clueGrid: number[][],
  solution: boolean[][],
  id: string
): PuzzleData {
  let clueCount = 0;
  let totalTargets = 0;

  const cells: Cell[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const clueValue = clueGrid[r][c];
      if (clueValue > 0) {
        clueCount += 1;
        return {
          row: r,
          col: c,
          kind: 'clue' as const,
          clueValue,
          solutionFilled: false,
          playerState: 'empty' as const,
          autoFlagged: false,
        };
      }
      const isTarget = solution[r][c];
      if (isTarget) totalTargets += 1;
      return {
        row: r,
        col: c,
        kind: 'playable' as const,
        clueValue: 0,
        solutionFilled: isTarget,
        playerState: 'empty' as const,
        autoFlagged: false,
      };
    })
  );

  return {
    id,
    size,
    cells,
    totalTargets,
    clueCount,
  };
}

export function generatePuzzle(
  size: number = GRID_SIZE,
  rng: RngFn = Math.random,
  difficulty: Difficulty = 'medium'
): PuzzleData {
  // On 8x8 always allow up to Yellow (6); on 7x7 frequently include Yellow (6) and Orange (5); on 6x6 keep 5 rare unless hard
  const allowHighClues =
    size >= 8
      ? true
      : difficulty === 'hard'
        ? size >= 7
          ? rng() < 0.88
          : rng() < 0.5
        : difficulty === 'easy'
          ? size >= 7
            ? rng() < 0.55
            : rng() < 0.14
          : size >= 7
            ? rng() < 0.78
            : rng() < 0.25;
  const maxVal = Math.min(allowHighClues ? (size >= 7 ? 6 : 5) : 4, size - 1);

  let bestCandidate: {
    clueGrid: number[][];
    solution: boolean[][];
    score: number;
    steps: number;
    firstRatio: number;
    clueCount: number;
    attempt: number;
  } | null = null;
  let validCandidates = 0;

  for (let attempt = 0; attempt < 640; attempt++) {
    const sol: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const seedYellowHub = allowHighClues && maxVal === 6 && attempt % 2 === 0;
    const useDegreeCapped = allowHighClues ? attempt % 3 !== 0 : attempt % 4 !== 3;

    if (seedYellowHub) {
      if (size >= 8) {
        // Seed twin unlinked degree-6 vertices (Yellow 6 clues) + varied threshold subgraph on 2..size-1
        const mode = attempt % 4;
        for (const hub of [0, 1]) {
          for (let i = 2; i < size; i++) {
            sol[hub][i] = true;
            sol[i][hub] = true;
          }
        }
        if (mode === 0) {
          // Classic twin-6 + 5,4,4,3,2,2
          for (const u of [3, 4, 5]) {
            sol[2][u] = true;
            sol[u][2] = true;
          }
          sol[3][4] = true;
          sol[4][3] = true;
        } else if (mode === 1) {
          // Twin-6 + 4,4,4,2,2,2
          sol[2][3] = sol[3][2] = true;
          sol[2][4] = sol[4][2] = true;
          sol[3][4] = sol[4][3] = true;
        } else {
          const span2 = 2 + Math.floor(rng() * 2);
          for (let u = 3; u < Math.min(size, 3 + span2); u++) {
            sol[2][u] = true;
            sol[u][2] = true;
          }
          const span3 = 1 + Math.floor(rng() * 2);
          for (let u = 4; u < Math.min(size, 4 + span3); u++) {
            if (sol[3].filter(Boolean).length < 4 && sol[u].filter(Boolean).length < 4) {
              sol[3][u] = true;
              sol[u][3] = true;
            }
          }
          if (rng() < 0.45 && sol[4].filter(Boolean).length < 4 && sol[5].filter(Boolean).length < 4) {
            sol[4][5] = true;
            sol[5][4] = true;
          }
        }
      } else {
        // Guarantee at least one degree-6 vertex (Yellow 6 clue) on a threshold-friendly subgraph
        const hub = 0;
        for (let i = 1; i <= 6 && i < size; i++) {
          sol[hub][i] = true;
          sol[i][hub] = true;
        }
        const domProb = 0.4 + rng() * 0.25;
        for (let v = 2; v < size; v++) {
          if (rng() >= domProb) continue;
          for (let u = 1; u < v; u++) {
            const degV = sol[v].filter(Boolean).length;
            const degU = sol[u].filter(Boolean).length;
            if (degV < 4 && degU < 4) {
              sol[v][u] = true;
              sol[u][v] = true;
            }
          }
        }
        // Guarantee no isolated vertex remains
        for (let v = 1; v < size; v++) {
          if (sol[v].filter(Boolean).length === 0) {
            const partner = v > 1 ? 1 : 0;
            sol[v][partner] = true;
            sol[partner][v] = true;
          }
        }
      }
    } else if (useDegreeCapped) {
      const cap = allowHighClues && attempt < 320 ? maxVal : Math.min(size >= 6 ? 4 : 3, size - 1);
      for (let v = 1; v < size; v++) {
        const degs = Array.from({ length: v }, (_, u) => sol[u].filter(Boolean).length);
        const eligible = shuffle(
          Array.from({ length: v }, (_, u) => u).filter((u) => degs[u] < cap),
          rng
        );
        if (eligible.length === 0) continue;
        const take = 1 + Math.floor(rng() * Math.min(cap, eligible.length));
        for (let i = 0; i < take; i++) {
          sol[v][eligible[i]] = true;
          sol[eligible[i]][v] = true;
        }
      }
    } else {
      const domProb = 0.36 + rng() * 0.24;
      for (let v = 1; v < size; v++) {
        if (rng() < domProb) {
          for (let u = 0; u < v; u++) {
            const degV = sol[v].filter(Boolean).length;
            const degU = sol[u].filter(Boolean).length;
            if (degV < maxVal && degU < maxVal) {
              sol[v][u] = true;
              sol[u][v] = true;
            }
          }
        }
      }
    }

    // Apply random 2x2 alternating swaps on half the attempts to break symmetry while preserving exact row & col sums
    if (attempt % 2 === 1) {
      const swapSteps = size * 2;
      for (let k = 0; k < swapSteps; k++) {
        const r1 = Math.floor(rng() * size);
        const r2 = Math.floor(rng() * size);
        const c1 = Math.floor(rng() * size);
        const c2 = Math.floor(rng() * size);
        if (r1 === r2 || c1 === c2) continue;
        if (sol[r1][c1] && !sol[r1][c2] && !sol[r2][c1] && sol[r2][c2]) {
          sol[r1][c1] = false;
          sol[r1][c2] = true;
          sol[r2][c1] = true;
          sol[r2][c2] = false;
        } else if (!sol[r1][c1] && sol[r1][c2] && sol[r2][c1] && !sol[r2][c2]) {
          sol[r1][c1] = true;
          sol[r1][c2] = false;
          sol[r2][c1] = false;
          sol[r2][c2] = true;
        }
      }
    }

    const rowSums = sol.map((row) => row.filter(Boolean).length);
    if (rowSums.some((x) => x < 1 || x > maxVal)) continue;

    const highLineCount = rowSums.filter((x) => x >= 5).length;
    if (!allowHighClues && highLineCount > 0) continue;
    if (allowHighClues && highLineCount > (size >= 8 ? 4 : 2)) continue;

    const rPerm = shuffle(Array.from({ length: size }, (_, i) => i), rng);
    const cPerm =
      useDegreeCapped && attempt % 2 === 0
        ? rPerm
        : shuffle(Array.from({ length: size }, (_, i) => i), rng);
    const pSol: boolean[][] = Array.from({ length: size }, (_, rr) =>
      Array.from({ length: size }, (_, cc) => sol[rPerm[rr]][cPerm[cc]])
    );
    const pRowSums = pSol.map((row) => row.filter(Boolean).length);
    const pColSums = Array.from({ length: size }, (_, c) =>
      pSol.reduce((acc, row) => acc + (row[c] ? 1 : 0), 0)
    );
    const totalTargets = pRowSums.reduce((a, b) => a + b, 0);

    const clueGrid: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
    const allPos: Array<{ row: number; col: number; val: number }> = [];
    const valCounts = [0, 0, 0, 0, 0, 0, 0];

    for (let rr = 0; rr < size; rr++) {
      for (let cc = 0; cc < size; cc++) {
        if (!pSol[rr][cc] && pRowSums[rr] === pColSums[cc]) {
          const val = pRowSums[rr];
          if (val >= 1 && val <= maxVal) {
            clueGrid[rr][cc] = val;
            valCounts[val] += 1;
            allPos.push({ row: rr, col: cc, val });
          }
        }
      }
    }

    const baseColors = [1, 2, 3, 4].filter((v) => valCounts[v] > 0).length;
    const hasHigh = valCounts[5] + valCounts[6] > 0;

    if (allowHighClues && attempt < 280) {
      if (!hasHigh || baseColors < 2) continue;
    } else if (baseColors < (size >= 6 ? 3 : 2)) {
      continue;
    }

    const initialCheck = solveByOrthogonalNeighbors(size, clueGrid, pSol);
    if (!initialCheck.allCellsDeduced || initialCheck.firstStepForced < 2) continue;

    // Enforce cap on high clues (5 or 6): up to 2 on <=7x7, up to 4 on 8x8 so hard 8x8 boards stay rich and valid
    const maxHighClues = size >= 8 ? 4 : 2;
    const shuffledPos = shuffle(allPos, rng);
    if (valCounts[5] + valCounts[6] > maxHighClues) {
      for (const item of shuffledPos) {
        if (valCounts[5] + valCounts[6] <= maxHighClues) break;
        if (item.val < 5) continue;
        clueGrid[item.row][item.col] = 0;
        const ch = solveByOrthogonalNeighbors(size, clueGrid, pSol);
        if (!ch.allCellsDeduced || ch.firstStepForced < 2) {
          clueGrid[item.row][item.col] = item.val;
        } else {
          valCounts[item.val] -= 1;
        }
      }
      if (valCounts[5] + valCounts[6] > maxHighClues) continue;
    }

    const minCluesToKeep =
      difficulty === 'easy'
        ? Math.max(size + 2, Math.ceil(allPos.length * 0.75))
        : difficulty === 'hard'
          ? size >= 7
            ? 4
            : 3
          : size >= 6
            ? 5
            : 4;

    // Try 3 pruning orders while preserving 100% unique solvability (allCellsDeduced) and >= 2 safe opening moves
    for (let pRun = 0; pRun < 3; pRun++) {
      const workGrid = clueGrid.map((row) => [...row]);
      const workCounts = [...valCounts];
      const pruneOrder =
        pRun === 0
          ? [...allPos].sort((a, b) => a.val - b.val || rng() - 0.5)
          : pRun === 1
            ? [...allPos].sort((a, b) => b.val - a.val || rng() - 0.5)
            : shuffle(allPos, rng);
      let clueCount = workCounts.reduce((a, b) => a + b, 0);
      let finalCheck = initialCheck;

      for (const item of pruneOrder) {
        if (workGrid[item.row][item.col] === 0) continue;
        if (clueCount <= minCluesToKeep) break;
        const oldVal = workGrid[item.row][item.col];
        workGrid[item.row][item.col] = 0;
        const ch = solveByOrthogonalNeighbors(size, workGrid, pSol);
        if (!ch.allCellsDeduced || ch.firstStepForced < 2) {
          workGrid[item.row][item.col] = oldVal;
        } else {
          workCounts[oldVal] -= 1;
          clueCount -= 1;
          finalCheck = ch;
        }
      }

      const finalDistinct = [1, 2, 3, 4, 5, 6].filter((v) => workCounts[v] > 0).length;
      if (size >= 6 && finalDistinct < 3) continue;
      if (finalDistinct < 2) continue;

      const firstRatio = finalCheck.firstStepForced / totalTargets;
      const notSolvedInOne = finalCheck.firstStepForced < totalTargets;
      let score = 0;
      if (difficulty === 'easy') {
        score =
          clueCount * 10 +
          Math.round(firstRatio * 220) -
          Math.min(8, finalCheck.steps) * 28;
        if (firstRatio >= 0.5) score += 70;
        if (allowHighClues && workCounts[6] > 0) score += 25;
      } else if (difficulty === 'hard') {
        score =
          clueCount * -16 +
          Math.min(12, finalCheck.steps) * 65 -
          Math.round(firstRatio * 220);
        if (firstRatio <= 0.3) score += 110;
        if (finalCheck.steps >= 4) score += 90;
        if (finalCheck.steps >= 5) score += 70;
        if (notSolvedInOne) score += 45;
        if (allowHighClues && workCounts[6] > 0) score += 75;
        if (allowHighClues && workCounts[5] > 0) score += 30;
      } else {
        score =
          clueCount * -8 +
          Math.min(10, finalCheck.steps) * 45 -
          Math.round(firstRatio * 150);
        if (firstRatio <= 0.35) {
          score += 65;
        } else if (firstRatio <= 0.48) {
          score += 20;
        }
        if (finalCheck.steps >= 3) score += 50;
        if (finalCheck.steps >= 4) score += 50;
        if (notSolvedInOne) score += 30;
        if (allowHighClues && workCounts[6] > 0) score += 55;
        if (allowHighClues && workCounts[5] > 0) score += 20;
      }

      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          clueGrid: workGrid,
          solution: pSol.map((row) => [...row]),
          score,
          steps: finalCheck.steps,
          firstRatio,
          clueCount,
          attempt,
        };
      }
    }

    validCandidates += 1;
    if (
      difficulty === 'easy' &&
      validCandidates >= 6 &&
      bestCandidate &&
      bestCandidate.firstRatio >= 0.5
    ) {
      break;
    }
    if (
      difficulty === 'hard' &&
      validCandidates >= 10 &&
      bestCandidate &&
      bestCandidate.steps >= 4 &&
      bestCandidate.firstRatio <= 0.32
    ) {
      break;
    }
    if (
      difficulty === 'medium' &&
      validCandidates >= 8 &&
      bestCandidate &&
      bestCandidate.steps >= 3 &&
      bestCandidate.firstRatio <= 0.42
    ) {
      break;
    }
    if (validCandidates >= 20) {
      break;
    }
  }

  if (bestCandidate) {
    return buildPuzzleFromGrid(
      size,
      bestCandidate.clueGrid,
      bestCandidate.solution,
      `puzzle-dual-${size}-${Date.now()}-${bestCandidate.attempt}-${Math.floor(rng() * 100000)}`
    );
  }

  // Deterministic guaranteed-solvable size-matched dual-axis fallback (never shrinks board size)
  const fallbackBySize: Record<number, string[]> = {
    5: [
      'C####',
      '#C##.',
      '##C..',
      '##.C.',
      '#...C',
    ],
    6: [
      'C#####',
      '#C###.',
      '##C#..',
      '###C..',
      '##..C.',
      '#....C',
    ],
    7: [
      'C######',
      '#C####.',
      '##C##..',
      '###C...',
      '###.C..',
      '##...C.',
      '#.....C',
    ],
    8: [
      'C.######',
      '.C######',
      '##C###..',
      '###C#...',
      '####C...',
      '###..C..',
      '##....C.',
      '##.....C',
    ],
  };
  const fallbackRows = fallbackBySize[size] ?? fallbackBySize[5];
  const s = fallbackRows.length;
  const sol: boolean[][] = Array.from({ length: s }, (_, r) =>
    Array.from({ length: s }, (_, c) => fallbackRows[r][c] === '#')
  );
  const clueGrid: number[][] = Array.from({ length: s }, () => Array(s).fill(0));
  const fRowSums = sol.map((row) => row.filter(Boolean).length);
  const fColSums = Array.from({ length: s }, (_, c) => sol.reduce((acc, row) => acc + (row[c] ? 1 : 0), 0));
  for (let r = 0; r < s; r++) {
    for (let c = 0; c < s; c++) {
      if (!sol[r][c] && fRowSums[r] === fColSums[c] && fRowSums[r] >= 1) {
        clueGrid[r][c] = Math.min(6, fRowSums[r]);
      }
    }
  }
  return buildPuzzleFromGrid(s, clueGrid, sol, `puzzle-dual-fallback-${s}-${Math.floor(rng() * 100000)}`);
}

export function getClueProgress(cells: Cell[][], row: number, col: number): ClueProgress {
  const cell = cells[row][col];
  const size = cells.length;
  let rowFilled = 0;
  let colFilled = 0;
  for (let c = 0; c < size; c++) {
    if (c !== col && cells[row][c].playerState === 'filled') rowFilled += 1;
  }
  for (let r = 0; r < size; r++) {
    if (r !== row && cells[r][col].playerState === 'filled') colFilled += 1;
  }
  const target = cell.clueValue;
  const rowSatisfied = cell.kind === 'clue' && rowFilled === target;
  const colSatisfied = cell.kind === 'clue' && colFilled === target;
  return {
    rowFilled,
    colFilled,
    rowSatisfied,
    colSatisfied,
    filled: rowFilled + colFilled,
    target,
    isSatisfied: rowSatisfied && colSatisfied,
  };
}

export function cloneCells(cells: Cell[][]): Cell[][] {
  return cells.map((row) => row.map((cell) => ({ ...cell })));
}

/**
 * Independently auto-drops remaining empty chocolates in a clue's row when the row
 * hits k broken targets, and in its column when the column hits k broken targets.
 */
export function autoFlagSatisfiedClues(cells: Cell[][]): {
  nextCells: Cell[][];
  autoFlaggedCount: number;
} {
  const size = cells.length;
  const nextCells = cloneCells(cells);
  let autoFlaggedCount = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = nextCells[r][c];
      if (cell.kind !== 'clue') continue;
      const rowCoords = getClueRowCoords(size, r, c);
      const colCoords = getClueColCoords(size, r, c);
      let rowFilled = 0;
      let colFilled = 0;
      for (const nb of rowCoords) {
        if (nextCells[nb.row][nb.col].playerState === 'filled') rowFilled += 1;
      }
      for (const nb of colCoords) {
        if (nextCells[nb.row][nb.col].playerState === 'filled') colFilled += 1;
      }
      if (rowFilled === cell.clueValue) {
        for (const nb of rowCoords) {
          const target = nextCells[nb.row][nb.col];
          if (target.kind === 'playable' && target.playerState === 'empty') {
            target.playerState = 'flagged';
            target.autoFlagged = true;
            autoFlaggedCount += 1;
          } else if (target.kind === 'playable' && target.playerState === 'flagged' && !target.autoFlagged) {
            target.autoFlagged = true;
          }
        }
      }
      if (colFilled === cell.clueValue) {
        for (const nb of colCoords) {
          const target = nextCells[nb.row][nb.col];
          if (target.kind === 'playable' && target.playerState === 'empty') {
            target.playerState = 'flagged';
            target.autoFlagged = true;
            autoFlaggedCount += 1;
          } else if (target.kind === 'playable' && target.playerState === 'flagged' && !target.autoFlagged) {
            target.autoFlagged = true;
          }
        }
      }
    }
  }

  return { nextCells, autoFlaggedCount };
}

export function createGameState(puzzle: PuzzleData): GameState {
  const cleanCells = puzzle.cells.map((row) =>
    row.map((cell) => ({
      ...cell,
      playerState: 'empty' as const,
      autoFlagged: false,
    }))
  );
  const maxHints = getHintsForSize(puzzle.size);

  return {
    puzzle,
    cells: cleanCells,
    hearts: MAX_HEARTS,
    maxHearts: MAX_HEARTS,
    hintsLeft: maxHints,
    maxHints,
    combo: 0,
    bestCombo: 0,
    foundTargets: 0,
    totalTargets: puzzle.totalTargets,
    mistakes: 0,
    phase: 'playing',
    elapsedSeconds: 0,
    lastErrorCell: null,
    lastFilledCell: null,
    lastHintCell: null,
    lastHeartBreakNonce: 0,
    moveNonce: 0,
  };
}

export function resetCurrentPuzzle(state: GameState): GameState {
  return createGameState(state.puzzle);
}

export function applyFill(
  state: GameState,
  row: number,
  col: number
): { nextState: GameState; event: MoveEvent } {
  if (state.phase !== 'playing') {
    return { nextState: state, event: 'ignored' };
  }

  const target = state.cells[row]?.[col];
  if (!target || target.kind !== 'playable') {
    return { nextState: state, event: 'ignored' };
  }

  if (target.playerState === 'filled' || target.playerState === 'wrong' || target.playerState === 'flagged') {
    return { nextState: state, event: 'ignored' };
  }

  const nextCells = cloneCells(state.cells);
  const nextNonce = state.moveNonce + 1;

  if (target.solutionFilled) {
    nextCells[row][col].playerState = 'filled';
    nextCells[row][col].autoFlagged = false;
    const nextFound = state.foundTargets + 1;
    const nextCombo = state.combo + 1;
    const isWin = nextFound >= state.totalTargets;
    return {
      nextState: {
        ...state,
        cells: nextCells,
        combo: nextCombo,
        bestCombo: Math.max(state.bestCombo, nextCombo),
        foundTargets: nextFound,
        phase: isWin ? 'won' : 'playing',
        lastFilledCell: { row, col, nonce: nextNonce },
        moveNonce: nextNonce,
      },
      event: isWin ? 'win' : 'correct',
    };
  }

  nextCells[row][col].playerState = 'wrong';
  const nextHearts = Math.max(0, state.hearts - 1);
  const nextMistakes = state.mistakes + 1;
  const isGameOver = nextHearts === 0;

  return {
    nextState: {
      ...state,
      cells: nextCells,
      combo: 0,
      hearts: nextHearts,
      mistakes: nextMistakes,
      phase: isGameOver ? 'restarting' : 'playing',
      lastErrorCell: { row, col, nonce: nextNonce },
      lastHeartBreakNonce: nextNonce,
      moveNonce: nextNonce,
    },
    event: isGameOver ? 'gameover' : 'wrong',
  };
}

export function applyToggleFlag(
  state: GameState,
  row: number,
  col: number
): { nextState: GameState; toggled: boolean } {
  if (state.phase !== 'playing') {
    return { nextState: state, toggled: false };
  }

  const target = state.cells[row]?.[col];
  if (!target || target.kind !== 'playable') {
    return { nextState: state, toggled: false };
  }

  if (target.playerState === 'filled' || target.playerState === 'wrong') {
    return { nextState: state, toggled: false };
  }

  const nextCells = cloneCells(state.cells);
  nextCells[row][col].playerState = target.playerState === 'flagged' ? 'empty' : 'flagged';
  nextCells[row][col].autoFlagged = false;

  return {
    nextState: {
      ...state,
      cells: nextCells,
      moveNonce: state.moveNonce + 1,
    },
    toggled: true,
  };
}

function findLogicalHintTarget(cells: Cell[][]): { row: number; col: number } | null {
  const size = cells.length;
  const clueGrid: number[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => (cells[r][c].kind === 'clue' ? cells[r][c].clueValue : 0))
  );

  // Build known state from current player progress (ignore erroneous manual flags on true targets)
  const known: number[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const cell = cells[r][c];
      if (cell.kind === 'clue') return -1;
      if (cell.playerState === 'filled') return 1;
      if (cell.playerState === 'wrong') return -1;
      if (cell.playerState === 'flagged' && !cell.solutionFilled) return -1;
      return 0;
    })
  );

  const singleForced: Array<{ row: number; col: number }> = [];
  const pairwiseForced: Array<{ row: number; col: number }> = [];

  const { rowTargets, colTargets } = collectAxisTargets(size, clueGrid);

  // Run one wave of Pass 1 (per-axis empties + forced fills) and if needed Pass 2 (pairwise overlap)
  let progressed = true;
  let guard = 0;
  while (progressed && guard < 12 && singleForced.length === 0 && pairwiseForced.length === 0) {
    progressed = false;
    guard += 1;

    for (let r = 0; r < size; r++) {
      const target = rowTargets[r];
      if (target <= 0) continue;
      let filled = 0;
      const unknowns: Array<{ row: number; col: number }> = [];
      for (let c = 0; c < size; c++) {
        const v = known[r][c];
        if (v === 1) filled += 1;
        else if (v === 0) unknowns.push({ row: r, col: c });
      }
      if (unknowns.length === 0) continue;
      if (filled === target) {
        for (const nb of unknowns) {
          known[nb.row][nb.col] = -1;
          progressed = true;
        }
      } else if (filled + unknowns.length === target) {
        for (const nb of unknowns) {
          if (cells[nb.row][nb.col].solutionFilled && cells[nb.row][nb.col].playerState !== 'filled') {
            singleForced.push(nb);
          }
        }
      }
    }

    for (let c = 0; c < size; c++) {
      const target = colTargets[c];
      if (target <= 0) continue;
      let filled = 0;
      const unknowns: Array<{ row: number; col: number }> = [];
      for (let r = 0; r < size; r++) {
        const v = known[r][c];
        if (v === 1) filled += 1;
        else if (v === 0) unknowns.push({ row: r, col: c });
      }
      if (unknowns.length === 0) continue;
      if (filled === target) {
        for (const nb of unknowns) {
          known[nb.row][nb.col] = -1;
          progressed = true;
        }
      } else if (filled + unknowns.length === target) {
        for (const nb of unknowns) {
          if (cells[nb.row][nb.col].solutionFilled && cells[nb.row][nb.col].playerState !== 'filled') {
            singleForced.push(nb);
          }
        }
      }
    }

    if (singleForced.length === 0) {
      const pairRes = applyPairwiseDeductionStep(size, clueGrid, known);
      if (pairRes.changed) {
        progressed = true;
        for (const pos of pairRes.filledPositions) {
          if (cells[pos.row][pos.col].solutionFilled && cells[pos.row][pos.col].playerState !== 'filled') {
            pairwiseForced.push(pos);
          }
        }
      }
    }
  }

  const scoreCandidate = (pos: { row: number; col: number }): number => {
    const cell = cells[pos.row][pos.col];
    let score = cell.playerState === 'empty' ? 10 : 0;
    for (const nb of getClueNeighborCoords(size, pos.row, pos.col)) {
      const adj = cells[nb.row][nb.col];
      if (adj.kind === 'clue') {
        const progress = getClueProgress(cells, nb.row, nb.col);
        const sameRow = nb.row === pos.row;
        const axisRem = sameRow
          ? progress.target - progress.rowFilled
          : progress.target - progress.colFilled;
        score += adj.clueValue;
        // Prefer unlocking an axis that only needs 1 more block so auto-drop helps the player
        if (axisRem === 1) score += 20;
      }
    }
    return score;
  };

  const pool =
    pairwiseForced.length > 0
      ? pairwiseForced
      : singleForced.length > 0
        ? singleForced
        : null;

  if (pool) {
    let best = pool[0];
    let bestScore = -1;
    for (const pos of pool) {
      const s = scoreCandidate(pos);
      if (s > bestScore) {
        bestScore = s;
        best = pos;
      }
    }
    return best;
  }

  // Fallback: unfound target adjacent to the clue closest to completion
  let chosen: { row: number; col: number } | null = null;
  let bestScore = -1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = cells[r][c];
      if (cell.kind !== 'playable' || !cell.solutionFilled || cell.playerState === 'filled') continue;
      const score = scoreCandidate({ row: r, col: c });
      if (score > bestScore) {
        bestScore = score;
        chosen = { row: r, col: c };
      }
    }
  }
  return chosen;
}

export function applyHint(
  state: GameState
): { nextState: GameState; event: MoveEvent; cell: { row: number; col: number } | null } {
  if (state.phase !== 'playing' || state.hintsLeft <= 0) {
    return { nextState: state, event: 'ignored', cell: null };
  }

  const chosen = findLogicalHintTarget(state.cells);
  if (!chosen) {
    return { nextState: state, event: 'ignored', cell: null };
  }

  const nextCells = cloneCells(state.cells);
  nextCells[chosen.row][chosen.col].playerState = 'filled';
  nextCells[chosen.row][chosen.col].autoFlagged = false;

  const nextNonce = state.moveNonce + 1;
  const nextFound = state.foundTargets + 1;
  const isWin = nextFound >= state.totalTargets;

  return {
    nextState: {
      ...state,
      cells: nextCells,
      hintsLeft: Math.max(0, state.hintsLeft - 1),
      foundTargets: nextFound,
      phase: isWin ? 'won' : 'playing',
      lastFilledCell: { row: chosen.row, col: chosen.col, nonce: nextNonce },
      lastHintCell: { row: chosen.row, col: chosen.col, nonce: nextNonce },
      moveNonce: nextNonce,
    },
    event: isWin ? 'win' : 'correct',
    cell: chosen,
  };
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
