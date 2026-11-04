// Client-side learning-progress tracker. Everything here reads and writes a
// single localStorage record, per-browser, so guests keep their progress. A
// signed-in learner's record is also mirrored to Firestore and merged across
// devices by lib/progressSync.ts, which uses mergeProgress / replaceProgress /
// onProgressChange below.
const STORAGE_KEY = 'signect:progress:v1'

export interface MasteredEntry {
  /** `${category}:${label}`, e.g. "word:간편" or "consonant:ㄱ". */
  key: string
  /** YYYY-MM-DD the item was first mastered. */
  date: string
}

export interface WordListEntry {
  label: string
  addedAt: string
}

export interface ProgressData {
  mastered: MasteredEntry[]
  activeDates: string[]
  studyMsByDate: Record<string, number>
  wordList: WordListEntry[]
  quizAttempts: number
  quizCorrect: number
  sudokuClears: number
  kkoddleWins: number
  /** Dates (YYYY-MM-DD) on which at least one game was cleared/won — powers the "오늘/이번 주 게임 플레이" quests. */
  gameClearDates: string[]
  /** Equipped mascot item id per slot ("palette"/"outfit"/"hat"/"necklace"), see lib/mascotItems.ts. */
  equippedMascotItems?: Record<string, string>
  /** Gamification points earned, bucketed by Monday-start week key (see currentWeekRange). Powers the weekly ranking once that exists. */
  pointsByWeek: Record<string, number>
}

function emptyProgress(): ProgressData {
  return {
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
  }
}

export function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function loadProgress(): ProgressData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyProgress()
    const parsed = JSON.parse(raw)
    return { ...emptyProgress(), ...parsed }
  } catch {
    return emptyProgress()
  }
}

const listeners = new Set<() => void>()

/** Calls `listener` after every local save. Returns an unsubscribe function. */
export function onProgressChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function save(data: ProgressData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // private browsing / quota exceeded — progress just won't persist this session
  }
  listeners.forEach((listener) => listener())
}

/** Overwrites the local record (used after merging in progress from another device). */
export function replaceProgress(data: ProgressData): void {
  save(data)
}

/** Fills any field a stored/remote record is missing, so older or partial data is safe to use. */
export function normalizeProgress(raw: Partial<ProgressData> | null | undefined): ProgressData {
  return { ...emptyProgress(), ...(raw ?? {}) }
}

const unionSorted = (a: string[], b: string[]) => Array.from(new Set([...a, ...b])).sort()

function maxByKey(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { ...a }
  for (const [key, value] of Object.entries(b)) out[key] = Math.max(out[key] ?? 0, value)
  return out
}

/**
 * Combines progress from two devices without losing either side's work: sets
 * are unioned (an item mastered on either device stays mastered, with its
 * earliest date), per-day / per-week numbers and counters take the larger value
 * (re-syncing the same data can therefore never double count), and the local
 * mascot choice wins over the remote one.
 */
export function mergeProgress(local: ProgressData, remote: ProgressData): ProgressData {
  const mastered = new Map<string, MasteredEntry>()
  for (const entry of [...remote.mastered, ...local.mastered]) {
    const seen = mastered.get(entry.key)
    if (!seen || entry.date < seen.date) mastered.set(entry.key, entry)
  }
  const wordList = new Map<string, WordListEntry>()
  for (const entry of [...remote.wordList, ...local.wordList]) {
    const seen = wordList.get(entry.label)
    if (!seen || entry.addedAt < seen.addedAt) wordList.set(entry.label, entry)
  }
  const quizAttempts = Math.max(local.quizAttempts, remote.quizAttempts)
  const equipped = { ...remote.equippedMascotItems, ...local.equippedMascotItems }

  return {
    mastered: Array.from(mastered.values()),
    activeDates: unionSorted(local.activeDates, remote.activeDates),
    studyMsByDate: maxByKey(local.studyMsByDate, remote.studyMsByDate),
    wordList: Array.from(wordList.values()),
    quizAttempts,
    quizCorrect: Math.min(Math.max(local.quizCorrect, remote.quizCorrect), quizAttempts),
    sudokuClears: Math.max(local.sudokuClears, remote.sudokuClears),
    kkoddleWins: Math.max(local.kkoddleWins, remote.kkoddleWins),
    gameClearDates: unionSorted(local.gameClearDates, remote.gameClearDates),
    ...(Object.keys(equipped).length > 0 ? { equippedMascotItems: equipped } : {}),
    pointsByWeek: maxByKey(local.pointsByWeek, remote.pointsByWeek),
  }
}

function touchActivity(data: ProgressData) {
  const t = todayKey()
  if (!data.activeDates.includes(t)) data.activeDates.push(t)
}

function touchGameClear(data: ProgressData) {
  const t = todayKey()
  if (!data.gameClearDates.includes(t)) data.gameClearDates.push(t)
}

/** Awards gamification points into the current week's bucket (see currentWeekRange). */
function addPoints(data: ProgressData, amount: number) {
  const week = currentWeekRange().start
  data.pointsByWeek[week] = (data.pointsByWeek[week] ?? 0) + amount
}

/** Call when the learner successfully matches an item for the first time. Idempotent per key. */
export function markMastered(category: string, label: string): ProgressData {
  const data = loadProgress()
  const key = `${category}:${label}`
  if (!data.mastered.some((m) => m.key === key)) {
    data.mastered.push({ key, date: todayKey() })
    addPoints(data, 10)
  }
  touchActivity(data)
  save(data)
  return data
}

export function logActivity(): ProgressData {
  const data = loadProgress()
  touchActivity(data)
  save(data)
  return data
}

/** Accumulates time-on-task, bucketed by day, for the weekly-average stat. */
export function addStudyMs(ms: number): void {
  if (!Number.isFinite(ms) || ms <= 0) return
  const data = loadProgress()
  const t = todayKey()
  data.studyMsByDate[t] = (data.studyMsByDate[t] ?? 0) + ms
  touchActivity(data)
  save(data)
}

export function toggleWordListEntry(label: string): { data: ProgressData; added: boolean } {
  const data = loadProgress()
  const idx = data.wordList.findIndex((w) => w.label === label)
  let added: boolean
  if (idx === -1) {
    data.wordList.unshift({ label, addedAt: todayKey() })
    added = true
  } else {
    data.wordList.splice(idx, 1)
    added = false
  }
  save(data)
  return { data, added }
}

export function isInWordList(label: string, data: ProgressData = loadProgress()): boolean {
  return data.wordList.some((w) => w.label === label)
}

/** Labels of every word the learner has mastered (in a lesson or in 학습하기), in the order they were learned. */
export function masteredWordLabels(data: ProgressData): string[] {
  const prefix = 'word:'
  return data.mastered.filter((m) => m.key.startsWith(prefix)).map((m) => m.key.slice(prefix.length))
}

export function recordQuizResult(correct: boolean): ProgressData {
  const data = loadProgress()
  data.quizAttempts += 1
  if (correct) {
    data.quizCorrect += 1
    addPoints(data, 5)
  }
  touchActivity(data)
  save(data)
  return data
}

export function recordSudokuClear(): ProgressData {
  const data = loadProgress()
  data.sudokuClears += 1
  addPoints(data, 30)
  touchActivity(data)
  touchGameClear(data)
  save(data)
  return data
}

export function recordKkoddleWin(): ProgressData {
  const data = loadProgress()
  data.kkoddleWins += 1
  addPoints(data, 50)
  touchActivity(data)
  touchGameClear(data)
  save(data)
  return data
}

/** Equips an item into its slot. Caller is responsible for checking it's unlocked (see lib/mascotItems.ts). */
export function setEquippedMascotItem(slot: string, itemId: string): ProgressData {
  const data = loadProgress()
  data.equippedMascotItems = { ...data.equippedMascotItems, [slot]: itemId }
  save(data)
  return data
}

/** Consecutive days ending today (or yesterday, if today has no activity yet). */
export function computeStreak(data: ProgressData): number {
  if (data.activeDates.length === 0) return 0
  const set = new Set(data.activeDates)
  const cursor = new Date()
  if (!set.has(todayKey())) cursor.setDate(cursor.getDate() - 1)

  let streak = 0
  while (set.has(dateKey(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export function masteredCount(data: ProgressData, categoryPrefix?: string): number {
  if (!categoryPrefix) return data.mastered.length
  return data.mastered.filter((m) => m.key.startsWith(`${categoryPrefix}:`)).length
}

export function newlyMasteredCount(data: ProgressData, sinceDaysAgo: number): number {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - sinceDaysAgo)
  const cutoffKey = dateKey(cutoff)
  return data.mastered.filter((m) => m.date >= cutoffKey).length
}

export function totalStudyMs(data: ProgressData): number {
  return Object.values(data.studyMsByDate).reduce((sum, ms) => sum + ms, 0)
}

/** Average minutes/day over days that actually had any study time in the last 7 days. */
export function weeklyAverageMinutes(data: ProgressData): number {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - 6)
  const cutoffKey = dateKey(cutoff)

  let sumMs = 0
  let days = 0
  for (const [date, ms] of Object.entries(data.studyMsByDate)) {
    if (date >= cutoffKey) {
      sumMs += ms
      days += 1
    }
  }
  return days > 0 ? Math.round(sumMs / days / 60000) : 0
}

export function quizAccuracy(data: ProgressData): number {
  if (data.quizAttempts === 0) return 0
  return Math.round((data.quizCorrect / data.quizAttempts) * 100)
}

/** Monday-start week window (YYYY-MM-DD, inclusive) containing today. */
export function currentWeekRange(): { start: string; end: string } {
  const now = new Date()
  const dow = (now.getDay() + 6) % 7 // 0=Mon .. 6=Sun
  const monday = new Date(now)
  monday.setDate(now.getDate() - dow)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  return { start: dateKey(monday), end: dateKey(sunday) }
}

/** Points earned in the current week — will back the weekly ranking once accounts sync this across users. */
export function weeklyPoints(data: ProgressData): number {
  return data.pointsByWeek[currentWeekRange().start] ?? 0
}
