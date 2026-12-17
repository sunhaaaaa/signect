#!/usr/bin/env node
/**
 * Derives category:'number' SignReferences (영/일/이/삼/사/오/육/칠/팔/구, the
 * Sino-Korean digit words 0-9) from the AIHub WORD dataset already merged by
 * build-word-references.mjs, instead of requiring a live /dev/capture
 * session — in Korean Sign Language there's no separate finger-spelling
 * system for digits; the number-word sign IS the 지숫자 digit sign.
 *
 * This is a SEPARATE script from build-word-references.mjs (not a mode of
 * it) because the output format and normalization convention are entirely
 * different:
 *   - build-word-references.mjs produces category:'word' entries, wrist-
 *     relative AND divided by hand-span (src/lib/handVector.ts's
 *     normalizeLandmarksScaled) — appropriate for DTW motion matching.
 *   - Numbers are matched via src/lib/signMatcher.ts's static cosine-
 *     similarity path instead, where every existing reference (consonants,
 *     vowels, in src/data/signReferences.ts) was captured live through
 *     /dev/capture using src/lib/handVector.ts's normalizeLandmarks: wrist-
 *     relative, x and y each normalized by the LIVE CAMERA FRAME's own
 *     width/height separately (MediaPipe's own convention) — NOT divided by
 *     hand span. Cosine similarity tolerates a uniform (isotropic) scale
 *     mismatch between two vectors but not an anisotropic one (x and y
 *     scaled differently) — using the DTW-oriented hand-span normalization
 *     here would introduce exactly that mismatch against live captures.
 *     This script replicates the frame-width/height convention instead,
 *     using AIHub's studio camera resolution (1920x1080, read from each
 *     frame's own `camparam.Intrinsics` principal point, which is close to
 *     half the frame's own width/height — verified empirically, not just
 *     assumed).
 *
 * Digits are STATIC held handshapes (unlike word signs, which are motion),
 * so instead of averaging the whole annotated clip — which smears together
 * the hand raising into position, holding the shape, and lowering away,
 * producing a washed-out, indistinct pose — this finds the most STABLE
 * (lowest frame-to-frame change) sub-window within the clip and averages
 * only that.
 *
 * Neither "more valid OpenPose frames" nor mean confidence reliably picks
 * the actual signing hand here: verified empirically on 이/2 that BOTH
 * hands read as fully valid with identical 1.0 mean confidence, and a
 * geometric-spread heuristic (larger avg fingertip-to-wrist distance)
 * actively picked the WRONG hand — the idle hand's OpenPose misdetections
 * were scattered enough to read as MORE spread than the real, controlled
 * counting handshape. Since these 10 digit clips are consecutive
 * WORD-number entries (2631-2640) almost certainly recorded in one sitting
 * by one signer, and the right hand was visually confirmed correct for 이
 * via a rendered skeleton, this defaults to the right hand (falling back
 * to left only if right-hand data is entirely absent) rather than an
 * unreliable per-clip heuristic — worth re-checking if a future signer
 * chunk's digits look wrong.
 *
 * Usage:
 *   node scripts/derive-number-references.mjs [datasetRoot]
 * Prints the derived SignReference objects as JSON to stdout — this is a
 * one-time/occasional derivation (10 digits), not part of the regular
 * incremental chunk-merge workflow, so it doesn't write files itself;
 * review the output, then hand-merge into src/data/signReferences.ts.
 */
import fs from 'node:fs'
import path from 'node:path'

const DATASET_ROOT = process.argv[2] || '/Users/tjsgkdia/Desktop/수어 영상/1.Training'
// Empirically verified from several frames' camparam.Intrinsics principal
// point (cx≈955, cy≈570 — half of 1920x1080), not just assumed.
const FRAME_W = 1920
const FRAME_H = 1080
const MIDDLE_MCP = 9
const CONF_THRESHOLD = 0.3
const WRIST_CONF_MIN = 0.2

const DIGITS = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
// NUMBER_CURRICULUM (src/data/curriculum.ts) uses digit strings '0'-'9' as
// the label, not the Korean number word used to find the AIHub morpheme
// data — output labels must match the curriculum's, or Learn.tsx's
// `references.filter(r => r.label === currentItem.label)` finds nothing
// despite the reference actually existing (real bug this fixes).
const DIGIT_VALUE = { 영: '0', 일: '1', 이: '2', 삼: '3', 사: '4', 오: '5', 육: '6', 칠: '7', 팔: '8', 구: '9' }

function loadJSON(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}
function toPoints(flat, count) {
  const points = []
  for (let i = 0; i < count; i++) points.push({ x: flat?.[i * 3] ?? 0, y: flat?.[i * 3 + 1] ?? 0, c: flat?.[i * 3 + 2] ?? 0 })
  return points
}
function meanConfidence(points) {
  return points.reduce((s, p) => s + p.c, 0) / points.length
}
function cosineSim(a, b) {
  let dot = 0,
    na = 0,
    nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}
/** Finds the seqId for a given digit label under a chunk's morpheme dir, skipping any homonym whose WORD-number doesn't fall in the sequential digit range (see 팔=arm vs 팔=8 collision). */
function findDigitSeqId(morphemeDir, label, chunk) {
  const files = fs.readdirSync(morphemeDir).filter((f) => f.endsWith('_F_morpheme.json'))
  const candidates = []
  for (const f of files) {
    const m = loadJSON(path.join(morphemeDir, f))
    if (m.data?.[0]?.attributes?.[0]?.name === label) candidates.push(f.replace('_morpheme.json', ''))
  }
  // The digit sense is WORD2631-2640 (영..구) — prefer a candidate in that
  // range when there's more than one (see 팔: WORD1147=arm, WORD2639=8).
  const inRange = candidates.filter((id) => {
    const n = Number(id.match(/WORD(\d+)_/)?.[1])
    return n >= 2631 && n <= 2640
  })
  return inRange[0] ?? candidates[0]
}

function normalizeFrame(hand) {
  const w = hand[0]
  return hand.map((p) => [(p.x - w.x) / FRAME_W, (p.y - w.y) / FRAME_H])
}
function findStableWindow(samples, holdFrames) {
  if (samples.length <= holdFrames) return samples
  let bestStart = 0
  let bestCost = Infinity
  for (let start = 0; start + holdFrames <= samples.length; start++) {
    let cost = 0
    for (let i = start + 1; i < start + holdFrames; i++) cost += 1 - cosineSim(samples[i - 1].flat(), samples[i].flat())
    const avgCost = cost / (holdFrames - 1)
    if (avgCost < bestCost) {
      bestCost = avgCost
      bestStart = start
    }
  }
  return samples.slice(bestStart, bestStart + holdFrames)
}

function deriveDigit(label, chunk) {
  const morphemeDir = path.join(DATASET_ROOT, 'morpheme', chunk)
  const keypointDir = path.join(DATASET_ROOT, chunk)
  const seqId = findDigitSeqId(morphemeDir, label, chunk)
  if (!seqId) return null

  const morpheme = loadJSON(path.join(morphemeDir, `${seqId}_morpheme.json`))
  const entry = morpheme.data?.[0]
  const { start, end } = entry
  const duration = morpheme.metaData.duration
  const seqDir = path.join(keypointDir, seqId)
  if (!fs.existsSync(seqDir)) return null
  const frameFiles = fs.readdirSync(seqDir).sort()
  const fps = frameFiles.length / duration
  const startFrame = Math.max(0, Math.floor(start * fps))
  const endFrame = Math.min(frameFiles.length - 1, Math.ceil(end * fps))

  const leftFrames = []
  const rightFrames = []
  for (let i = startFrame; i <= endFrame; i++) {
    const frame = loadJSON(path.join(seqDir, frameFiles[i]))
    const people = frame.people
    if (!people) continue
    const l = toPoints(people.hand_left_keypoints_2d, 21)
    const r = toPoints(people.hand_right_keypoints_2d, 21)
    if (l[0].c >= WRIST_CONF_MIN && meanConfidence(l) >= CONF_THRESHOLD) leftFrames.push(normalizeFrame(l))
    if (r[0].c >= WRIST_CONF_MIN && meanConfidence(r) >= CONF_THRESHOLD) rightFrames.push(normalizeFrame(r))
  }
  if (leftFrames.length === 0 && rightFrames.length === 0) return null

  const useLeft = rightFrames.length === 0
  let samples = useLeft ? leftFrames : rightFrames
  const side = useLeft ? 'left' : 'right'

  samples = findStableWindow(samples, Math.max(5, Math.round(samples.length * 0.35)))

  const avg = samples[0].map((_, pointIdx) => {
    let sx = 0,
      sy = 0
    for (const frame of samples) {
      sx += frame[pointIdx][0]
      sy += frame[pointIdx][1]
    }
    return [sx / samples.length, sy / samples.length]
  })

  return { seqId, side, framesUsed: samples.length, totalFrames: leftFrames.length + rightFrames.length, vector: avg.flat() }
}

const CHUNKS = fs
  .readdirSync(path.join(DATASET_ROOT, 'morpheme'))
  .filter((c) => fs.existsSync(path.join(DATASET_ROOT, c)))

const results = []
for (const label of DIGITS) {
  let best = null
  let bestChunk = null
  for (const chunk of CHUNKS) {
    const d = deriveDigit(label, chunk)
    if (!d) continue
    // Prefer whichever chunk's derivation shows the most fingertip
    // differentiation (max tip distance vs min tip distance) — a proxy for
    // "looks like a distinct counting handshape" rather than a blurred or
    // misread pose.
    const tips = [4, 8, 12, 16, 20].map((i) => Math.hypot(d.vector[i * 2], d.vector[i * 2 + 1]))
    const contrast = Math.max(...tips) - Math.min(...tips)
    if (!best || contrast > best.contrast) {
      best = { ...d, contrast }
      bestChunk = chunk
    }
  }
  results.push({ label: DIGIT_VALUE[label], sourceWord: label, chunk: bestChunk, ...best })
}

console.log(JSON.stringify(results, null, 2))
