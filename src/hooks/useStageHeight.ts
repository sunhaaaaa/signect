import { useEffect, useRef, useState } from 'react'

/**
 * Measures how much viewport height remains below a ref'd element (down to
 * the bottom of the window, minus `bottomGap` for breathing room) so a
 * fixed-height layout — PracticeStage's camera/guide columns — can fill the
 * rest of the screen without the page needing to scroll. Recomputed on
 * resize/orientation change instead of a guessed constant, so it stays
 * correct regardless of how tall the header/tab bar/word title above it
 * actually render, on any screen.
 */
export function useStageHeight(bottomGap = 24, fallback = '52vh') {
  const ref = useRef<HTMLDivElement | null>(null)
  const [height, setHeight] = useState<string>(fallback)

  useEffect(() => {
    const measure = () => {
      const el = ref.current
      if (!el) return
      const top = el.getBoundingClientRect().top
      const available = window.innerHeight - top - bottomGap
      setHeight(`${Math.max(220, available)}px`)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [bottomGap])

  return { ref, height }
}
