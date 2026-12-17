import { describe, expect, it, vi } from 'vitest'

// leaderboard.ts imports the Firebase SDK; only the pure name helper is under test.
vi.mock('firebase/firestore', () => ({}))
vi.mock('../firebase', () => ({ db: null }))

import { boardName } from '../leaderboard'

describe('boardName', () => {
  it('falls back for missing or blank names, which the security rules would reject', () => {
    expect(boardName(null)).toBe('수어러')
    expect(boardName(undefined)).toBe('수어러')
    expect(boardName('')).toBe('수어러')
    expect(boardName('   ')).toBe('수어러')
  })

  it('trims and keeps normal names', () => {
    expect(boardName('  황선하 ')).toBe('황선하')
  })

  it('caps the length at 60 characters without splitting an emoji', () => {
    expect(Array.from(boardName('가'.repeat(100)))).toHaveLength(60)
    const withEmoji = boardName('😀'.repeat(70))
    expect(Array.from(withEmoji)).toHaveLength(60)
    expect(withEmoji.includes('\uFFFD')).toBe(false)
  })
})
