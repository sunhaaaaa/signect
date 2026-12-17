import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { loadProgress, onProgressChange, type ProgressData } from '../lib/progressStore'

/**
 * The learner's progress as React state (null until the first read). It
 * refreshes whenever progress is saved anywhere — including when signing in
 * merges in progress from another device — so a page that stays open (the
 * header, MyPage right after login) never shows a stale level or streak.
 */
export function useProgress(): [ProgressData | null, Dispatch<SetStateAction<ProgressData | null>>] {
  const [progress, setProgress] = useState<ProgressData | null>(null)

  useEffect(() => {
    setProgress(loadProgress())
    return onProgressChange(() => setProgress(loadProgress()))
  }, [])

  return [progress, setProgress]
}
