import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore'
import type { User } from 'firebase/auth'
import { db } from './firebase'

// leaderboardWeekly/{weekKey}/entries/{uid} — see firestore.rules: any signed-in
// user can read the whole board, but each user can only write their own entry.
// `weekKey` reuses progressStore's currentWeekRange().start format (Monday date,
// YYYY-MM-DD) so the local weekly point bucket and the Firestore doc line up.

export interface LeaderboardEntry {
  uid: string
  displayName: string
  points: number
  level: number
}

const MAX_NAME_LENGTH = 60 // matches validLeaderboardEntry in firestore.rules

/** A name the security rules will accept: non-empty (Kakao can return "") and at most 60 characters. */
export function boardName(displayName: string | null | undefined): string {
  const name = displayName?.trim()
  return name ? Array.from(name).slice(0, MAX_NAME_LENGTH).join('') : '수어러'
}

/** Upserts this user's current-week score. Call whenever local weekly points change. */
export async function writeWeeklyScore(
  user: User,
  weekKey: string,
  points: number,
  level: number,
): Promise<void> {
  if (!db) return
  const ref = doc(db, 'leaderboardWeekly', weekKey, 'entries', user.uid)
  await setDoc(ref, {
    displayName: boardName(user.displayName),
    points: Math.max(0, Math.round(points)),
    level: Math.max(0, Math.round(level)),
    updatedAt: serverTimestamp(),
  })
}

/** Top N entries for a given week, ranked by points descending. */
export async function fetchWeeklyLeaderboard(weekKey: string, limitN = 20): Promise<LeaderboardEntry[]> {
  if (!db) return []
  const entriesRef = collection(db, 'leaderboardWeekly', weekKey, 'entries')
  const q = query(entriesRef, orderBy('points', 'desc'), limit(limitN))
  const snap = await getDocs(q)
  return snap.docs.map((d) => {
    const data = d.data()
    return {
      uid: d.id,
      displayName: typeof data.displayName === 'string' ? data.displayName : '수어러',
      points: typeof data.points === 'number' ? data.points : 0,
      level: typeof data.level === 'number' ? data.level : 0,
    }
  })
}
