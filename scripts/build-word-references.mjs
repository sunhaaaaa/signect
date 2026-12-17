#!/usr/bin/env node
/**
 * Converts the AIHub 한국수어 WORD dataset (OpenPose keypoints + morpheme
 * labels) into Signect's SignReference format, plus a per-word skeleton
 * animation the Learn page can play back as a stand-in for a demo video
 * (the dataset ships keypoints only, no raw video files).
 *
 * Only the front-facing camera ("_F") sequences are used, since the app
 * matches against a single front-facing webcam. For each word:
 *   1. Read the morpheme label + [start, end] time window.
 *   2. Convert that window to a frame-index range using fps = frames / duration.
 *   3. For each frame, pull hand_left/right_keypoints_2d (21 pts) and the
 *      upper-body subset of pose_keypoints_2d (9 pts: nose/neck/shoulders/
 *      elbows/wrists/mid-hip), each as (x, y, confidence).
 *   4. Reference vector: keep the hand with more high-confidence frames (the
 *      "active" hand), normalize each kept frame to a 42-dim (x, y) vector
 *      relative to the wrist, and average into one vector per word. Also
 *      emit a horizontally-mirrored copy (negate x) so both left- and
 *      right-handed signers / camera mirroring still match reasonably well.
 *   5. Animation: every frame in the window (raw pixel coords, low-confidence
 *      points marked [-1,-1]) is written to public/data/animations/<seqId>.json
 *      for looped skeleton playback.
 *
 * PIPELINE: this script -> `npm run data:refine` -> recover-missing-word-references.mjs
 * -> `npm run data:slim` (shrinks the file the app downloads; see that script).
 *
 * RUN scripts/refine-word-references.mjs AFTER this script (`npm run data:refine`).
 * Step 4 above picks the hand with more valid frames and breaks ties toward
 * the left hand; OpenPose marks both hands valid almost every frame, so the
 * idle left hand of right-handed signers was chosen for ~36% of references.
 * The refine pass re-selects the hand that actually travels.
 *
 * AIHub sequence IDs encode their source as NIA_SL_WORD####_<SRC>##_<CAM>,
 * where <SRC> is SYN (아바타 합성) or REAL (실제 사람 스튜디오 촬영). REAL is the
 * genuine "실측 데이터" the project's 기획서 claims — SYN was an earlier,
 * smaller stand-in. This script always prefers REAL over SYN: after merging,
 * any SYN-derived reference is dropped for a label that also has a
 * REAL-derived reference (and its now-unused animation file is deleted too).
 *
 * INCREMENTAL / disk-constrained workflow: the full REAL keypoint set is
 * ~150GB+ across 16 numbered chunks, too big to keep all at once on a small
 * disk. So this script MERGES with whatever is already in OUT_PATH instead
 * of overwriting it — run it once per downloaded chunk, then delete that
 * chunk's raw keypoint/morpheme folders; already-merged entries from earlier
 * chunks stay in OUT_PATH even after their source folders are gone.
 *
 * Usage:
 *   node scripts/build-word-references.mjs [datasetRoot] [outFile] [animDir]
 *
 * <datasetRoot> must directly contain `morpheme/` plus one numbered folder
 * per keypoint chunk currently on disk (this matches how AIHub's zips
 * actually extract — morpheme labels nest under `morpheme/<chunk>/`, but
 * each keypoint zip extracts straight to `<datasetRoot>/<chunk>/`, no
 * `keypoint/` wrapper), e.g.:
 *   <datasetRoot>/<chunk>/<seqId>/<seqId>_<frame>_keypoints.json
 *   <datasetRoot>/morpheme/<chunk>/<seqId>_morpheme.json
 * Whatever chunk subfolders exist under `morpheme/` at run time are the ones
 * processed — no need to list them; download/extract only a few chunks at a
 * time and re-run.
 */
import fs from 'node:fs'
import path from 'node:path'

const DATASET_ROOT = process.argv[2] || '/Users/tjsgkdia/Desktop/수어 영상/1.Training'
const OUT_PATH = process.argv[3] || 'public/data/signReferences.word.json'
const ANIM_DIR = process.argv[4] || 'public/data/animations'
const CONF_THRESHOLD = 0.3
const WRIST_CONF_MIN = 0.2
const MIN_VALID_FRAMES = 5
const POINT_CONF_MIN = 0.15
const POSE_POINT_COUNT = 9 // nose, neck, R/L shoulder, R/L elbow, R/L wrist, mid-hip (BODY_25 order 0-8)

function loadJSON(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

function loadExisting(outPath) {
  if (!fs.existsSync(outPath)) return []
  try {
    return JSON.parse(fs.readFileSync(outPath, 'utf8'))
  } catch {
    return []
  }
}

/** Chunk subfolders currently on disk under <datasetRoot>/morpheme — whatever's there gets processed. */
function detectChunks(datasetRoot) {
  const morphemeRoot = path.join(datasetRoot, 'morpheme')
  if (!fs.existsSync(morphemeRoot)) return []
  return fs
    .readdirSync(morphemeRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
}

/** Splits a flat OpenPose [x,y,c, x,y,c, ...] array into `count` {x,y,c} points. */
function toPoints(flat, count) {
  const points = []
  for (let i = 0; i < count; i++) {
    const x = flat?.[i * 3]
    const y = flat?.[i * 3 + 1]
    const c = flat?.[i * 3 + 2]
    points.push({ x: x ?? 0, y: y ?? 0, c: c ?? 0 })
  }
  return points
}

function meanConfidence(points) {
  return points.reduce((sum, p) => sum + p.c, 0) / points.length
}

const MIDDLE_MCP = 9

/** Wrist-to-middle-MCP pixel distance — see src/lib/handVector.ts's
 * handSpan/normalizeLandmarksScaled docstring for what per-frame division
 * by this does and doesn't fix (intra-clip distance drift, not the
 * studio-camera-vs-webcam scale gap). */
function handSpan(points) {
  const wrist = points[0]
  const mid = points[MIDDLE_MCP]
  const span = Math.hypot(mid.x - wrist.x, mid.y - wrist.y)
  return span > 1e-6 ? span : 1
}

/** Wrist-relative (x, y), scaled by hand span, flattened to 42 numbers. */
function normalize2D(points) {
  const wrist = points[0]
  const span = handSpan(points)
  const vector = []
  for (const p of points) {
    vector.push((p.x - wrist.x) / span, (p.y - wrist.y) / span)
  }
  return vector
}

// Mirrors src/lib/animationData.ts's extractDominantHandSequence and
// src/lib/handVector.ts's cosineSimilarity so `motion` (below) measures
// quality in exactly the space dtwScore actually compares in at runtime —
// see that pair of functions' docstrings for why raw pixel movement isn't
// the right metric (translation/scale don't matter, only hand-shape change
// frame to frame does).
function isValidAnimPoint([x, y]) {
  return x >= 0 && y >= 0
}

function animHandSpan(hand) {
  const [wx, wy] = hand[0]
  const [mx, my] = hand[MIDDLE_MCP]
  const span = Math.hypot(mx - wx, my - wy)
  return span > 1e-6 ? span : 1
}

function extractDominantHandSequenceFromAnim(frames) {
  let leftValid = 0
  let rightValid = 0
  for (const f of frames) {
    if (isValidAnimPoint(f.left[0])) leftValid++
    if (isValidAnimPoint(f.right[0])) rightValid++
  }
  const useLeft = leftValid >= rightValid
  const sequence = []
  for (const f of frames) {
    const hand = useLeft ? f.left : f.right
    const wrist = hand[0]
    if (!isValidAnimPoint(wrist) || !isValidAnimPoint(hand[MIDDLE_MCP])) continue
    const span = animHandSpan(hand)
    const vector = []
    for (const [x, y] of hand) vector.push((x - wrist[0]) / span, (y - wrist[1]) / span)
    sequence.push(vector)
  }
  return sequence
}

function cosineSim(a, b) {
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

/** Average frame-to-frame (1 - cosine similarity) of the animation's dominant
 * hand — near 0 means the hand shape barely changes across the whole clip
 * (AIHub morpheme-boundary annotation missing the actual sign), which makes
 * a reference unreliable regardless of how confident the raw keypoints are. */
function motionQualityFromAnim(frames) {
  const sequence = extractDominantHandSequenceFromAnim(frames)
  if (sequence.length < 2) return 0
  let sum = 0
  for (let i = 1; i < sequence.length; i++) sum += 1 - cosineSim(sequence[i - 1], sequence[i])
  return sum / (sequence.length - 1)
}

function mirrorX(vector) {
  const out = new Array(vector.length)
  for (let i = 0; i < vector.length; i += 2) {
    out[i] = -vector[i]
    out[i + 1] = vector[i + 1]
  }
  return out
}

function averageVectors(vectors) {
  const length = vectors[0].length
  const sum = new Array(length).fill(0)
  for (const vector of vectors) {
    for (let i = 0; i < length; i++) sum[i] += vector[i]
  }
  return sum.map((value) => value / vectors.length)
}

/** Raw [x, y] pairs for animation playback; low-confidence points -> [-1, -1]. */
function toAnimPoints(points) {
  return points.map((p) => (p.c >= POINT_CONF_MIN ? [Math.round(p.x), Math.round(p.y)] : [-1, -1]))
}

const MOTION_HEALTHY_THRESHOLD = 0.001
// When the annotated [start, end] window looks near-static, search this many
// extra frames on either side for a same-width sub-range with real motion —
// see the comment above the widening block in processSequence for why. Kept
// small deliberately: a wider margin found more "rescues" but sampling
// showed the ones that actually crossed the healthy threshold needed a
// 33-43% window shift to get there, which risks confidently presenting
// transition motion (hand settling in/out) as the verified sign — worse
// than staying honestly near-static. This stays to a handful of frames, a
// plausible boundary-annotation nudge, not a search for motion elsewhere.
const WIDEN_MARGIN_FRAMES = 8

/** One parsed record per frame index in [lo, hi] (positional — null where
 * `people` is missing), so a same-width window can be re-evaluated by
 * slicing this array instead of re-reading files per candidate position. */
function readFrameRecords(seqDir, frameFiles, lo, hi) {
  const records = []
  for (let i = lo; i <= hi; i++) {
    const frame = loadJSON(path.join(seqDir, frameFiles[i]))
    const people = frame.people
    if (!people) {
      records.push(null)
      continue
    }
    const leftPts = toPoints(people.hand_left_keypoints_2d, 21)
    const rightPts = toPoints(people.hand_right_keypoints_2d, 21)
    const posePts = toPoints(people.pose_keypoints_2d, POSE_POINT_COUNT)
    const leftOk = leftPts[0].c >= WRIST_CONF_MIN && meanConfidence(leftPts) >= CONF_THRESHOLD
    const rightOk = rightPts[0].c >= WRIST_CONF_MIN && meanConfidence(rightPts) >= CONF_THRESHOLD
    records.push({
      leftVec: leftOk ? normalize2D(leftPts) : null,
      rightVec: rightOk ? normalize2D(rightPts) : null,
      anim: { pose: toAnimPoints(posePts), left: toAnimPoints(leftPts), right: toAnimPoints(rightPts) },
    })
  }
  return records
}

/** Collapses a slice of frame records into {leftSamples, rightSamples, animFrames} — same shape processSequence built inline before the widening logic existed. */
function buildFromRecords(records) {
  const leftSamples = []
  const rightSamples = []
  const animFrames = []
  for (const r of records) {
    if (!r) continue
    if (r.leftVec) leftSamples.push(r.leftVec)
    if (r.rightVec) rightSamples.push(r.rightVec)
    animFrames.push(r.anim)
  }
  return { leftSamples, rightSamples, animFrames }
}

function bestSamples(leftSamples, rightSamples) {
  return leftSamples.length >= rightSamples.length ? leftSamples : rightSamples
}

/** Average frame-to-frame (1 - cosine similarity) of build-time normalized
 * samples — same shape-change metric as motionQualityFromAnim, computed
 * directly on `samples` instead of round-tripping through a written
 * animation file. */
function sampleMotionQuality(samples) {
  if (samples.length < 2) return 0
  let sum = 0
  for (let i = 1; i < samples.length; i++) sum += 1 - cosineSim(samples[i - 1], samples[i])
  return sum / (samples.length - 1)
}

function processSequence(seqId, keypointDir, morpheme) {
  const entry = morpheme.data?.[0]
  const label = entry?.attributes?.[0]?.name
  const { start, end } = entry ?? {}
  const duration = morpheme.metaData?.duration
  if (!label || start == null || end == null || !duration) return null

  const seqDir = path.join(keypointDir, seqId)
  if (!fs.existsSync(seqDir)) return null

  const frameFiles = fs.readdirSync(seqDir).sort()
  if (frameFiles.length === 0) return null

  const fps = frameFiles.length / duration
  const startFrame = Math.max(0, Math.floor(start * fps))
  const endFrame = Math.min(frameFiles.length - 1, Math.ceil(end * fps))
  const width = endFrame - startFrame + 1

  const narrowRecords = readFrameRecords(seqDir, frameFiles, startFrame, endFrame)
  const narrowBuilt = buildFromRecords(narrowRecords)
  let samples = bestSamples(narrowBuilt.leftSamples, narrowBuilt.rightSamples)
  if (samples.length < MIN_VALID_FRAMES) return null

  let quality = sampleMotionQuality(samples)
  let bestVector = averageVectors(samples)
  let bestAnimFrames = narrowBuilt.animFrames
  let widened = false

  // AIHub's own morpheme-boundary annotation is sometimes off for a given
  // word slot (verified: healthy words' cross-signer siblings stay healthy
  // ~80% of the time, but already-near-static words' siblings stay
  // near-static ~90% of the time — that gap points at the annotation, not
  // signer-specific noise). When the annotated window itself looks
  // near-static, search a bit wider around it for a same-width sub-range
  // with real motion, in case the boundary was just shifted rather than the
  // sign being genuinely absent. Only runs for that minority of sequences —
  // an already-healthy window is used exactly as annotated, unchanged.
  if (quality < MOTION_HEALTHY_THRESHOLD) {
    const wideLo = Math.max(0, startFrame - WIDEN_MARGIN_FRAMES)
    const wideHi = Math.min(frameFiles.length - 1, endFrame + WIDEN_MARGIN_FRAMES)
    if (wideLo < startFrame || wideHi > endFrame) {
      const beforeRecords = wideLo < startFrame ? readFrameRecords(seqDir, frameFiles, wideLo, startFrame - 1) : []
      const afterRecords = wideHi > endFrame ? readFrameRecords(seqDir, frameFiles, endFrame + 1, wideHi) : []
      const records = [...beforeRecords, ...narrowRecords, ...afterRecords]
      const narrowOffset = beforeRecords.length

      for (let offset = 0; offset + width <= records.length; offset++) {
        if (offset === narrowOffset) continue // already evaluated above
        const built = buildFromRecords(records.slice(offset, offset + width))
        const candidateSamples = bestSamples(built.leftSamples, built.rightSamples)
        if (candidateSamples.length < MIN_VALID_FRAMES) continue
        const candidateQuality = sampleMotionQuality(candidateSamples)
        if (candidateQuality > quality) {
          quality = candidateQuality
          bestVector = averageVectors(candidateSamples)
          bestAnimFrames = built.animFrames
          // NOTE: this fires on ANY improvement, however marginal (with ~40
          // candidate positions tried, some trivially-higher match is almost
          // always found) — it does NOT mean the sequence became usable.
          // `crossedThreshold` below is the metric that actually means that.
          widened = true
        }
      }
    }
  }

  const crossedThreshold = widened && quality >= MOTION_HEALTHY_THRESHOLD
  return { label, vector: bestVector, fps, frames: bestAnimFrames, motion: quality, widened, crossedThreshold }
}

function main() {
  const chunks = detectChunks(DATASET_ROOT)
  if (chunks.length === 0) {
    console.error(`No morpheme/<chunk> subfolders found under ${DATASET_ROOT}`)
    console.error('Expected <datasetRoot>/morpheme/<chunk>/ and <datasetRoot>/keypoint/<chunk>/ to exist.')
    process.exit(1)
  }
  console.log(`chunks to process: ${chunks.join(', ')}`)

  const newResults = []
  let processed = 0
  let skipped = 0
  let widenedAny = 0
  let widenedCrossedThreshold = 0

  fs.mkdirSync(ANIM_DIR, { recursive: true })

  for (const chunk of chunks) {
    const morphemeDir = path.join(DATASET_ROOT, 'morpheme', chunk)
    const keypointDir = path.join(DATASET_ROOT, chunk)
    if (!fs.existsSync(keypointDir)) {
      console.warn(`skipping chunk ${chunk}: no ${chunk}/ folder next to morpheme/ (keypoint zip not downloaded/extracted yet)`)
      continue
    }

    const files = fs.readdirSync(morphemeDir).filter((f) => f.endsWith('_F_morpheme.json'))

    for (const file of files) {
      const seqId = file.replace('_morpheme.json', '')
      const morpheme = loadJSON(path.join(morphemeDir, file))
      const result = processSequence(seqId, keypointDir, morpheme)

      if (!result) {
        skipped++
        continue
      }

      const id = `word-${seqId}`
      newResults.push({ id, label: result.label, category: 'word', vector: result.vector, motion: result.motion })
      newResults.push({
        id: `${id}-mirror`,
        label: result.label,
        category: 'word',
        vector: mirrorX(result.vector),
        motion: result.motion,
      })

      fs.writeFileSync(
        path.join(ANIM_DIR, `${id}.json`),
        JSON.stringify({ id, label: result.label, fps: result.fps, frames: result.frames }),
      )

      if (result.widened) widenedAny++
      if (result.crossedThreshold) widenedCrossedThreshold++
      processed++
    }
  }

  // Merge with whatever's already in OUT_PATH (earlier chunks whose raw
  // source folders may have since been deleted to free disk space).
  const existing = loadExisting(OUT_PATH)
  const newIds = new Set(newResults.map((r) => r.id))
  const merged = [...existing.filter((r) => !newIds.has(r.id)), ...newResults]

  // Prefer a REAL entry (real human footage) over SYN (avatar synthesis) per
  // label — but only once that label actually has a HEALTHY REAL entry. A
  // near-static REAL recording (the same annotation issue the widening
  // logic above targets) is worse than the SYN avatar fallback, not
  // automatically better just for being real footage — every entry here
  // already has `motion` (from processSequence this run, or backfilled
  // below for entries carried over from earlier runs), so this can check
  // quality rather than mere presence.
  const labelsWithHealthyReal = new Set(
    merged.filter((r) => r.id.includes('_REAL') && (r.motion ?? 0) >= MOTION_HEALTHY_THRESHOLD).map((r) => r.label),
  )
  const dropped = merged.filter((r) => r.id.includes('_SYN') && labelsWithHealthyReal.has(r.label))
  const final = merged.filter((r) => !(r.id.includes('_SYN') && labelsWithHealthyReal.has(r.label)))

  for (const id of new Set(dropped.map((r) => r.id.replace(/-mirror$/, '')))) {
    const animPath = path.join(ANIM_DIR, `${id}.json`)
    if (fs.existsSync(animPath)) fs.rmSync(animPath)
  }

  // Backfill `motion` for any entry that doesn't have one yet, including
  // ones merged in by earlier runs whose raw keypoint/morpheme source is
  // long gone — every entry's own animation file is still on disk and is
  // exactly what dtwScore reads from at runtime, so this stays consistent
  // across chunks regardless of when each one was merged in. A word can
  // have several independent recordings (one per signer chunk); the actual
  // "which entry to use" choice lives at the call site (e.g. WordQuiz.tsx's
  // animationSignId selection), which prefers whichever sibling scores
  // highest here instead of an arbitrary first match.
  const animCache = new Map()
  let backfilled = 0
  for (const ref of final) {
    if (ref.motion != null) continue
    const baseId = ref.id.replace(/-mirror$/, '')
    if (!animCache.has(baseId)) {
      const animPath = path.join(ANIM_DIR, `${baseId}.json`)
      animCache.set(baseId, fs.existsSync(animPath) ? motionQualityFromAnim(loadJSON(animPath).frames) : 0)
    }
    ref.motion = animCache.get(baseId)
    backfilled++
  }

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true })
  fs.writeFileSync(OUT_PATH, JSON.stringify(final))

  const uniqueLabels = new Set(final.map((r) => r.label)).size
  console.log(`this run: processed=${processed} skipped=${skipped}`)
  console.log(`window-widening: ${widenedAny} sequences found some improvement, ${widenedCrossedThreshold} actually crossed the healthy threshold`)
  console.log(`motion backfilled for ${backfilled} entries missing it`)
  console.log(`SYN entries dropped in favor of REAL: ${dropped.length} (${new Set(dropped.map((r) => r.label)).size} labels)`)
  console.log(`total references=${final.length}, unique words=${uniqueLabels}`)
  console.log(`references written to ${OUT_PATH}`)
  console.log(`animations in ${ANIM_DIR}/`)
}

main()
