// Offline experiment: does adding the SECOND hand improve word verification?
//   node scripts/eval-twohand.mjs [animDir=public/data/animations] [nWords=300]
//
// Same trial structure as scripts/eval-realistic.mjs: query = a take's ACTIVE
// hand (what a webcam sees the learner sign with), genuine = other signers'
// takes of the same word (score = max over refs), impostor = 3 random other
// words (first 4 signers' takes). The second hand is read straight from the
// animation JSON (we decide validity ourselves, ignoring the refined wrist
// invalidation) and is only trusted when it is raised AND moves.
import fs from 'node:fs'
import path from 'node:path'

const ANIM_DIR = path.resolve(process.argv[2] ?? 'public/data/animations')
const N_WORDS = Number(process.argv[3] ?? 300)
const SIGNERS = ['REAL01', 'REAL02', 'REAL03', 'REAL04', 'REAL05']
const MID = 9
const MOTION_THRESHOLD = 0.0015
const MIN_VALID_FRAC = 0.6
const MIN_RAISED = 0.4 // mean wrist height above mid-hip, in shoulder widths (idle hanging hand ~0.1-0.25)
const MIN_PATH = 2.0 // wrist path length in hand spans (idle hand < ~1.1)
const MISSING = 50 // score used for a second hand that is absent on one side (sim 0)
const ok = ([x, y]) => x >= 0 && y >= 0

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32)
}
const rand = rng(Number(process.env.SEED ?? 424242))

// ---------- features ----------
function handInfo(d, key) {
  const vecs = []
  const idx = []
  const spans = []
  let path = 0
  let prev = null
  let up = 0
  const sh = Math.abs(d.frames[0].pose[2][0] - d.frames[0].pose[5][0]) || 1
  d.frames.forEach((f, t) => {
    const h = f[key]
    const w = h[0]
    if (!ok(w) || !ok(h[MID])) return
    const span = Math.hypot(h[MID][0] - w[0], h[MID][1] - w[1]) || 1
    const v = []
    for (const [x, y] of h) v.push((x - w[0]) / span, (y - w[1]) / span)
    vecs.push(v)
    idx.push(t)
    spans.push(span)
    if (prev) path += Math.hypot(w[0] - prev[0], w[1] - prev[1])
    prev = w
    up += (f.pose[8][1] - w[1]) / sh
  })
  const med = [...spans].sort((a, b) => a - b)[spans.length >> 1] || 1
  return { vecs, idx, path: path / med, up: vecs.length ? up / vecs.length : 0, validFrac: vecs.length / d.frames.length }
}
const unit = (v) => {
  let n = 0
  for (let i = 0; i < 42; i++) n += v[i] * v[i]
  n = Math.sqrt(n)
  const o = new Float64Array(42)
  if (n > 0) for (let i = 0; i < 42; i++) o[i] = v[i] / n
  return o
}
const mirU = (u) => {
  const o = new Float64Array(42)
  for (let i = 0; i < 42; i++) o[i] = i % 2 === 0 ? -u[i] : u[i]
  return o
}
function dtwSim(A, B) {
  const n = A.length
  const m = B.length
  let prevD = new Float64Array(m + 1).fill(Infinity)
  let prevS = new Int32Array(m + 1)
  prevD[0] = 0
  for (let i = 1; i <= n; i++) {
    const curD = new Float64Array(m + 1).fill(Infinity)
    const curS = new Int32Array(m + 1)
    const a = A[i - 1]
    for (let j = 1; j <= m; j++) {
      const b = B[j - 1]
      let dot = 0
      for (let k = 0; k < 42; k++) dot += a[k] * b[k]
      let bv = prevD[j]
      let bs = prevS[j]
      if (curD[j - 1] < bv) {
        bv = curD[j - 1]
        bs = curS[j - 1]
      }
      if (prevD[j - 1] < bv) {
        bv = prevD[j - 1]
        bs = prevS[j - 1]
      }
      curD[j] = 1 - dot + bv
      curS[j] = bs + 1
    }
    prevD = curD
    prevS = curS
  }
  return 1 - prevD[m] / prevS[m]
}
const toScoreF = (sim) => ((Math.min(1, Math.max(-1, sim)) + 1) / 2) * 100
// app trimToMotion on unit vectors -> returns [start,end) into the sequence
function trimRange(U) {
  const n = U.length
  if (n < 5) return [0, n]
  let first = -1
  let last = -1
  for (let i = 1; i < n; i++) {
    let dot = 0
    for (let k = 0; k < 42; k++) dot += U[i - 1][k] * U[i][k]
    if (1 - dot > MOTION_THRESHOLD) {
      if (first === -1) first = i - 1
      last = i - 1
    }
  }
  if (first === -1) return [0, n]
  const s = Math.max(0, first - 2)
  const e = Math.min(n, last + 3)
  return e - s >= 5 ? [s, e] : [0, n]
}

function loadTake(w, s) {
  const f = path.join(ANIM_DIR, `word-NIA_SL_WORD${w}_${s}_F.json`)
  if (!fs.existsSync(f)) return null
  const d = JSON.parse(fs.readFileSync(f, 'utf8'))
  const L = handInfo(d, 'left')
  const R = handInfo(d, 'right')
  const [act, sec] = L.path >= R.path ? [L, R] : [R, L]
  if (act.vecs.length < 5) return null
  const secPresent = sec.validFrac >= MIN_VALID_FRAC && sec.up >= MIN_RAISED
  const secMoving = secPresent && sec.path >= MIN_PATH
  const actU = act.vecs.map(unit)
  const secU = sec.vecs.map(unit)
  // query view: trimmed active window; second hand restricted to the same frame window
  const [s0, e0] = trimRange(actU)
  const t0 = act.idx[s0]
  const t1 = act.idx[e0 - 1]
  const qAct = actU.slice(s0, e0)
  const qSecIdx = sec.idx.map((t, i) => (t >= t0 && t <= t1 ? i : -1)).filter((i) => i >= 0)
  const qSec = qSecIdx.map((i) => secU[i])
  return {
    act: actU,
    sec: secU,
    qAct,
    qSec,
    actM: actU.map(mirU),
    secM: secU.map(mirU),
    secPresent,
    secMoving,
    secPath: sec.path,
  }
}

const pool = Array.from({ length: 3000 }, (_, i) => String(i + 1).padStart(4, '0'))
const words = []
while (words.length < N_WORDS) words.push(pool.splice(Math.floor(rand() * pool.length), 1)[0])
const D = {}
for (const w of words) {
  D[w] = {}
  for (const s of SIGNERS) {
    const t = loadTake(w, s)
    if (t) D[w][s] = t
  }
}
const usable = words.filter((w) => Object.keys(D[w]).length >= 3)

// ---------- word-level stats ----------
const wordFlag = (w, key) => {
  const t = Object.values(D[w])
  return t.filter((x) => x[key]).length * 2 > t.length
}
const nPresent = usable.filter((w) => wordFlag(w, 'secPresent')).length
const nMoving = usable.filter((w) => wordFlag(w, 'secMoving')).length
const takes = usable.flatMap((w) => Object.values(D[w]))
console.log(`words=${usable.length} takes=${takes.length} (dir ${ANIM_DIR})`)
console.log(
  `second hand raised: ${((100 * nPresent) / usable.length).toFixed(1)}% of words (majority of takes); raised AND moving: ${((100 * nMoving) / usable.length).toFixed(1)}% of words; per take: raised ${((100 * takes.filter((t) => t.secPresent).length) / takes.length).toFixed(1)}%, moving ${((100 * takes.filter((t) => t.secMoving).length) / takes.length).toFixed(1)}%`,
)
let agree = 0
for (const w of usable) {
  const f = Object.values(D[w]).map((t) => t.secMoving)
  if (f.every((x) => x === f[0])) agree++
}
console.log(`signers agree on moving-vs-idle second hand within a word: ${((100 * agree) / usable.length).toFixed(1)}% of words`)

// ---------- trials ----------
const trials = []
for (const w of usable) {
  for (const s of Object.keys(D[w])) {
    const others = Object.keys(D[w]).filter((x) => x !== s)
    trials.push({ pos: true, w, s, wr: w, refs: others })
    for (let k = 0; k < 3; k++) {
      let w2
      do w2 = usable[Math.floor(rand() * usable.length)]
      while (w2 === w)
      trials.push({ pos: false, w, s, wr: w2, refs: Object.keys(D[w2]).slice(0, 4) })
    }
  }
}

// ---------- pair features (cached) ----------
const cache = new Map()
function pair(w, s, wr, rs) {
  const key = `${w}|${s}|${wr}|${rs}`
  if (cache.has(key)) return cache.get(key)
  const q = D[w][s]
  const r = D[wr][rs]
  const out = []
  for (const mir of [false, true]) {
    const s1 = toScoreF(dtwSim(q.qAct, mir ? r.actM : r.act))
    const qHas = q.qSec.length >= 5
    const rHas = r.sec.length >= 5
    const s2 = qHas && rHas ? toScoreF(dtwSim(q.qSec, mir ? r.secM : r.sec)) : null
    out.push({ s1, s2 })
  }
  const res = { m: out, rPresent: r.secPresent, rMoving: r.secMoving, qPresent: q.secPresent, qMoving: q.secMoving, qDropped: dropped.has(`${w}|${s}`) }
  cache.set(key, res)
  return res
}

// ---------- fusion rules ----------
// Cases per (query, ref) pair, using the "raised AND moving" notion of an active second hand:
//   both    : ref and query both sign with a second hand -> DTW on the second hand (s2)
//   refOnly : ref uses a second hand, the query shows none (forgot / not tracked)
//   qOnly   : query moves a second hand, the single-hand ref does not
//   none    : neither -> unchanged single-hand score
// Every rule returns a 0-100 score (same scale as the app's).
const MISS_Q = Number(process.env.MISS_Q ?? MISSING) // s2 used when the query lacks the hand (NaN-> no penalty)
const MISS_R = Number(process.env.MISS_R ?? MISSING) // s2 used when the ref lacks the hand
const DROP = Number(process.env.DROP ?? 0) // prob. that a query take's second hand is NOT tracked (simulated MediaPipe miss)
const mean2 = (a, b) => (a + b) / 2
const w73 = (a, b) => 0.7 * a + 0.3 * b
const pen = (a, b) => a - 0.5 * Math.max(0, a - b)
const mk = (comb) => ({
  both: (s1, s2) => comb(s1, s2),
  refOnly: (s1) => (Number.isNaN(MISS_Q) ? s1 : comb(s1, MISS_Q)),
  qOnly: (s1) => (Number.isNaN(MISS_R) ? s1 : comb(s1, MISS_R)),
})
const rules = {
  'full mean(s1,s2)': mk(mean2),
  'full 0.7*s1+0.3*s2': mk(w73),
  'full penalty k=.5': mk(pen),
  'shape-only (both moving)': { both: mean2, refOnly: (s1) => s1, qOnly: (s1) => s1 },
  'presence-only (mismatch)': { both: (s1) => s1, refOnly: (s1) => mean2(s1, MISS_Q), qOnly: (s1) => mean2(s1, MISS_R) },
}
const dropped = new Set()
if (DROP > 0) for (const w of usable) for (const s of Object.keys(D[w])) if (rand() < DROP) dropped.add(`${w}|${s}`)
function pairScore(p, rule) {
  if (!rule) return Math.max(p.m[0].s1, p.m[1].s1)
  const qM = p.qMoving && !p.qDropped
  let best = -Infinity
  for (const { s1, s2 } of p.m) {
    let v
    if (p.rMoving && qM) v = s2 == null ? rule.refOnly(s1) : rule.both(s1, s2)
    else if (p.rMoving) v = rule.refOnly(s1)
    else if (qM) v = rule.qOnly(s1)
    else v = s1
    if (v > best) best = v
  }
  return best
}

// ---------- metrics ----------
function auc(pos, neg) {
  const all = [...pos.map((s) => [s, 1]), ...neg.map((s) => [s, 0])].sort((a, b) => a[0] - b[0])
  let rank = 1
  let sumPos = 0
  for (let i = 0; i < all.length; ) {
    let j = i
    while (j < all.length && all[j][0] === all[i][0]) j++
    const avg = (rank + rank + (j - i) - 1) / 2
    for (let k = i; k < j; k++) if (all[k][1] === 1) sumPos += avg
    rank += j - i
    i = j
  }
  return (sumPos - (pos.length * (pos.length + 1)) / 2) / (pos.length * neg.length)
}
function eer(pos, neg) {
  const ths = [...new Set([...pos, ...neg])].sort((a, b) => a - b)
  let best = { gap: Infinity, far: 0, frr: 0, th: 0 }
  for (const th of ths) {
    const frr = pos.filter((s) => s < th).length / pos.length
    const far = neg.filter((s) => s >= th).length / neg.length
    const gap = Math.abs(far - frr)
    if (gap < best.gap) best = { gap, far, frr, th }
  }
  return { eer: (best.far + best.frr) / 2, th: best.th }
}
const THS = [88, 89, 90, 91, 92, 93, 94, 95]
function report(label, pos, neg) {
  if (pos.length < 10 || neg.length < 10) return
  const a = auc(pos, neg)
  const e = eer(pos, neg)
  const at = (th) => `${((100 * pos.filter((x) => Math.round(x) >= th).length) / pos.length).toFixed(0)}/${((100 * neg.filter((x) => Math.round(x) >= th).length) / neg.length).toFixed(0)}`
  console.log(`${label.padEnd(34)} AUC=${a.toFixed(3)} EER=${(e.eer * 100).toFixed(1)}%@${e.th.toFixed(1)}  TPR/FPR% ${THS.map((t) => `@${t}=${at(t)}`).join(' ')}`)
}

const variants = [{ name: 'A  single active hand (current)', rule: null }]
for (const [rn, r] of Object.entries(rules)) variants.push({ name: `B  ${rn}`, rule: r })

const subsets = {
  'ALL trials': () => true,
  'target word: second hand raised+moving (majority)': (t) => wordFlag(t.wr, 'secMoving'),
  'target word: single-hand sign': (t) => !wordFlag(t.wr, 'secMoving'),
}
console.log(`knobs: MISS_Q=${MISS_Q} MISS_R=${MISS_R} DROP=${DROP}`)
for (const [sn, keep] of Object.entries(subsets)) {
  console.log(`\n=== ${sn} ===`)
  for (const v of variants) {
    const pos = []
    const neg = []
    for (const t of trials) {
      if (!keep(t)) continue
      const scores = t.refs.map((rs) => pairScore(pair(t.w, t.s, t.wr, rs), v.rule))
      ;(t.pos ? pos : neg).push(Math.max(...scores))
    }
    report(v.name, pos, neg)
  }
}
