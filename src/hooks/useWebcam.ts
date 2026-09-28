import { useCallback, useEffect, useRef, useState } from 'react'

export function useWebcam() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  // Guards against overlapping start() calls — the "카메라 시작" button has
  // no disabled/loading state of its own, so a rapid double-click (or just
  // an impatient re-click while the permission prompt is up) fires start()
  // twice before the first getUserMedia() call resolves and isActive
  // updates. Without this, each call gets its own independent MediaStream;
  // streamRef.current only ever holds the last one, so stop() releases just
  // that one and every earlier stream's tracks keep running (leaked camera
  // access) for as long as the tab stays open.
  const isStartingRef = useRef(false)
  // Flipped false on unmount so a getUserMedia() call still in flight at
  // that point (e.g. the user clicked "카메라 시작" then immediately
  // navigated away before the permission prompt resolved) doesn't attach
  // its stream after the fact — nothing would ever call stop() on it again
  // once this hook is gone, so it would otherwise leak for the rest of the
  // tab's life.
  const isMountedRef = useRef(true)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  const [isActive, setIsActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = useCallback(async () => {
    if (isStartingRef.current) return
    isStartingRef.current = true
    setError(null)
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true })
    } catch {
      if (isMountedRef.current) setError('카메라 접근 권한이 필요합니다.')
      isStartingRef.current = false
      return
    }

    if (!isMountedRef.current) {
      stream.getTracks().forEach((track) => track.stop())
      isStartingRef.current = false
      return
    }

    // A stream from an earlier, already-resolved start() this hook didn't
    // clean up (e.g. isActive was still false when that call landed) —
    // stop it before switching over, so it doesn't leak either.
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = stream
    try {
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setIsActive(true)
    } catch {
      // Permission was already granted and the stream is live at this point
      // (camera light on) — a play() failure is a different problem than a
      // permission denial, and leaving the stream running with isActive
      // still false would leak an active camera with no way to stop it.
      stream.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      setError('카메라를 시작하지 못했습니다. 다시 시도해주세요.')
    } finally {
      isStartingRef.current = false
    }
  }, [])

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    isStartingRef.current = false
    setIsActive(false)
  }, [])

  useEffect(() => stop, [stop])

  return { videoRef, isActive, error, start, stop }
}
