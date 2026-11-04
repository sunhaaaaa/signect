export type Grid = number[][] // 9x9, 0 = empty
export type Difficulty = 'easy' | 'medium' | 'hard'

const CLUES_BY_DIFFICULTY: Record<Difficulty, number> = {
  easy: 40,
  medium: 32,
  hard: 26,
}

function shuffled<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function isValidPlacement(grid: Grid, row: number, col: number, num: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === num || grid[i][col] === num) return false
  }
  const boxRow = Math.floor(row / 3) * 3
  const boxCol = Math.floor(col / 3) * 3
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if (grid[r][c] === num) return false
    }
  }
  return true
}

function solve(grid: Grid): boolean {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] === 0) {
        for (const num of shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
          if (isValidPlacement(grid, row, col, num)) {
            grid[row][col] = num
            if (solve(grid)) return true
            grid[row][col] = 0
          }
        }
        return false
      }
    }
  }
  return true
}

/** A fully solved 9x9 grid, generated via randomized backtracking. */
export function generateSolvedGrid(): Grid {
  const grid: Grid = Array.from({ length: 9 }, () => Array(9).fill(0))
  solve(grid)
  return grid
}

/**
 * Counts solutions of a (partially filled) grid, giving up once `limit` is
 * reached. Always branches on the empty cell with the fewest candidates, which
 * keeps even sparse puzzles fast.
 */
export function countSolutions(grid: Grid, limit = 2): number {
  let bestRow = -1
  let bestCol = -1
  let bestCandidates: number[] | null = null
  for (let row = 0; row < 9 && bestCandidates?.length !== 0; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] !== 0) continue
      const candidates: number[] = []
      for (let num = 1; num <= 9; num++) if (isValidPlacement(grid, row, col, num)) candidates.push(num)
      if (bestCandidates === null || candidates.length < bestCandidates.length) {
        bestRow = row
        bestCol = col
        bestCandidates = candidates
        if (candidates.length === 0) break
      }
    }
  }
  if (bestCandidates === null) return 1 // no empty cell left: this grid is itself a solution
  let found = 0
  for (const num of bestCandidates) {
    grid[bestRow][bestCol] = num
    found += countSolutions(grid, limit - found)
    grid[bestRow][bestCol] = 0
    if (found >= limit) break
  }
  return found
}

/**
 * Removes cells from a solved grid to make a puzzle with exactly ONE solution,
 * so the game can safely flag any entry that differs from `solution` as wrong
 * (a puzzle with several solutions would mark valid entries red). A cell is
 * only blanked if the puzzle stays uniquely solvable, so a hard puzzle may
 * keep a few more clues than its target when no further cell can be removed.
 */
export function makePuzzle(solution: Grid, difficulty: Difficulty): Grid {
  const puzzle = solution.map((row) => [...row])
  const cellsToRemove = 81 - CLUES_BY_DIFFICULTY[difficulty]
  const positions = shuffled(Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9] as const))
  let removed = 0
  for (const [r, c] of positions) {
    if (removed >= cellsToRemove) break
    const value = puzzle[r][c]
    puzzle[r][c] = 0
    if (countSolutions(puzzle, 2) === 1) removed++
    else puzzle[r][c] = value
  }
  return puzzle
}

export function isBoardComplete(board: Grid, solution: Grid): boolean {
  return board.every((row, r) => row.every((value, c) => value === solution[r][c]))
}
