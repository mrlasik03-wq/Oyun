import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID_SIZE,
  LEVEL_SIZES,
  MAX_HEARTS,
  getHintsForSize,
  STAGE_DURATION_SECONDS,
  TOTAL_LEVELS,
  EASY_INTRO_LEVEL_COUNT,
  DIFFICULTY_BOARD_SIZE,
  getBoardSizeForDifficulty,
  getDifficultyForLevel,
  pickIsStageTimed,
  pickRandomBoardSize,
  pickProgressiveBoardSize,
  pickRandomDifficulty,
  generateLayerStack,
  generatePuzzle,
  createGameState,
  applyFill,
  applyToggleFlag,
  applyHint,
  resetCurrentPuzzle,
  getAdjacentCoords,
  getClueNeighborCoords,
  getClueProgress,
  solveByOrthogonalNeighbors,
  formatTime,
} from './puzzle';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('generated puzzles are clean, unique, mostly 1–4 with rare 5/6, and logically solvable', () => {
  const seenIds = new Set<string>();
  let withRareHighClue = 0;
  const total = 40;
  for (let seed = 1; seed <= total; seed++) {
    const puzzle = generatePuzzle(6, createSeededRng(seed * 733));
    assert.equal(puzzle.size, 6);
    assert.ok(!puzzle.id.includes('fallback'), `seed ${seed} must not hit fallback map`);
    assert.ok(!seenIds.has(puzzle.id), `seed ${seed} must be unique`);
    seenIds.add(puzzle.id);

    const solution: boolean[][] = puzzle.cells.map((row) => row.map((c) => c.solutionFilled));
    const clueGrid: number[][] = puzzle.cells.map((row) => row.map((c) => c.clueValue));
    const colors = new Set<number>();
    let highCount = 0;

    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const cell = puzzle.cells[r][c];
        assert.equal(cell.playerState, 'empty', 'every board must start completely clean');
        if (cell.kind === 'clue') {
          assert.ok(cell.clueValue >= 1 && cell.clueValue <= 6);
          assert.equal(cell.solutionFilled, false);
          colors.add(cell.clueValue);
          if (cell.clueValue >= 5) highCount += 1;

          const watched = getClueNeighborCoords(puzzle.size, r, c, cell.clueValue);
          assert.equal(
            watched.length,
            2 * (puzzle.size - 1),
            `clue ${cell.clueValue} must watch full row+column cross`
          );
          let rowTargets = 0;
          let colTargets = 0;
          for (let cc = 0; cc < puzzle.size; cc++) {
            if (cc !== c && solution[r][cc]) rowTargets += 1;
          }
          for (let rr = 0; rr < puzzle.size; rr++) {
            if (rr !== r && solution[rr][c]) colTargets += 1;
          }
          assert.equal(rowTargets, cell.clueValue, `seed ${seed} clue (${r},${c}) row mismatch`);
          assert.equal(colTargets, cell.clueValue, `seed ${seed} clue (${r},${c}) col mismatch`);
        }
      }
    }

    assert.ok(highCount <= 2, `seed ${seed} should have at most 2 rare 5/6 clues (got ${highCount})`);
    if (highCount > 0) withRareHighClue += 1;
    assert.ok(colors.size >= 3, `seed ${seed} should include at least 3 distinct colors (got ${colors.size})`);
    const solveCheck = solveByOrthogonalNeighbors(puzzle.size, clueGrid, solution);
    assert.equal(solveCheck.allTargetsDeduced, true, `seed ${seed} should be 100% logically solvable`);
    assert.equal(solveCheck.allCellsDeduced, true, `seed ${seed} should uniquely deduce every safe and target cell`);
    assert.ok(solveCheck.firstStepForced >= 2, `seed ${seed} should have immediate easy starting moves`);
  }
  assert.ok(withRareHighClue >= 1 && withRareHighClue <= 14, `expected rare 5/6 clues across 40 boards (got ${withRareHighClue})`);
});

test('wrong clicks reduce hearts, reset combo, and trigger restart on 3rd mistake', () => {
  const puzzle = generatePuzzle(GRID_SIZE, createSeededRng(42));
  let state = createGameState(puzzle);
  assert.equal(state.hearts, MAX_HEARTS);

  const right = puzzle.cells.flat().find((c) => c.solutionFilled)!;
  const hit = applyFill(state, right.row, right.col);
  assert.equal(hit.event, 'correct');
  assert.equal(hit.nextState.combo, 1);
  state = hit.nextState;

  const wrongs = state.cells.flat().filter((c) => c.kind === 'playable' && !c.solutionFilled && c.playerState === 'empty');
  assert.ok(wrongs.length >= 3);

  const m1 = applyFill(state, wrongs[0].row, wrongs[0].col);
  assert.equal(m1.event, 'wrong');
  assert.equal(m1.nextState.hearts, 2);
  assert.equal(m1.nextState.combo, 0);
  state = m1.nextState;

  const m2 = applyFill(state, wrongs[1].row, wrongs[1].col);
  assert.equal(m2.event, 'wrong');
  assert.equal(m2.nextState.hearts, 1);
  state = m2.nextState;

  const m3 = applyFill(state, wrongs[2].row, wrongs[2].col);
  assert.equal(m3.event, 'gameover');
  assert.equal(m3.nextState.phase, 'restarting');

  const restarted = resetCurrentPuzzle(m3.nextState);
  assert.equal(restarted.puzzle.id, puzzle.id);
  assert.equal(restarted.hearts, MAX_HEARTS);
  assert.equal(restarted.combo, 0);
});

test('completing a colored clue leaves remaining empty neighbors untouched until manually flagged and winning satisfies every clue', () => {
  const puzzle = generatePuzzle(GRID_SIZE, createSeededRng(99));
  let state = createGameState(puzzle);

  const targets = puzzle.cells.flat().filter((c) => c.solutionFilled);
  for (let i = 0; i < targets.length; i++) {
    const res = applyFill(state, targets[i].row, targets[i].col);
    state = res.nextState;
    if (i < targets.length - 1) assert.equal(res.event, 'correct');
    else assert.equal(res.event, 'win');
  }

  assert.equal(state.phase, 'won');
  assert.equal(state.combo, targets.length);
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (state.cells[r][c].kind === 'clue') {
        assert.equal(getClueProgress(state.cells, r, c).isSatisfied, true);
        for (const nb of getClueNeighborCoords(puzzle.size, r, c, state.cells[r][c].clueValue)) {
          if (state.cells[nb.row][nb.col].kind === 'playable' && !state.cells[nb.row][nb.col].solutionFilled) {
            assert.equal(state.cells[nb.row][nb.col].playerState, 'empty');
            assert.equal(state.cells[nb.row][nb.col].autoFlagged, false);
          }
        }
      }
    }
  }
});

test('hints stay safe, scale by board size, do not auto-flag clues, and flagging ignores hearts', () => {
  const puzzle = generatePuzzle(GRID_SIZE, createSeededRng(101));
  const state = createGameState(puzzle);
  assert.equal(state.hintsLeft, getHintsForSize(GRID_SIZE));

  const h = applyHint(state);
  assert.equal(h.event, 'correct');
  assert.equal(h.nextState.hintsLeft, getHintsForSize(GRID_SIZE) - 1);
  assert.equal(h.nextState.hearts, MAX_HEARTS);

  const empty = puzzle.cells.flat().find((c) => c.kind === 'playable' && !c.solutionFilled)!;
  const f1 = applyToggleFlag(state, empty.row, empty.col);
  assert.equal(f1.nextState.cells[empty.row][empty.col].playerState, 'flagged');
  assert.equal(applyFill(f1.nextState, empty.row, empty.col).event, 'ignored');
  assert.equal(applyToggleFlag(f1.nextState, empty.row, empty.col).nextState.cells[empty.row][empty.col].playerState, 'empty');
});

test('all random level sizes (5x5 through 8x8) generate clean, solvable boards without repeating previous size', () => {
  const rng = createSeededRng(4242);
  let prev: number | undefined;
  let sawYellow6 = false;
  for (let i = 0; i < 30; i++) {
    const next = pickRandomBoardSize(prev, rng);
    assert.ok(LEVEL_SIZES.includes(next));
    assert.ok(next >= 5 && next <= 8);
    if (prev !== undefined) assert.notEqual(next, prev);
    prev = next;
  }

  for (const size of LEVEL_SIZES) {
    for (let seed = 1; seed <= 5; seed++) {
      const puzzle = generatePuzzle(size, createSeededRng(seed * 997 + size * 31));
      assert.equal(puzzle.size, size);
      if (puzzle.cells.flat().some((c) => c.kind === 'clue' && c.clueValue === 6)) {
        sawYellow6 = true;
      }
      const solution: boolean[][] = puzzle.cells.map((row) => row.map((c) => c.solutionFilled));
      const clueGrid: number[][] = puzzle.cells.map((row) => row.map((c) => c.clueValue));
      assert.equal(
        solveByOrthogonalNeighbors(size, clueGrid, solution).allTargetsDeduced,
        true,
        `${size}x${size} seed ${seed} should be solvable`
      );
      const state = createGameState(puzzle);
      assert.equal(state.hintsLeft, getHintsForSize(size));
    }
  }
  assert.equal(sawYellow6, true, '7x7 and 8x8 boards should include Yellow (6) clues');
});

test('formatTime renders mm:ss cleanly', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65), '1:05');
});

test('progressive board sizing randomly picks from 5x5 through 8x8 every stage without repeating previous size', () => {
  const rng = createSeededRng(1234);
  const seen = new Set<number>();
  let prev: number | undefined;
  for (let i = 0; i < 40; i++) {
    const s = pickProgressiveBoardSize(i, prev, rng);
    assert.ok(s >= 5 && s <= 8, `expected 5..8, got ${s}`);
    if (prev !== undefined) assert.notEqual(s, prev);
    seen.add(s);
    prev = s;
  }
  assert.deepEqual([...seen].sort((a, b) => a - b), [5, 6, 7, 8]);
  assert.equal(STAGE_DURATION_SECONDS, 600);

  assert.deepEqual(DIFFICULTY_BOARD_SIZE, { easy: 5, medium: 7, hard: 8 });
  assert.equal(getBoardSizeForDifficulty('easy'), 5);
  assert.equal(getBoardSizeForDifficulty('medium'), 7);
  assert.equal(getBoardSizeForDifficulty('hard'), 8);
  assert.equal(pickIsStageTimed('easy', rng), false);
  assert.equal(pickIsStageTimed('hard', rng), false);
  assert.equal(pickIsStageTimed('medium', rng, true), false);
  const mediumTimedResults = new Set<boolean>();
  for (let i = 0; i < 30; i++) {
    mediumTimedResults.add(pickIsStageTimed('medium', rng));
  }
  assert.equal(mediumTimedResults.has(true), true);
  assert.equal(mediumTimedResults.has(false), true);

  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const mappedSize = getBoardSizeForDifficulty(diff);
    const stack = generateLayerStack(mappedSize, 7, rng, diff);
    assert.equal(stack.length, 7);
    for (const layer of stack) {
      assert.equal(
        layer.size,
        mappedSize,
        `every layer in ${diff} stack must keep exact size ${mappedSize}`
      );
      const sol: boolean[][] = layer.cells.map((row) => row.map((c) => c.solutionFilled));
      const cg: number[][] = layer.cells.map((row) => row.map((c) => c.clueValue));
      assert.equal(solveByOrthogonalNeighbors(mappedSize, cg, sol).allCellsDeduced, true);
    }
  }
  assert.ok(['easy', 'medium', 'hard'].includes(pickRandomDifficulty('medium', rng)));
});

test('balanced generator produces multi-step puzzles without giving away the whole board on move 1', () => {
  let totalSteps = 0;
  const count = 15;
  for (let seed = 1; seed <= count; seed++) {
    const puzzle = generatePuzzle(7, createSeededRng(seed * 1301));
    const solution: boolean[][] = puzzle.cells.map((row) => row.map((c) => c.solutionFilled));
    const clueGrid: number[][] = puzzle.cells.map((row) => row.map((c) => c.clueValue));
    const check = solveByOrthogonalNeighbors(7, clueGrid, solution);
    assert.equal(check.allTargetsDeduced, true);
    assert.ok(check.firstStepForced >= 2);
    assert.ok(check.steps >= 3, `seed ${seed} steps=${check.steps} should require multi-step thinking`);
    assert.ok(
      check.firstStepForced < puzzle.totalTargets,
      `seed ${seed} should not solve every target on step 1`
    );
    totalSteps += check.steps;
  }
  assert.ok(totalSteps / count >= 3, 'average deduction chain should be at least 3 steps');
});

test('getAdjacentCoords stays 4-way orthogonal while getClueNeighborCoords returns full row+column cross', () => {
  assert.equal(getAdjacentCoords(5, 2, 2).length, 4);
  assert.equal(getClueNeighborCoords(5, 2, 2, 1).length, 8);
  assert.equal(getClueNeighborCoords(5, 2, 2, 4).length, 8);
  assert.equal(getClueNeighborCoords(6, 0, 0, 5).length, 10);
  assert.equal(getClueNeighborCoords(6, 3, 2, 6).length, 10);
});

test('20000-level progression keeps levels 1-20 easy then cycles 5 easy/medium and 1 hard', () => {
  assert.equal(TOTAL_LEVELS, 20000);
  assert.equal(EASY_INTRO_LEVEL_COUNT, 20);
  const rng = createSeededRng(777);

  for (let level = 1; level <= 20; level++) {
    assert.equal(getDifficultyForLevel(level, rng), 'easy', `level ${level} must be easy`);
  }

  let sawEasyAfter20 = false;
  let sawMediumAfter20 = false;
  for (let level = 21; level <= 80; level++) {
    const diff = getDifficultyForLevel(level, rng);
    const isHardSlot = (level - 21) % 6 === 5;
    if (isHardSlot) {
      assert.equal(diff, 'hard', `level ${level} (6th in post-20 cycle) must be hard`);
    } else {
      assert.ok(diff === 'easy' || diff === 'medium', `level ${level} must be easy or medium (got ${diff})`);
      if (diff === 'easy') sawEasyAfter20 = true;
      if (diff === 'medium') sawMediumAfter20 = true;
    }
  }
  assert.equal(sawEasyAfter20, true, 'post-20 cycle must include easy levels');
  assert.equal(sawMediumAfter20, true, 'post-20 cycle must include medium levels');
  assert.equal(getDifficultyForLevel(19999, () => 0.1), 'easy');
  assert.equal(getDifficultyForLevel(19999, () => 0.9), 'medium');
  assert.equal(getDifficultyForLevel(20000, rng), 'hard');
});
