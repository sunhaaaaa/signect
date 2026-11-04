import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computeDailyQuests, computeWeeklyQuests, suggestReviewWords } from '../quests'
import type { ProgressData } from '../progressStore'

const progress = (over: Partial<ProgressData> = {}): ProgressData => ({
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
  ...over,
})
const done = (tasks: { id: string; done: boolean }[]) => Object.fromEntries(tasks.map((t) => [t.id, t.done]))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 14, 12)) // Wed 2026-10-14, local noon
})
afterEach(() => vi.useRealTimers())

describe('computeDailyQuests', () => {
  it('is all open for a fresh learner', () => {
    expect(done(computeDailyQuests(progress()))).toEqual({ 'daily-study': false, 'daily-word': false, 'daily-game': false })
  })

  it('needs a full five minutes of study today', () => {
    expect(done(computeDailyQuests(progress({ studyMsByDate: { '2026-10-14': 299_999 } })))['daily-study']).toBe(false)
    expect(done(computeDailyQuests(progress({ studyMsByDate: { '2026-10-14': 300_000 } })))['daily-study']).toBe(true)
  })

  it('counts only a WORD mastered today and a game cleared today', () => {
    const data = progress({
      mastered: [
        { key: 'number:영', date: '2026-10-14' },
        { key: 'word:가족', date: '2026-10-13' },
      ],
      gameClearDates: ['2026-10-13'],
    })
    expect(done(computeDailyQuests(data))).toEqual({ 'daily-study': false, 'daily-word': false, 'daily-game': false })
    const today = progress({ mastered: [{ key: 'word:가족', date: '2026-10-14' }], gameClearDates: ['2026-10-14'] })
    expect(done(computeDailyQuests(today))).toMatchObject({ 'daily-word': true, 'daily-game': true })
  })
})

describe('computeWeeklyQuests', () => {
  it('sums study time and game clears inside the Monday-Sunday week only', () => {
    const data = progress({
      studyMsByDate: { '2026-10-12': 20 * 60000, '2026-10-14': 10 * 60000, '2026-10-11': 99 * 60000 },
      gameClearDates: ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-11'],
    })
    expect(done(computeWeeklyQuests(data))).toEqual({ 'weekly-study': true, 'weekly-game': true })
  })

  it('does not count last week toward this week', () => {
    const data = progress({ studyMsByDate: { '2026-10-11': 60 * 60000 }, gameClearDates: ['2026-10-10', '2026-10-11', '2026-10-09'] })
    expect(done(computeWeeklyQuests(data))).toEqual({ 'weekly-study': false, 'weekly-game': false })
  })
})

describe('suggestReviewWords', () => {
  it('returns the oldest mastered words first, words only, up to the limit', () => {
    const data = progress({
      mastered: [
        { key: 'word:다', date: '2026-10-03' },
        { key: 'number:영', date: '2026-09-01' },
        { key: 'word:가', date: '2026-10-01' },
        { key: 'word:나', date: '2026-10-02' },
        { key: 'word:라', date: '2026-10-04' },
      ],
    })
    expect(suggestReviewWords(data)).toEqual(['가', '나', '다'])
    expect(suggestReviewWords(data, 1)).toEqual(['가'])
  })
})
