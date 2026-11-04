import { describe, expect, it } from 'vitest'
import { evaluateGuess, pickRandomWord, pickWordForSeed } from '../wordle'

describe('evaluateGuess', () => {
  it('marks exact, misplaced, and missing tokens', () => {
    expect(evaluateGuess(['ㄱ', 'ㅏ', 'ㅈ'], ['ㄱ', 'ㅈ', 'ㅗ'])).toEqual(['correct', 'absent', 'present'])
  })

  it('does not credit a repeated token more times than the target holds it', () => {
    expect(evaluateGuess(['ㅏ', 'ㅏ', 'ㅏ'], ['ㅏ', 'ㄴ', 'ㅡ'])).toEqual(['correct', 'absent', 'absent'])
    expect(evaluateGuess(['ㄴ', 'ㅏ', 'ㅏ'], ['ㅏ', 'ㄴ', 'ㅡ'])).toEqual(['present', 'present', 'absent'])
  })
})

describe('pickWordForSeed', () => {
  it('is deterministic for the same seed and handles an empty list', () => {
    const words = ['가', '나', '다', '라']
    expect(pickWordForSeed(words, '2026-10-26')).toBe(pickWordForSeed(words, '2026-10-26'))
    expect(pickWordForSeed([], 'x')).toBe('')
  })
})

describe('pickRandomWord', () => {
  it('never returns the excluded word when another exists', () => {
    for (let i = 0; i < 50; i++) expect(pickRandomWord(['가', '나'], '가')).toBe('나')
  })

  it('does not hang when every word equals the excluded one', () => {
    expect(pickRandomWord(['가', '가'], '가')).toBe('가')
    expect(pickRandomWord([], '가')).toBe('')
    expect(pickRandomWord(['가'])).toBe('가')
  })
})
