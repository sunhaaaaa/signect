const KEY = 'signect:sound:v1'

function readInitial(): boolean {
  try {
    return localStorage.getItem(KEY) !== '0'
  } catch {
    return true
  }
}

let on = readInitial()
const listeners = new Set<() => void>()

/** Single on/off switch for every sound effect, TTS line and haptic tick. */
export function isSoundOn(): boolean {
  return on
}

export function setSoundOn(next: boolean): void {
  on = next
  try {
    localStorage.setItem(KEY, next ? '1' : '0')
  } catch {
    // private mode / quota — the choice just won't survive a reload
  }
  listeners.forEach((l) => l())
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
