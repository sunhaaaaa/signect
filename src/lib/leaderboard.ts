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
    displayName: user.displayName ?? '수어러',
    points,
    level,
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
