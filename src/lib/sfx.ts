import { isSoundOn } from './soundSettings'

// Every effect is synthesized with the Web Audio API — no audio files to ship,
// download or license, and each one is a few oscillator notes.
export type SfxName = 'tap' | 'pop' | 'correct' | 'wrong' | 'success' | 'flip' | 'whoosh'

type AudioCtor = typeof AudioContext

interface Engine {
  ctx: AudioContext
  out: AudioNode
}

let engine: Engine | null = null

function getEngine(): Engine | null {
  if (typeof window === 'undefined') return null
  if (!engine) {
    const Ctor: AudioCtor | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext
    if (!Ctor) return null
    try {
      const ctx = new Ctor()
      // A compressor keeps stacked effects (tap + chime) from clipping.
      const compressor = ctx.createDynamicsCompressor()
      const master = ctx.createGain()
      master.gain.value = 0.7
      master.connect(compressor)
      compressor.connect(ctx.destination)
      engine = { ctx, out: master }
    } catch {
      return null
    }
  }
  if (engine.ctx.state === 'suspended') void engine.ctx.resume().catch(() => {})
  return engine
}

/** Browsers keep audio locked until a user gesture — call this from one. */
export function unlockAudio(): void {
  getEngine()
}

interface ToneOpts {
  freq: number
  start?: number
  dur: number
  type?: OscillatorType
  gain?: number
  slideTo?: number
}

function tone(e: Engine, { freq, start = 0, dur, type = 'sine', gain = 0.2, slideTo }: ToneOpts): void {
  const t0 = e.ctx.currentTime + start
  const osc = e.ctx.createOscillator()
  const g = e.ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g)
  g.connect(e.out)
  osc.start(t0)
  osc.stop(t0 + dur + 0.03)
}

function whoosh(e: Engine): void {
  const { ctx } = e
  const len = Math.floor(ctx.sampleRate * 0.28)
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 0.9
  const t0 = ctx.currentTime
  filter.frequency.setValueAtTime(500, t0)
  filter.frequency.exponentialRampToValueAtTime(2200, t0 + 0.26)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.09)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28)
  src.connect(filter)
  filter.connect(g)
  g.connect(e.out)
  src.start(t0)
}

const PLAYERS: Record<SfxName, (e: Engine) => void> = {
  tap: (e) => tone(e, { freq: 700, slideTo: 480, dur: 0.06, gain: 0.1 }),
  pop: (e) => tone(e, { freq: 420, slideTo: 880, dur: 0.08, gain: 0.15 }),
  flip: (e) => {
    tone(e, { freq: 260 + Math.random() * 60, slideTo: 180, dur: 0.05, type: 'triangle', gain: 0.12 })
  },
  correct: (e) => {
    tone(e, { freq: 659.25, dur: 0.18, type: 'triangle', gain: 0.2 })
    tone(e, { freq: 783.99, start: 0.08, dur: 0.18, type: 'triangle', gain: 0.2 })
    tone(e, { freq: 1046.5, start: 0.16, dur: 0.34, type: 'triangle', gain: 0.22 })
    tone(e, { freq: 2093, start: 0.16, dur: 0.2, gain: 0.05 })
  },
  wrong: (e) => {
    tone(e, { freq: 233, slideTo: 160, dur: 0.22, type: 'sawtooth', gain: 0.1 })
    tone(e, { freq: 196, slideTo: 120, start: 0.13, dur: 0.3, type: 'sawtooth', gain: 0.1 })
  },
  success: (e) => {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, i) => tone(e, { freq, start: i * 0.1, dur: 0.26, type: 'triangle', gain: 0.2 }))
    ;[1046.5, 1318.5, 1568].forEach((freq) => tone(e, { freq, start: 0.46, dur: 0.6, type: 'triangle', gain: 0.1 }))
  },
  whoosh,
}

/** Short haptic tick on phones — same on/off switch as the sounds. */
export function haptic(pattern: number | number[]): void {
  if (!isSoundOn()) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // unsupported
  }
}

export function playSfx(name: SfxName): void {
  if (!isSoundOn()) return
  const e = getEngine()
  if (!e) return
  try {
    PLAYERS[name](e)
  } catch {
    // audio is decoration — never let it break a screen
  }
}
