import { isSoundOn } from './soundSettings'

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
}

let voice: SpeechSynthesisVoice | null = null

// Voices load asynchronously (empty on the first call in Chrome), so look
// them up lazily at speak time and again whenever the list changes.
function pickVoice(s: SpeechSynthesis): SpeechSynthesisVoice | null {
  if (voice) return voice
  const korean = s.getVoices().filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('ko'))
  voice =
    korean.find((v) => /google|yuna|sunhi|heami|natural/i.test(v.name)) ?? korean.find((v) => v.default) ?? korean[0] ?? null
  return voice
}

if (synth()) {
  synth()!.addEventListener?.('voiceschanged', () => {
    voice = null
  })
}

export function stopSpeaking(): void {
  try {
    synth()?.cancel()
  } catch {
    // ignore
  }
}

/** Reads `text` aloud in Korean, replacing anything still being spoken. */
export function speak(text: string, opts: { rate?: number; pitch?: number } = {}): void {
  if (!isSoundOn()) return
  const s = synth()
  if (!s) return
  try {
    s.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'ko-KR'
    const v = pickVoice(s)
    if (v) u.voice = v
    u.rate = opts.rate ?? 1.05
    u.pitch = opts.pitch ?? 1.1
    s.speak(u)
  } catch {
    // TTS is a bonus on top of the on-screen feedback
  }
}

const NATIVE_COUNT = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열']

/** "3문제"-style counts read naturally ("세 문제") instead of Sino-Korean digits. */
export function nativeCount(n: number): string {
  return NATIVE_COUNT[n] ?? String(n)
}

const CORRECT_LINES = ['정답입니다!', '맞았어요!', '잘했어요!', '정답이에요!']
const WRONG_LINES = ['오답입니다. 다시 골라보세요.', '아쉬워요. 다시 한 번 골라보세요.', '틀렸어요. 다시 도전해보세요.']

export function pickLine(lines: readonly string[], seed: number): string {
  return lines[Math.abs(seed) % lines.length]
}

export function correctLine(seed: number): string {
  return pickLine(CORRECT_LINES, seed)
}

export function wrongLine(seed: number): string {
  return pickLine(WRONG_LINES, seed)
}

export function resultLine(solved: number, total: number): string {
  if (total > 0 && solved === total) return `대단해요! ${nativeCount(total)} 문제를 모두 맞혔어요!`
  if (solved === 0) return `수고했어요. 다시 한 번 도전해볼까요?`
  return `${nativeCount(total)} 문제 중 ${nativeCount(solved)} 문제를 맞혔어요!`
}
