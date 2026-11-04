import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  computeStreak,
  currentWeekRange,
  masteredCount,
  masteredWordLabels,
  mergeProgress,
  normalizeProgress,
  newlyMasteredCount,
  quizAccuracy,
  todayKey,
  weeklyAverageMinutes,
  weeklyPoints,
  type ProgressData,
} from '../progressStore'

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

// Local noon, so the tests do not depend on the machine's timezone offset.
const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0, 0)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(at(2026, 10, 14)) // a Wednesday
})
afterEach(() => vi.useRealTimers())

describe('todayKey', () => {
  it('zero-pads month and day', () => {
    vi.setSystemTime(at(2026, 3, 5))
    expect(todayKey()).toBe('2026-03-05')
  })
})

describe('computeStreak', () => {
  it('counts consecutive days ending today', () => {
    expect(computeStreak(progress({ activeDates: ['2026-10-12', '2026-10-13', '2026-10-14'] }))).toBe(3)
  })

  it('keeps the streak alive when today has no activity yet', () => {
    expect(computeStreak(progress({ activeDates: ['2026-10-12', '2026-10-13'] }))).toBe(2)
  })

  it('breaks on a gap and on no activity', () => {
    expect(computeStreak(progress({ activeDates: ['2026-10-14', '2026-10-12'] }))).toBe(1)
    expect(computeStreak(progress({ activeDates: ['2026-10-10'] }))).toBe(0)
    expect(computeStreak(progress())).toBe(0)
  })

  it('crosses a month boundary', () => {
    vi.setSystemTime(at(2026, 11, 2))
    expect(computeStreak(progress({ activeDates: ['2026-10-31', '2026-11-01', '2026-11-02'] }))).toBe(3)
  })
})

describe('currentWeekRange', () => {
  it('spans Monday to Sunday around today', () => {
    expect(currentWeekRange()).toEqual({ start: '2026-10-12', end: '2026-10-18' })
  })

  it('treats Sunday as the last day of its week, not the first of the next', () => {
    vi.setSystemTime(at(2026, 10, 18))
    expect(currentWeekRange()).toEqual({ start: '2026-10-12', end: '2026-10-18' })
    vi.setSystemTime(at(2026, 10, 19))
    expect(currentWeekRange().start).toBe('2026-10-19')
  })
})

describe('weeklyPoints', () => {
  it('reads only the current week bucket', () => {
    expect(weeklyPoints(progress({ pointsByWeek: { '2026-10-12': 40, '2026-10-05': 90 } }))).toBe(40)
    expect(weeklyPoints(progress())).toBe(0)
  })
})

describe('weeklyAverageMinutes', () => {
  it('averages over the days studied in the last 7 days, including day 6 ago but not day 7', () => {
    const data = progress({
      studyMsByDate: {
        '2026-10-14': 10 * 60000,
        '2026-10-08': 20 * 60000, // 6 days ago: counted
        '2026-10-07': 90 * 60000, // 7 days ago: ignored
      },
    })
    expect(weeklyAverageMinutes(data)).toBe(15)
  })

  it('is 0 with nothing recent', () => {
    expect(weeklyAverageMinutes(progress({ studyMsByDate: { '2026-09-01': 60000 } }))).toBe(0)
  })
})

describe('mastery and quiz stats', () => {
  it('counts mastered entries overall and per category', () => {
    const data = progress({
      mastered: [
        { key: 'word:가족', date: '2026-10-13' },
        { key: 'word:감사', date: '2026-10-01' },
        { key: 'number:영', date: '2026-10-14' },
      ],
    })
    expect(masteredCount(data)).toBe(3)
    expect(masteredCount(data, 'word')).toBe(2)
    expect(newlyMasteredCount(data, 1)).toBe(2)
  })

  it('rounds quiz accuracy and avoids dividing by zero', () => {
    expect(quizAccuracy(progress({ quizAttempts: 3, quizCorrect: 2 }))).toBe(67)
    expect(quizAccuracy(progress())).toBe(0)
  })
})

describe('masteredWordLabels', () => {
  it('returns only learned words, keeping labels that contain a colon intact', () => {
    const data = progress({
      mastered: [
        { key: 'word:간편', date: '2026-10-01' },
        { key: 'consonant:ㄱ', date: '2026-10-01' },
        { key: 'number:1', date: '2026-10-01' },
        { key: 'word:가:나', date: '2026-10-02' },
      ],
    })
    expect(masteredWordLabels(data)).toEqual(['간편', '가:나'])
    expect(masteredWordLabels(progress())).toEqual([])
  })
})

describe('mergeProgress', () => {
  const local = progress({
    mastered: [{ key: 'word:가족', date: '2026-10-05' }, { key: 'word:감사', date: '2026-10-09' }],
    activeDates: ['2026-10-09', '2026-10-10'],
    studyMsByDate: { '2026-10-09': 60000, '2026-10-10': 30000 },
    wordList: [{ label: '우유', addedAt: '2026-10-09' }],
    quizAttempts: 10,
    quizCorrect: 7,
    sudokuClears: 2,
    gameClearDates: ['2026-10-10'],
    equippedMascotItems: { hat: 'crown' },
    pointsByWeek: { '2026-10-05': 50 },
  })
  const remote = progress({
    mastered: [{ key: 'word:가족', date: '2026-10-02' }, { key: 'number:영', date: '2026-10-03' }],
    activeDates: ['2026-10-02', '2026-10-09'],
    studyMsByDate: { '2026-10-09': 90000, '2026-10-02': 10000 },
    wordList: [{ label: '강아지', addedAt: '2026-10-02' }, { label: '우유', addedAt: '2026-10-01' }],
    quizAttempts: 6,
    quizCorrect: 6,
    kkoddleWins: 1,
    gameClearDates: ['2026-10-02'],
    equippedMascotItems: { hat: 'beanie', necklace: 'chain' },
    pointsByWeek: { '2026-10-05': 80, '2026-09-28': 20 },
  })
  const merged = mergeProgress(local, remote)

  it('keeps everything mastered on either device, with the earliest date', () => {
    expect(merged.mastered.map((m) => m.key).sort()).toEqual(['number:영', 'word:감사', 'word:가족'].sort())
    expect(merged.mastered.find((m) => m.key === 'word:가족')?.date).toBe('2026-10-02')
  })

  it('unions dates and word lists without duplicates', () => {
    expect(merged.activeDates).toEqual(['2026-10-02', '2026-10-09', '2026-10-10'])
    expect(merged.gameClearDates).toEqual(['2026-10-02', '2026-10-10'])
    expect(merged.wordList.map((w) => w.label).sort()).toEqual(['강아지', '우유'])
    expect(merged.wordList.find((w) => w.label === '우유')?.addedAt).toBe('2026-10-01')
  })

  it('takes the larger per-day and per-week numbers instead of adding them', () => {
    expect(merged.studyMsByDate).toEqual({ '2026-10-09': 90000, '2026-10-10': 30000, '2026-10-02': 10000 })
    expect(merged.pointsByWeek).toEqual({ '2026-10-05': 80, '2026-09-28': 20 })
  })

  it('takes the larger counters and keeps correct answers within attempts', () => {
    expect(merged.quizAttempts).toBe(10)
    expect(merged.quizCorrect).toBe(7)
    expect(merged.sudokuClears).toBe(2)
    expect(merged.kkoddleWins).toBe(1)
    const skewed = mergeProgress(progress({ quizAttempts: 3, quizCorrect: 1 }), progress({ quizAttempts: 2, quizCorrect: 9 }))
    expect(skewed.quizCorrect).toBeLessThanOrEqual(skewed.quizAttempts)
  })

  it('prefers the local mascot choice but keeps remote-only slots', () => {
    expect(merged.equippedMascotItems).toEqual({ hat: 'crown', necklace: 'chain' })
  })

  it('is idempotent, so re-syncing the same data changes nothing', () => {
    expect(mergeProgress(merged, merged)).toEqual(merged)
  })

  it('does not mutate its inputs', () => {
    const before = JSON.stringify([local, remote])
    mergeProgress(local, remote)
    expect(JSON.stringify([local, remote])).toBe(before)
  })
})

describe('normalizeProgress', () => {
  it('fills missing fields of a partial or empty record', () => {
    expect(normalizeProgress({ quizAttempts: 4 }).mastered).toEqual([])
    expect(normalizeProgress(null).pointsByWeek).toEqual({})
    expect(normalizeProgress({ quizAttempts: 4 }).quizAttempts).toBe(4)
  })
})
