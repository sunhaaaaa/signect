export type TileState = 'correct' | 'present' | 'absent'

/** Standard two-pass Wordle scoring — one tile per token (jamo, syllable, whatever the caller passes in). */
export function evaluateGuess(guessTokens: string[], targetTokens: string[]): TileState[] {
  const result: TileState[] = new Array(guessTokens.length).fill('absent')
  const targetUsed = new Array(targetTokens.length).fill(false)

  for (let i = 0; i < guessTokens.length; i++) {
    if (guessTokens[i] === targetTokens[i]) {
      result[i] = 'correct'
      targetUsed[i] = true
    }
  }
  for (let i = 0; i < guessTokens.length; i++) {
    if (result[i] === 'correct') continue
    const idx = targetTokens.findIndex((c, j) => c === guessTokens[i] && !targetUsed[j])
    if (idx !== -1) {
      result[i] = 'present'
      targetUsed[idx] = true
    }
  }
  return result
}

/**
 * The answer of the very first 수어 꼬들 game of a visit — always the same, so
 * a first-time player (and anyone demoing the game) gets a known, solvable
 * opener. It must decompose into exactly the board's 6 jamo (ㄱㅏㄴㅈㅏㅇ).
 * It does NOT need a sign reference of its own: the board is filled with
 * fingerspelled jamo, which have references.
 */
export const KKODDLE_FIRST_WORD = '간장'

export function todayKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** Deterministic pick from a word list, seeded by a string (e.g. today's date). */
export function pickWordForSeed(words: string[], seed: string): string {
  if (words.length === 0) return ''
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return words[hash % words.length]
}

export function pickRandomWord(words: string[], exclude?: string): string {
  if (words.length === 0) return ''
  // Filtering (instead of re-rolling until different) cannot loop forever when
  // every entry equals `exclude`.
  const candidates = exclude === undefined ? words : words.filter((word) => word !== exclude)
  if (candidates.length === 0) return words[0]
  return candidates[Math.floor(Math.random() * candidates.length)]
}
