import { useEffect, useSyncExternalStore } from 'react'
import { isSoundOn, setSoundOn, subscribeSound } from '../lib/soundSettings'
import { playSfx, unlockAudio } from '../lib/sfx'

export function useSoundEnabled(): [boolean, (next: boolean) => void] {
  const enabled = useSyncExternalStore(subscribeSound, isSoundOn, () => true)
  return [enabled, setSoundOn]
}

/**
 * One delegated listener gives every button and link in the app a press
 * sound, instead of wiring each of them up. Elements that make their own
 * sound (quiz choices) opt out with data-sfx="off".
 */
export function useGlobalTapSound(): void {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      unlockAudio()
      const target = e.target instanceof Element ? e.target : null
      const el = target?.closest('button, a[href], [role="button"]')
      if (!el) return
      if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return
      if (el.closest('[data-sfx="off"]')) return
      playSfx('tap')
    }
    document.addEventListener('pointerdown', onDown, { capture: true, passive: true })
    return () => document.removeEventListener('pointerdown', onDown, { capture: true })
  }, [])
}
