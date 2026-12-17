import { describe, expect, it } from 'vitest'
import { matchRank, searchLabels } from '../search'

describe('matchRank', () => {
  it('ranks exact, then prefix, then contains', () => {
    expect(matchRank('가족', '가족')).toBe(0)
    expect(matchRank('가족회의', '가족')).toBe(1)
    expect(matchRank('대가족', '가족')).toBe(2)
    expect(matchRank('나무', '가족')).toBeNull()
  })

  it('matches consonant-only queries on 초성', () => {
    expect(matchRank('가족', 'ㄱㅈ')).toBe(0)
    expect(matchRank('가족회의', 'ㄱㅈ')).toBe(1)
    expect(matchRank('대가족', 'ㄱㅈ')).toBe(2)
    expect(matchRank('나무', 'ㄱㅈ')).toBeNull()
  })

  it('treats an empty query as matching everything', () => {
    expect(matchRank('아무거나', '')).toBe(0)
  })
})

describe('searchLabels', () => {
  const labels = ['대가족', '가족회의', '가족', '나무']

  it('orders by relevance and keeps the incoming order inside a rank', () => {
    expect(searchLabels(labels, '가족')).toEqual(['가족', '가족회의', '대가족'])
    expect(searchLabels(labels, 'ㄱㅈ')).toEqual(['가족', '가족회의', '대가족'])
  })

  it('returns the list untouched for a blank query', () => {
    expect(searchLabels(labels, '  ')).toBe(labels)
  })
})
