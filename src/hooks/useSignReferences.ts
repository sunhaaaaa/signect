import { useCallback, useEffect, useMemo, useState } from 'react'
import { signReferences as localSignReferences } from '../data/signReferences'
import { koCollator } from '../lib/collator'
import type { SignReference } from '../types/sign'

// Sorting ~2,800 labels is cheap once but wasteful on every page mount, so the
// result is kept per downloaded dataset (the array identity is stable).
const labelsCache = new WeakMap<SignReference[], string[]>()
function labelsFor(wordReferences: SignReference[]): string[] {
  let labels = labelsCache.get(wordReferences)
  if (!labels) {
    labels = Array.from(new Set([...localSignReferences, ...wordReferences].map((r) => r.label))).sort(koCollator.compare)
    labelsCache.set(wordReferences, labels)
  }
  return labels
}

let cachedWordReferences: SignReference[] | null = null
let inFlightFetch: Promise<SignReference[] | null> | null = null

/** Resolves to null (not []) when the download failed, so callers can offer a retry. */
function fetchWordReferences(): Promise<SignReference[] | null> {
  if (cachedWordReferences) return Promise.resolve(cachedWordReferences)
  if (!inFlightFetch) {
    inFlightFetch = fetch('/data/signReferences.word.json')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data: SignReference[]) => {
        cachedWordReferences = data
        return data
      })
      .catch(() => {
        // Don't cache a failure as if it were a real (empty) result — []
        // is truthy, so caching it here would make every future call see
        // "already loaded" and never retry, permanently losing every
        // word-dependent feature (Dictionary, Learn's word tab, word-based
        // games) for the rest of the session over one bad network blip.
        // Clearing inFlightFetch lets the next fetch try again; this caller
        // resolves to null so it isn't left hanging and can show a retry.
        inFlightFetch = null
        return null
      })
  }
  return inFlightFetch
}

/**
 * Loads the pre-built AIHub word-sign reference vectors (public/data) and
 * merges them with any locally captured references from /dev/capture.
 */
export function useSignReferences() {
  const [wordReferences, setWordReferences] = useState<SignReference[]>(
    cachedWordReferences ?? [],
  )
  const [isLoading, setIsLoading] = useState(cachedWordReferences === null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (cachedWordReferences) return
    let cancelled = false
    fetchWordReferences().then((data) => {
      if (cancelled) return
      if (data) setWordReferences(data)
      setFailed(data === null)
      setIsLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [attempt])

  /** Tries the download again after a failure. */
  const retry = useCallback(() => {
    setFailed(false)
    setIsLoading(true)
    setAttempt((n) => n + 1)
  }, [])

  const references = useMemo(
    () => [...localSignReferences, ...wordReferences],
    [wordReferences],
  )

  const labels = useMemo(() => labelsFor(wordReferences), [wordReferences])

  return { references, labels, isLoading, failed, retry }
}
