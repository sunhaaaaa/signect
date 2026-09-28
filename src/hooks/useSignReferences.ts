import { useEffect, useMemo, useState } from 'react'
import { signReferences as localSignReferences } from '../data/signReferences'
import type { SignReference } from '../types/sign'

let cachedWordReferences: SignReference[] | null = null
let inFlightFetch: Promise<SignReference[]> | null = null

function fetchWordReferences(): Promise<SignReference[]> {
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
        // Clearing inFlightFetch lets the next mount's fetch try again;
        // this specific caller still resolves to [] so it isn't left hanging.
        inFlightFetch = null
        return []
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

  useEffect(() => {
    if (cachedWordReferences) return
    let cancelled = false
    fetchWordReferences().then((data) => {
      if (!cancelled) {
        setWordReferences(data)
        setIsLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const references = useMemo(
    () => [...localSignReferences, ...wordReferences],
    [wordReferences],
  )

  const labels = useMemo(
    () => Array.from(new Set(references.map((r) => r.label))).sort((a, b) => a.localeCompare(b, 'ko')),
    [references],
  )

  return { references, labels, isLoading }
}
