#!/usr/bin/env node
/**
 * Companion to refine-word-references.mjs. Fixes two data-completeness gaps
 * left by build-word-references.mjs, using the same hand-selection / vector /
 * motion logic as the refine script (functions below are copied verbatim).
 *
 * 1. Recovers REAL02 word slots whose morpheme label file is misnamed.
 *    In keypoint chunk 02, 55 sequences are stored as NIA_SL_WORD####_REAL02_F
 *    but their labels are NIA_SL_WORD####_REAL25_F_morpheme.json (annotator
 *    typo). The build only pairs `<seqId>_morpheme.json`, so they were
 *    skipped. Evidence they are REAL02: the keypoint folder is named REAL02,
 *    frames/duration is ~30 fps (same as every other REAL02 slot), and the
 *    label equals the other signers' label for the same word number (a
 *    trailing digit variant such as "서구지부1" is mapped to the siblings'
 *    label). Slots whose label file has no `data` entry (no sign window) stay
 *    skipped. Writes animations/<id>.json plus a normal and a `-mirror` entry
 *    in the same shape as the existing REAL02-05 entries.
 *
 * 2. Label hygiene: trims trailing whitespace/newlines from labels
 *    ("군책\n", "무례\n", ...) and folds annotator typo/numbered variants of a
 *    word number into the label the other signers use (LABEL_FIXES), in both
 *    the reference file and the animation files.
 *
 * Usage: node scripts/recover-missing-word-references.mjs [datasetRoot] [refs] [animDir]
 */
import fs from 'node:fs'
import path from 'node:path'

const DATASET_ROOT = process.argv[2] || '/Users/tjsgkdia/Desktop/수어 영상/1.Training'
const REFS = process.argv[3] || 'public/data/signReferences.word.json'
const ANIM = process.argv[4] || 'public/data/animations'
const CHUNKS = ['02', '03', '04', '05']

// Same word number, same sign: these labels are annotator typos / numbered variants of what the other signers wrote.
const LABEL_FIXES = { 걷다3: '걷다', 걷다6: '걷다', 폐업1: '폐업', 마이동품: '마이동풍' }

const POINT_CONF_MIN = 0.15
const MID = 9
const TRUNCATED_FPS = 25 // real data is ~30 fps; truncated tracks come out at ~10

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


function recoverSlot(chunk, seqId, siblingLabel) {
  const labelFile = path.join(DATASET_ROOT, 'morpheme', chunk, `${seqId.replace(/REAL\d\d/, 'REAL25')}_morpheme.json`)
  const dir = path.join(DATASET_ROOT, chunk, seqId)
  if (!fs.existsSync(labelFile) || !fs.existsSync(dir)) return { skip: 'no label/dir' }
  const meta = loadJSON(labelFile)
  const entry = meta.data?.[0]
  const duration = meta.metaData?.duration
  if (!entry || entry.start == null || entry.end == null || !duration) return { skip: 'label file has no sign window' }
  const files = fs.readdirSync(dir).sort()
  const fps = files.length / duration
  if (fps < TRUNCATED_FPS) return { skip: `truncated track fps=${fps.toFixed(1)}` }
  const sf = Math.max(0, Math.floor(entry.start * fps))
  const ef = Math.min(files.length - 1, Math.ceil(entry.end * fps))
  let frames = []
  for (let i = sf; i <= ef; i++) {
    const people = loadJSON(path.join(dir, files[i])).people
    if (!people) continue
    frames.push({
      pose: toAnimPoints(people.pose_keypoints_2d, 0, 9),
      left: toAnimPoints(people.hand_left_keypoints_2d, 0, 21),
      right: toAnimPoints(people.hand_right_keypoints_2d, 0, 21),
    })
  }
  if (frames.length < 5) return { skip: 'fewer than 5 frames' }
  const hand = pickHand(frames)
  frames = steer(frames, hand)
  const seq = handSequence(frames, hand)
  if (seq.length < 5) return { skip: 'fewer than 5 valid wrist frames' }

  const fileLabel = (entry.attributes?.[0]?.name ?? '').trim()
  if (!fileLabel) return { skip: 'no label' }
  let label = fileLabel
  if (siblingLabel && fileLabel !== siblingLabel) {
    if (fileLabel.replace(/\d+$/, '') === siblingLabel) label = siblingLabel
    else return { skip: `label "${fileLabel}" disagrees with siblings "${siblingLabel}"` }
  }
  return { label, fileLabel, fps, frames, vector: meanVector(seq), motion: shapeMotion(frames, hand) }
}

function main() {
  const refs = loadJSON(REFS)
  const have = new Set(refs.map((r) => r.id))

  // Majority label per word number among already-present REAL entries.
  const byWord = new Map()
  for (const r of refs) {
    const m = r.id.match(/WORD(\d+)_REAL\d\d_F$/)
    if (!m) continue
    const counts = byWord.get(m[1]) ?? new Map()
    const l = r.label.trim()
    counts.set(l, (counts.get(l) ?? 0) + 1)
    byWord.set(m[1], counts)
  }
  const majority = (n) => [...(byWord.get(n) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0]

  const stats = { recovered: 0, relabeledFromFile: 0, skipped: [], trimmed: 0, variantFixed: 0, animLabelsFixed: 0 }
  const added = []

  for (const chunk of CHUNKS) {
    const morphemeDir = path.join(DATASET_ROOT, 'morpheme', chunk)
    for (const f of fs.readdirSync(morphemeDir)) {
      const m = f.match(/^NIA_SL_WORD(\d+)_REAL25_F_morpheme\.json$/)
      if (!m) continue
      const seqId = `NIA_SL_WORD${m[1]}_REAL${chunk}_F`
      const id = `word-${seqId}`
      if (have.has(id)) continue
      const r = recoverSlot(chunk, seqId, majority(m[1]))
      if (r.skip) {
        stats.skipped.push(`${seqId}: ${r.skip}`)
        continue
      }
      if (r.label !== r.fileLabel) stats.relabeledFromFile++
      fs.writeFileSync(path.join(ANIM, `${id}.json`), JSON.stringify({ id, label: r.label, fps: r.fps, frames: r.frames }))
      added.push({ id, label: r.label, category: 'word', vector: r.vector, motion: r.motion })
      added.push({ id: `${id}-mirror`, label: r.label, category: 'word', vector: mirrorX(r.vector), motion: r.motion })
      stats.recovered++
    }
  }
  refs.push(...added)

  const fixLabel = (l) => {
    const t = l.trim()
    if (t !== l) stats.trimmed++
    if (LABEL_FIXES[t]) {
      stats.variantFixed++
      return LABEL_FIXES[t]
    }
    return t
  }
  const touched = new Set()
  for (const r of refs) {
    const next = fixLabel(r.label)
    if (next !== r.label) {
      r.label = next
      touched.add(r.id.replace(/-mirror$/, ''))
    }
  }
  for (const id of touched) {
    const p = path.join(ANIM, `${id}.json`)
    if (!fs.existsSync(p)) continue
    const a = loadJSON(p)
    const l = a.label.trim()
    a.label = LABEL_FIXES[l] ?? l
    fs.writeFileSync(p, JSON.stringify(a))
    stats.animLabelsFixed++
  }

  fs.writeFileSync(REFS, JSON.stringify(refs))
  console.log({ ...stats, skipped: stats.skipped.length })
  for (const s of stats.skipped) console.log('  skipped', s)
}

main()
