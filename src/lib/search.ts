import { choseongOf, isChoseongQuery } from './hangul'

/**
 * Relevance of a word to a search query — lower is better, null means no match.
 * Exact word, then words that start with the query, then words that merely
 * contain it; a consonant-only query ("ㄱㅈ") matches on 초성 the same way.
 */
export function matchRank(label: string, query: string): number | null {
  if (!query) return 0
  if (label === query) return 0
  if (label.startsWith(query)) return 1
  if (label.includes(query)) return 2
  if (isChoseongQuery(query)) {
    const initials = choseongOf(label)
    if (initials === query) return 0
    if (initials.startsWith(query)) return 1
    if (initials.includes(query)) return 2
  }
  return null
}

/** Filters and orders labels by {@link matchRank}, keeping their incoming order within a rank. */
export function searchLabels(labels: string[], query: string): string[] {
  const q = query.trim()
  if (!q) return labels
  const ranked: { label: string; rank: number; index: number }[] = []
  labels.forEach((label, index) => {
    const rank = matchRank(label, q)
    if (rank !== null) ranked.push({ label, rank, index })
  })
  return ranked.sort((a, b) => a.rank - b.rank || a.index - b.index).map((r) => r.label)
}
