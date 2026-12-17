import { useEffect, useState } from 'react'
import { fetchAnimation, extractDominantHandSequence } from '../lib/animationData'

const MIN_FRAMES = 5

/**
 * Loads every signer's real motion for a word as DTW-comparable sequences, so
 * a recording can be scored against all of them instead of one. Returns null
 * while loading; an empty array means none of the files had a usable sequence.
 */
export function useWordScoringReferences(signIds: string[]): number[][][] | null {
  const [sequences, setSequences] = useState<number[][][] | null>(null)
  const key = signIds.join('|')

  useEffect(() => {
    if (!key) {
      setSequences(null)
      return
    }
    let cancelled = false
    setSequences(null)

    Promise.all(key.split('|').map((id) => fetchAnimation(id.replace(/-mirror$/, '')))).then((all) => {
      if (cancelled) return
      setSequences(
        all
          .map((data) => (data ? extractDominantHandSequence(data) : []))
          .filter((sequence) => sequence.length >= MIN_FRAMES),
      )
    })

    return () => {
      cancelled = true
    }
  }, [key])

  return sequences
}
