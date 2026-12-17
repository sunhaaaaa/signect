import { describe, expect, it } from 'vitest'
import { QUIZ_ROUNDS, pickQuizWords } from '../quizWords'

const all = Array.from({ length: 40 }, (_, i) => `단어${i}`)

describe('pickQuizWords', () => {
  it('always returns five distinct questions when enough words exist', () => {
    for (const own of [[], ['단어1'], ['단어1', '단어2', '단어3'], all.slice(0, 12)]) {
      const { words } = pickQuizWords(own, all)
      expect(words).toHaveLength(QUIZ_ROUNDS)
      expect(new Set(words).size).toBe(QUIZ_ROUNDS)
    }
  })

  it('puts every own word in when there are fewer than five, and tops up from the rest', () => {
    const own = ['단어3', '단어9']
    const { words, ownCount } = pickQuizWords(own, all)
    expect(ownCount).toBe(2)
    expect(words).toEqual(expect.arrayContaining(own))
  })

  it('draws only from the own words when there are five or more', () => {
    const own = all.slice(0, 8)
    const { words, ownCount } = pickQuizWords(own, all)
    expect(ownCount).toBe(QUIZ_ROUNDS)
    expect(words.every((w) => own.includes(w))).toBe(true)
  })

  it('ignores duplicates in the own list', () => {
    const { words, ownCount } = pickQuizWords(['단어1', '단어1', '단어1'], all)
    expect(ownCount).toBe(1)
    expect(new Set(words).size).toBe(QUIZ_ROUNDS)
  })

  it('returns fewer only when the whole word set is smaller than the round count', () => {
    expect(pickQuizWords([], ['가', '나', '다']).words).toHaveLength(3)
    expect(pickQuizWords([], []).words).toEqual([])
  })
})
