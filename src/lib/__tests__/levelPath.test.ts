import { describe, expect, it } from 'vitest'
import { buildLevelPath } from '../levelPath'
import type { ProgressData } from '../progressStore'
import type { SignReference } from '../../types/sign'

const empty = (): ProgressData => ({
  mastered: [],
  activeDates: [],
  studyMsByDate: {},
  wordList: [],
  quizAttempts: 0,
  quizCorrect: 0,
  sudokuClears: 0,
  kkoddleWins: 0,
  gameClearDates: [],
  pointsByWeek: {},
})

const words: SignReference[] = Array.from({ length: 60 }, (_, i) => ({
  id: `word-${i}`,
  label: `단어${i}`,
  category: 'word' as const,
  topic: i % 2 ? '음식' : '동물·자연',
  vector: [],
}))

const masterNode = (node: { items: { category: string; label: string; isReview: boolean }[] }) =>
  node.items.filter((it) => !it.isReview).map((it) => ({ key: `${it.category}:${it.label}`, date: '2026-10-01' }))

describe('buildLevelPath', () => {
  it('starts at level 0 and is deterministic', () => {
    const a = buildLevelPath(words, empty())
    const b = buildLevelPath(words, empty())
    expect(a.level).toBe(0)
    expect(a.nodes.length).toBeGreaterThan(3)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })

  it('teaches every item exactly once across the new-item slots', () => {
    const { nodes } = buildLevelPath(words, empty())
    const labels = nodes.flatMap((n) => n.items.filter((it) => !it.isReview).map((it) => `${it.category}:${it.label}`))
    expect(new Set(labels).size).toBe(labels.length)
    expect(labels.filter((l) => l.startsWith('word:'))).toHaveLength(60)
  })

  it('levels up by the unbroken run of finished nodes from the start', () => {
    const base = buildLevelPath(words, empty())
    const firstTwo = [...masterNode(base.nodes[0]), ...masterNode(base.nodes[1])]
    const path = buildLevelPath(words, { ...empty(), mastered: firstTwo })
    expect(path.level).toBe(2)
    expect(path.currentIndex).toBe(2)
    expect(path.nodes[0].done && path.nodes[1].done && !path.nodes[2].done).toBe(true)
  })

  it('does not level up when only a later node was mastered out of order', () => {
    const base = buildLevelPath(words, empty())
    const path = buildLevelPath(words, { ...empty(), mastered: masterNode(base.nodes[3]) })
    expect(path.nodes[3].done).toBe(true)
    expect(path.level).toBe(0)
  })

  it('adds review items from earlier nodes after the first one', () => {
    const { nodes } = buildLevelPath(words, empty())
    expect(nodes[0].items.some((it) => it.isReview)).toBe(false)
    expect(nodes[3].items.some((it) => it.isReview)).toBe(true)
  })
})
