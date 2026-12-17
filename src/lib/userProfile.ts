import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import type { User } from 'firebase/auth'
import { db } from './firebase'
import { syncProgress } from './progressSync'

/**
 * Runs once per sign-in (called from useAuth's onAuthStateChanged). Creates
 * the user's Firestore profile on first login, then merges this browser's
 * progress with the stored record (see progressSync.ts) so a first-time
 * sign-in keeps what was tracked as a guest and a new device picks up where
 * the learner left off.
 */
export async function ensureUserProfile(user: User): Promise<void> {
  if (!db) return
  const userRef = doc(db, 'users', user.uid)
  const userSnap = await getDoc(userRef)

  if (!userSnap.exists()) {
    await setDoc(userRef, {
      displayName: user.displayName ?? '수어러',
      photoURL: user.photoURL ?? null,
      level: 1,
      totalPoints: 0,
      streak: { current: 0, longest: 0, lastActiveDate: null },
      unlockedMascotItems: [],
      equippedMascotItems: {},
      createdAt: serverTimestamp(),
    })
  }

  await syncProgress(user.uid)
}
