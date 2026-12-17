// Realistic-query benchmark: a learner's webcam always tracks the hand that is
// actually signing, so the query is built from each take's ACTIVE hand (largest
// wrist travel). References are built exactly the way the app builds them
// (animationData.ts extractDominantHandSequence) from two data sets, so the
// effect of a data fix shows up end to end.
//   node scripts/eval-realistic.mjs <oldAnimDir> <newAnimDir> [nWords]
import fs from 'node:fs'
import path from 'node:path'

process.env.ONLY = '[]'
const { dtwSim, trim, mirrorS, auc, eer, toScore, motionOf } = await import('./eval-matching.mjs')

const [OLD_DIR, NEW_DIR, N = '200'] = process.argv.slice(2)
if (!OLD_DIR || !NEW_DIR) throw new Error('usage: node scripts/eval-realistic.mjs <oldAnimDir> <newAnimDir> [nWords]')
const SIGNERS = ['REAL01', 'REAL02', 'REAL03', 'REAL04', 'REAL05']
const MID = 9
const ok = ([x, y]) => x >= 0 && y >= 0

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32)
}
const rand = rng(424242)

function seqFrom(data, useLeft) {
  const out = []
  for (const f of data.frames) {
    const hand = useLeft ? f.left : f.right
    const w = hand[0]
    if (!ok(w) || !ok(hand[MID])) continue
    const span = Math.hypot(hand[MID][0] - w[0], hand[MID][1] - w[1]) || 1
    const v = []
    for (const [x, y] of hand) v.push((x - w[0]) / span, (y - w[1]) / span)
    out.push(v)
  }
  return out
}
// What the shipped runtime does: hand with more valid wrists, ties -> left.
function runtimeSeq(data) {
  let l = 0
  let r = 0
  for (const f of data.frames) {
    if (ok(f.left[0])) l++
    if (ok(f.right[0])) r++
  }
  return seqFrom(data, l >= r)
}
function travel(data, key) {
  let t = 0
  let prev = null
  for (const f of data.frames) {
    const w = f[key][0]
    if (!ok(w)) continue
    if (prev) t += Math.hypot(w[0] - prev[0], w[1] - prev[1])
    prev = w
  }
  return t
}
// What the learner's webcam sees: the hand that really moves.
function activeSeq(data) {
  return seqFrom(data, travel(data, 'left') >= travel(data, 'right'))
}

const load = (dir, w, s) => {
  const f = path.join(dir, `word-NIA_SL_WORD${w}_${s}_F.json`)
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
}

const pool = Array.from({ length: 3000 }, (_, i) => String(i + 1).padStart(4, '0'))
const words = []
while (words.length < Number(N)) words.push(pool.splice(Math.floor(rand() * pool.length), 1)[0])

const D = {}
for (const w of words) {
  D[w] = {}
  for (const s of SIGNERS) {
    const o = load(OLD_DIR, w, s)
    const n = load(NEW_DIR, w, s)
    if (!o || !n) continue
    const q = activeSeq(o)
    const ro = runtimeSeq(o)
    const rn = runtimeSeq(n)
    if (q.length >= 5 && ro.length >= 5 && rn.length >= 5) D[w][s] = { q, ro, rn }
  }
}
const usable = words.filter((w) => Object.keys(D[w]).length >= 3)

const trials = []
for (const w of usable) {
  for (const s of Object.keys(D[w])) {
    const others = Object.keys(D[w]).filter((x) => x !== s)
    trials.push({ pos: true, w, s, refs: others })
    for (let k = 0; k < 3; k++) {
      let w2
      do w2 = usable[Math.floor(rand() * usable.length)]
      while (w2 === w)
      trials.push({ pos: false, w, s, w2, refs: Object.keys(D[w2]).slice(0, 4) })
    }
  }
}

const sc = (q, r) => Math.max(dtwSim(q, r), dtwSim(q, mirrorS(r)))
// SQUASH=H/W (e.g. 0.5625 for a 16:9 webcam, 0.75 for 4:3) simulates MediaPipe's
// per-axis normalisation of the live hand; 1 = square pixels like the references.
const SQUASH = Number(process.env.SQUASH ?? 1)
const squash = (seq) => (SQUASH === 1 ? seq : seq.map((v) => v.map((x, i) => (i % 2 === 0 ? x * SQUASH : x))))
function run(label, key, agg, byMotion = false) {
  const pos = []
  const neg = []
  for (const t of trials) {
    const q = trim(squash(D[t.w][t.s].q))
    const wr = t.pos ? t.w : t.w2
    let ids = t.refs
    if (byMotion) ids = [...ids].sort((a, b) => motionOf(D[wr][b][key]) - motionOf(D[wr][a][key]))
    const scores = ids.map((x) => sc(q, D[wr][x][key]))
    ;(t.pos ? pos : neg).push(agg(byMotion ? scores : scores.sort((a, b) => b - a)))
  }
  const a = auc(pos, neg)
  const e = eer(pos, neg)
  const at = (th) => `${((100 * pos.filter((x) => toScore(x) >= th).length) / pos.length).toFixed(0)}/${((100 * neg.filter((x) => toScore(x) >= th).length) / neg.length).toFixed(0)}`
  console.log(`${label.padEnd(34)} AUC=${a.toFixed(3)} EER=${(e.eer * 100).toFixed(1)}%  TPR/FPR% @70=${at(70)} @75=${at(75)} @78=${at(78)} @80=${at(80)} @82=${at(82)} @85=${at(85)} @90=${at(90)}`)
}
console.log(`words=${usable.length} trials=${trials.length}`)
const top1 = (s) => s[0]
const top2 = (s) => (s.slice(0, 2).reduce((a, b) => a + b, 0) / Math.min(2, s.length))
const mean = (s) => s.reduce((a, b) => a + b, 0) / s.length
const top3 = (s) => mean(s.slice(0, 3))
run('OLD data, single ref by motion', 'ro', top1, true)
run('NEW data, single ref by motion', 'rn', top1, true)
run('NEW data, max of refs', 'rn', top1)
run('NEW data, top-2 mean', 'rn', top2)
run('NEW data, top-3 mean', 'rn', top3)
run('NEW data, mean of all refs', 'rn', mean)
run('NEW data, top-2 by motion, mean', 'rn', (s) => mean(s.slice(0, 2)), true)
