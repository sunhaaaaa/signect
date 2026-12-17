import { describe, expect, it } from 'vitest'
import { countSolutions, generateSolvedGrid, isBoardComplete, makePuzzle, type Difficulty } from '../sudoku'

const clues = (grid: number[][]) => grid.flat().filter((v) => v !== 0).length

describe('generateSolvedGrid', () => {
  it('returns a valid completed grid', () => {
    const grid = generateSolvedGrid()
    const group = (cells: number[]) => [...cells].sort().join('') === '123456789'
    for (let i = 0; i < 9; i++) {
      expect(group(grid[i])).toBe(true)
      expect(group(grid.map((row) => row[i]))).toBe(true)
      const r = Math.floor(i / 3) * 3
      const c = (i % 3) * 3
      expect(group([0, 1, 2].flatMap((dr) => [0, 1, 2].map((dc) => grid[r + dr][c + dc])))).toBe(true)
    }
  })
})

describe('makePuzzle', () => {
  it.each<Difficulty>(['easy', 'medium', 'hard'])('%s puzzles have exactly one solution', (difficulty) => {
    for (let i = 0; i < 3; i++) {
      const solution = generateSolvedGrid()
      const puzzle = makePuzzle(solution, difficulty)
      expect(countSolutions(puzzle.map((row) => [...row]), 2)).toBe(1)
      puzzle.forEach((row, r) => row.forEach((v, c) => v !== 0 && expect(v).toBe(solution[r][c])))
    }
  })

  it('removes cells in line with the difficulty', () => {
    const solution = generateSolvedGrid()
    expect(clues(makePuzzle(solution, 'easy'))).toBeLessThanOrEqual(41)
    expect(clues(makePuzzle(solution, 'hard'))).toBeLessThan(clues(makePuzzle(solution, 'easy')))
  })
})

describe('countSolutions', () => {
  it('stops counting at the limit for an empty grid', () => {
    const empty = Array.from({ length: 9 }, () => Array(9).fill(0))
    expect(countSolutions(empty, 2)).toBe(2)
  })

  it('returns 0 for a contradictory grid', () => {
    const grid = generateSolvedGrid()
    const value = grid[0][0]
    grid[0][0] = 0
    grid[0][1] = value // duplicate in the row; the blank at [0][0] now has no valid number
    expect(countSolutions(grid, 2)).toBe(0)
  })
})

describe('isBoardComplete', () => {
  it('is true only when every cell matches the solution', () => {
    const solution = generateSolvedGrid()
    expect(isBoardComplete(solution.map((row) => [...row]), solution)).toBe(true)
    const board = solution.map((row) => [...row])
    board[4][4] = board[4][4] === 1 ? 2 : 1
    expect(isBoardComplete(board, solution)).toBe(false)
  })
})
