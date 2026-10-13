#!/usr/bin/env node
/**
 * Post-processes the word references/animations produced by
 * build-word-references.mjs so each reference tracks the hand that actually
 * signs.
 *
 * Why: the runtime (src/lib/animationData.ts extractDominantHandSequence) and
 * the build script both pick "the" hand as whichever has more valid wrist
 * frames, breaking ties toward the LEFT hand. OpenPose reports both hands as
 * valid in almost every frame, so that is a tie nearly every time and the left
 * hand wins — even for right-handed signers whose left hand just hangs at their
 * side. Result: ~36% of references were an idle hand (motion ~ 0) and could not
 * match anything a learner signs.
 *
 * What this does, per base animation (word-<seqId>.json):
 *   1. Re-reads the labeled window from the raw keypoints when they are on disk
 *      (signers REAL02-05; the original labeled window, not the +-8 frame
 *      "widened" one, which was chosen to maximise the wrong hand's motion).
 *      Falls back to the frames already in the animation file (REAL01).
 *   2. Picks the active hand: larger span-normalised wrist path length (the
 *      signing hand travels, the idle one does not); near-ties (<30%) fall
 *      back to larger hand-shape change (mean 1-cosine between frames).
 *   3. Makes the runtime tie-break choose that hand without hiding any
 *      skeleton: if the active hand is the right one, the idle left wrist is
 *      invalidated in the minimum number of frames so right has strictly more
 *      valid wrists (and vice versa). The Learn page still draws both hands.
 *   4. Rewrites `vector` (mean shape of the active hand) and `motion`.
 *      Sequences whose keypoint track covers only the first third of the
 *      video (fps ~ 10 vs 30; the labeled sign lies beyond the last frame) are
 *      unfixable: they get motion = 0 so pickScoringReferenceIds skips them
 *      whenever a sibling signer is usable.
 *
 * ids, labels, topics, entry counts and the animation schema are unchanged.
 *
 * Usage:
 *   node scripts/refine-word-references.mjs [refsIn] [animIn] [refsOut] [animOut] [datasetRoot]
 * Defaults read and write public/data in place.
 */
import fs from 'node:fs'
import path from 'node:path'

const REFS_IN = process.argv[2] || 'public/data/signReferences.word.json'
const ANIM_IN = process.argv[3] || 'public/data/animations'
const REFS_OUT = process.argv[4] || REFS_IN
const ANIM_OUT = process.argv[5] || ANIM_IN
const DATASET_ROOT = process.argv[6] || '/Users/tjsgkdia/Desktop/수어 영상/1.Training'

const POINT_CONF_MIN = 0.15
const MID = 9
const TRUNCATED_FPS = 25 // real data is ~30 fps; truncated tracks come out at ~10
const SIGNER_CHUNK = { REAL02: '02', REAL03: '03', REAL04: '04', REAL05: '05' }

const valid = (p) => p[0] >= 0 && p[1] >= 0
const loadJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

function cosine(a, b) {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb)
}

/** Wrist-relative, span-scaled 42-vectors of one hand (runtime extract rule). */
function handSequence(frames, hand) {
  const seq = []
  for (const f of frames) {
    const pts = hand ? f.right : f.left
    if (!valid(pts[0]) || !valid(pts[MID])) continue
    const span = Math.hypot(pts[MID][0] - pts[0][0], pts[MID][1] - pts[0][1]) || 1
    const v = []
    for (const [x, y] of pts) v.push((x - pts[0][0]) / span, (y - pts[0][1]) / span)
    seq.push(v)
  }
  return seq
}

function shapeMotion(frames, hand) {
  const seq = handSequence(frames, hand)
  if (seq.length < 5) return 0
  let sum = 0
  for (let i = 1; i < seq.length; i++) sum += 1 - cosine(seq[i - 1], seq[i])
  return sum / (seq.length - 1)
}

/** Wrist path length per frame, in units of the hand's median span. */
function wristPath(frames, hand) {
  let length = 0
  let prev = null
  const spans = []
  for (const f of frames) {
    const pts = hand ? f.right : f.left
    if (!valid(pts[0]) || !valid(pts[MID])) continue
    spans.push(Math.hypot(pts[MID][0] - pts[0][0], pts[MID][1] - pts[0][1]))
    if (prev) length += Math.hypot(pts[0][0] - prev[0], pts[0][1] - prev[1])
    prev = pts[0]
  }
  if (spans.length < 5) return 0
  spans.sort((a, b) => a - b)
  return length / (spans[Math.floor(spans.length / 2)] || 1) / (spans.length - 1)
}

function pickHand(frames) {
  const pl = wristPath(frames, 0)
  const pr = wristPath(frames, 1)
  if (pr > pl * 1.3) return 1
  if (pl > pr * 1.3) return 0
  return shapeMotion(frames, 1) > shapeMotion(frames, 0) ? 1 : 0
}

const validCount = (frames, hand) => frames.reduce((n, f) => n + (valid((hand ? f.right : f.left)[0]) ? 1 : 0), 0)

/** Invalidates the other hand's wrist in as few frames as needed so the runtime's "more valid frames, ties -> left" rule lands on `hand`. */
function steer(frames, hand) {
  const mine = validCount(frames, hand)
  const other = validCount(frames, 1 - hand)
  let toBlank = Math.max(0, other - mine + (hand === 1 ? 1 : 0))
  if (toBlank === 0) return frames
  const key = hand ? 'left' : 'right'
  return frames.map((f) => {
    if (toBlank > 0 && valid(f[key][0])) {
      toBlank--
      return { ...f, [key]: f[key].map((p, k) => (k === 0 ? [-1, -1] : p)) }
    }
    return f
  })
}

function mirrorX(vector) {
  return vector.map((v, i) => (i % 2 === 0 ? -v : v))
}

function meanVector(seq) {
  const sum = new Array(42).fill(0)
  for (const v of seq) for (let i = 0; i < 42; i++) sum[i] += v[i]
  return sum.map((x) => x / seq.length)
}

const round = Math.round
function toAnimPoints(flat, offset, count) {
  const out = []
  for (let k = 0; k < count; k++) {
    const c = flat?.[offset + k * 3 + 2] ?? 0
    out.push(c >= POINT_CONF_MIN ? [round(flat[offset + k * 3]), round(flat[offset + k * 3 + 1])] : [-1, -1])
  }
  return out
}

/** Original labeled window straight from the raw keypoints, or null if they are not on disk / unlabeled. */
function rawWindow(seqId) {
  const m = seqId.match(/^NIA_SL_WORD(\d+)_(REAL\d\d)_F$/)
  const chunk = m && SIGNER_CHUNK[m[2]]
  if (!chunk) return null
  const dir = path.join(DATASET_ROOT, chunk, seqId)
  const labelFile = path.join(DATASET_ROOT, 'morpheme', chunk, `${seqId}_morpheme.json`)
  if (!fs.existsSync(dir) || !fs.existsSync(labelFile)) return null
  const label = loadJSON(labelFile)
  const entry = label.data?.[0]
  const duration = label.metaData?.duration
  if (!entry || entry.start == null || entry.end == null || !duration) return null
  const files = fs.readdirSync(dir).sort()
  if (files.length === 0) return null
  const fps = files.length / duration
  const sf = Math.max(0, Math.floor(entry.start * fps))
  const ef = Math.min(files.length - 1, Math.ceil(entry.end * fps))
  const frames = []
  for (let i = sf; i <= ef; i++) {
    const people = loadJSON(path.join(dir, files[i])).people
    if (!people) continue
    frames.push({
      pose: toAnimPoints(people.pose_keypoints_2d, 0, 9),
      left: toAnimPoints(people.hand_left_keypoints_2d, 0, 21),
      right: toAnimPoints(people.hand_right_keypoints_2d, 0, 21),
    })
  }
  return frames.length >= 5 ? { frames, fps } : null
}

function main() {
  const refs = loadJSON(REFS_IN)
  fs.mkdirSync(ANIM_OUT, { recursive: true })
  fs.mkdirSync(path.dirname(REFS_OUT), { recursive: true })

  const result = new Map() // base id -> {vector, motion}
  const stats = { files: 0, fromRaw: 0, handSwitched: 0, steered: 0, truncated: 0 }

  for (const file of fs.readdirSync(ANIM_IN).filter((f) => f.endsWith('.json'))) {
    const anim = loadJSON(path.join(ANIM_IN, file))
    const seqId = anim.id.replace(/^word-/, '')
    const raw = rawWindow(seqId)
    let frames = raw ? raw.frames : anim.frames
    if (raw) stats.fromRaw++

    const wasLeft = validCount(frames, 0) >= validCount(frames, 1) ? 0 : 1
    const hand = pickHand(frames)
    if (hand !== wasLeft) stats.handSwitched++
    const steered = steer(frames, hand)
    if (steered !== frames) stats.steered++
    frames = steered

    const seq = handSequence(frames, hand)
    const truncated = anim.fps < TRUNCATED_FPS
    if (truncated) stats.truncated++
    const motion = truncated || seq.length < 5 ? 0 : shapeMotion(frames, hand)
    result.set(anim.id, { vector: seq.length ? meanVector(seq) : null, motion })

    fs.writeFileSync(path.join(ANIM_OUT, file), JSON.stringify({ id: anim.id, label: anim.label, fps: anim.fps, frames }))
    stats.files++
  }

  for (const ref of refs) {
    const r = result.get(ref.id.replace(/-mirror$/, ''))
    if (!r) continue
    if (r.vector) ref.vector = ref.id.endsWith('-mirror') ? mirrorX(r.vector) : r.vector
    ref.motion = r.motion
  }
  fs.writeFileSync(REFS_OUT, JSON.stringify(refs))
  console.log(stats)
}

main()
