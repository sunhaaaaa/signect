import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from './firebase'
import { loadProgress, mergeProgress, normalizeProgress, onProgressChange, replaceProgress } from './progressStore'

const UPLOAD_DELAY_MS = 2500

let activeUid: string | null = null
let stopListening: (() => void) | null = null
let uploadTimer: ReturnType<typeof setTimeout> | null = null
const inFlight = new Map<string, Promise<void>>()

const progressDoc = (uid: string) => (db ? doc(db, 'users', uid, 'progress', 'summary') : null)

/**
 * Makes a signed-in learner's progress follow them across devices: merges the
 * stored record with this browser's, keeps the merged result in both places,
 * and from then on uploads each local change (debounced). Safe to call from
 * several components at once — one sync runs per user.
 */
export function syncProgress(uid: string): Promise<void> {
  const existing = inFlight.get(uid)
  if (existing) return existing
  const run = doSync(uid).finally(() => inFlight.delete(uid))
  inFlight.set(uid, run)
  return run
}

async function doSync(uid: string): Promise<void> {
  const ref = progressDoc(uid)
  if (!ref) return

  const snap = await getDoc(ref)
  const local = loadProgress()
  const merged = snap.exists() ? mergeProgress(local, normalizeProgress(snap.data())) : local
  replaceProgress(merged) // before listening, so this write does not trigger an upload
  await setDoc(ref, merged)

  stopProgressSync()
  activeUid = uid
  stopListening = onProgressChange(() => {
    if (uploadTimer) clearTimeout(uploadTimer)
    uploadTimer = setTimeout(() => {
      const target = activeUid ? progressDoc(activeUid) : null
      if (target) void setDoc(target, loadProgress()).catch(() => undefined) // offline: the next change retries
    }, UPLOAD_DELAY_MS)
  })
}

/** Stops uploading (on sign-out). The local record stays as it is. */
export function stopProgressSync(): void {
  stopListening?.()
  stopListening = null
  if (uploadTimer) clearTimeout(uploadTimer)
  uploadTimer = null
  activeUid = null
}
