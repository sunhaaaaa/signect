// Offline cross-signer verification benchmark for the word-matching pipeline.
// Query = one signer's take, reference = a DIFFERENT signer's take of the target
// word (genuine) or of another word (impostor). Measures how well a scoring
// variant separates the two (AUC / EER). Run: node scripts/eval-matching.mjs [N]
import fs from 'node:fs'
import path from 'node:path'

const ANIM_DIR = path.resolve('public/data/animations')
const N_WORDS = Number(process.argv[2] ?? 250)
const SIGNERS = ['REAL01', 'REAL02', 'REAL03', 'REAL04', 'REAL05']
const MIDDLE_MCP = 9
const MOTION_THRESHOLD = 0.0015

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}
const rand = rng(20261013)

const valid = ([x, y]) => x >= 0 && y >= 0

function extract(data) {
  let l = 0
  let r = 0
  for (const f of data.frames) {
    if (valid(f.left[0])) l++
    if (valid(f.right[0])) r++
  }
  const useLeft = l >= r
  const seq = []
  const wrists = []
  const spans = []
  for (const f of data.frames) {
    const hand = useLeft ? f.left : f.right
    const w = hand[0]
    if (!valid(w) || !valid(hand[MIDDLE_MCP])) continue
    const span = Math.hypot(hand[MIDDLE_MCP][0] - w[0], hand[MIDDLE_MCP][1] - w[1]) || 1
    const v = []
    for (const [x, y] of hand) v.push((x - w[0]) / span, (y - w[1]) / span)
    seq.push(v)
    wrists.push(w)
    spans.push(span)
  }
  if (seq.length) {
    const med = [...spans].sort((a, b) => a - b)[Math.floor(spans.length / 2)]
    const [x0, y0] = wrists[0]
    seq.forEach((v, i) => v.push((wrists[i][0] - x0) / med, (wrists[i][1] - y0) / med))
  }
  return seq
}

const mirrorV = (v) => v.map((x, i) => (i === 42 ? -x : i < 42 && i % 2 === 0 ? -x : x))
const mirrorS = (s) => s.map(mirrorV)

function cos(a, b) {
  let d = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < 42; i++) {
    d += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na === 0 || nb === 0 ? 0 : d / Math.sqrt(na * nb)
}

function motionOf(seq) {
  if (seq.length < 2) return 0
  let s = 0
  for (let i = 1; i < seq.length; i++) s += 1 - cos(seq[i - 1], seq[i])
  return s / (seq.length - 1)
}

function trim(seq) {
  if (seq.length < 5) return seq
  let first = -1
  let last = -1
  for (let i = 1; i < seq.length; i++) {
    if (1 - cos(seq[i - 1], seq[i]) > MOTION_THRESHOLD) {
      if (first === -1) first = i - 1
      last = i - 1
    }
  }
  if (first === -1) return seq
  const out = seq.slice(Math.max(0, first - 2), Math.min(seq.length, last + 3))
  return out.length >= 5 ? out : seq
}

// --- load sampled words -------------------------------------------------
const words = []
for (let n = 1; n <= 3000; n++) words.push(String(n).padStart(4, '0'))
const pick = []
const pool = [...words]
while (pick.length < N_WORDS && pool.length) pick.push(pool.splice(Math.floor(rand() * pool.length), 1)[0])

const corpus = {} // wordNo -> {signer: seq}
let sumVec = new Array(42).fill(0)
let sumN = 0
for (const w of pick) {
  corpus[w] = {}
  for (const s of SIGNERS) {
    const file = path.join(ANIM_DIR, `word-NIA_SL_WORD${w}_${s}_F.json`)
    if (!fs.existsSync(file)) continue
    const seq = extract(JSON.parse(fs.readFileSync(file, 'utf8')))
    if (seq.length < 5) continue
    corpus[w][s] = seq
    for (const v of seq) {
      for (let i = 0; i < 42; i++) sumVec[i] += v[i]
      sumN++
    }
  }
}
const meanVec = sumVec.map((x) => x / sumN)

// --- scoring variants ---------------------------------------------------
// The app scores frames as centered cosine (src/lib/handVector.ts centerVector): plain wrist-relative
// cosine rates unrelated hands 0.5-0.9. LEGACY_COS=1 reproduces the old plain-cosine benchmark.
const LEGACY_COS = process.env.LEGACY_COS === '1'
const ownCenter = (v) => {
  let mx = 0
  let my = 0
  for (let i = 0; i < 42; i += 2) {
    mx += v[i]
    my += v[i + 1]
  }
  mx /= 21
  my /= 21
  return v.map((x, i) => (i >= 42 ? x : i % 2 === 0 ? x - mx : x - my))
}
function dtwSim(a, b, { center = null, band = null, delta = 0, lambda = 0, tscale = 3 } = {}) {
  const prep = (s) => {
    let out = center ? s.map((v) => v.map((x, i) => (i < 42 ? x - center[i] : x))) : s
    if (!LEGACY_COS) out = out.map(ownCenter)
    if (delta > 0) {
      out = out.map((v, t) => {
        const prev = out[Math.max(0, t - 1)]
        const next = out[Math.min(out.length - 1, t + 1)]
        return v.concat(v.slice(0, 42).map((_, i) => (delta * (next[i] - prev[i])) / 2))
      })
    }
    return out
  }
  const A = prep(a)
  const B = prep(b)
  const n = A.length
  const m = B.length
  const w = band == null ? Math.max(n, m) : Math.max(Math.ceil(band * Math.max(n, m)), Math.abs(n - m))
  const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity))
  const st = Array.from({ length: n + 1 }, () => new Int32Array(m + 1))
  dp[0][0] = 0
  for (let i = 1; i <= n; i++) {
    const jLo = Math.max(1, i - w)
    const jHi = Math.min(m, i + w)
    for (let j = jLo; j <= jHi; j++) {
      let c = 1 - cos(A[i - 1], B[j - 1])
      if (lambda > 0) {
        const dx = A[i - 1][42] - B[j - 1][42]
        const dy = A[i - 1][43] - B[j - 1][43]
        c += lambda * Math.min(1, Math.hypot(dx, dy) / tscale)
      }
      let bi = i - 1
      let bj = j
      let bv = dp[i - 1][j]
      if (dp[i][j - 1] < bv) {
        bi = i
        bj = j - 1
        bv = dp[i][j - 1]
      }
      if (dp[i - 1][j - 1] < bv) {
        bi = i - 1
        bj = j - 1
        bv = dp[i - 1][j - 1]
      }
      dp[i][j] = c + bv
      st[i][j] = st[bi][bj] + 1
    }
  }
  if (!Number.isFinite(dp[n][m])) return -1
  return 1 - dp[n][m] / st[n][m]
}

function score(query, ref, opts, trimBoth) {
  const q = trim(query)
  const r = trimBoth ? trim(ref) : ref
  return Math.max(dtwSim(q, r, opts), dtwSim(q, mirrorS(r), opts))
}

// Same anchors as WORD_SCORE_CURVE in src/lib/handVector.ts; LEGACY_COS=1 keeps the old (cos+1)/2 mapping.
const CURVE = [[0.3, 0], [0.55, 30], [0.82, 80], [0.94, 92], [1, 100]]
const toScore = (sim) => {
  if (LEGACY_COS) return Math.round(((Math.min(1, Math.max(-1, sim)) + 1) / 2) * 100)
  if (!(sim > CURVE[0][0])) return 0
  for (let i = 1; i < CURVE.length; i++) {
    if (sim <= CURVE[i][0]) {
      const [x0, y0] = CURVE[i - 1]
      const [x1, y1] = CURVE[i]
      return Math.round(y0 + ((sim - x0) / (x1 - x0)) * (y1 - y0))
    }
  }
  return 100
}
const APP_THRESHOLD = LEGACY_COS ? 88 : 80

// --- build trial list (fixed across variants) ---------------------------
const trials = []
const wordsWithData = Object.keys(corpus).filter((w) => Object.keys(corpus[w]).length >= 2)
for (const w of wordsWithData) {
  for (const s of Object.keys(corpus[w])) {
    const others = Object.keys(corpus[w]).filter((x) => x !== s)
    const refSigner = others[Math.floor(rand() * others.length)]
    trials.push({ label: 1, w, q: corpus[w][s], r: corpus[w][refSigner], qMotion: motionOf(corpus[w][s]), rMotion: motionOf(corpus[w][refSigner]) })
    for (let k = 0; k < 4; k++) {
      let w2
      do w2 = wordsWithData[Math.floor(rand() * wordsWithData.length)]
      while (w2 === w)
      const sig = Object.keys(corpus[w2])
      const rs = sig[Math.floor(rand() * sig.length)]
      trials.push({ label: 0, w, q: corpus[w][s], r: corpus[w2][rs], qMotion: motionOf(corpus[w][s]), rMotion: motionOf(corpus[w2][rs]) })
    }
  }
}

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
  let best = { gap: Infinity, th: 0, far: 0, frr: 0 }
  for (const th of ths) {
    const frr = pos.filter((s) => s < th).length / pos.length
    const far = neg.filter((s) => s >= th).length / neg.length
    const gap = Math.abs(far - frr)
    if (gap < best.gap) best = { gap, th, far, frr }
  }
  return { eer: (best.far + best.frr) / 2, th: best.th }
}

function evaluate(name, opts, trimBoth, subset) {
  const t0 = Date.now()
  const pos = []
  const neg = []
  for (const t of trials) {
    if (subset && !subset(t)) continue
    const sim = score(t.q, t.r, opts, trimBoth)
    ;(t.label ? pos : neg).push(sim)
  }
  const a = auc(pos, neg)
  const e = eer(pos, neg)
  const atApp = {
    tpr: pos.filter((s) => toScore(s) >= APP_THRESHOLD).length / pos.length,
    fpr: neg.filter((s) => toScore(s) >= APP_THRESHOLD).length / neg.length,
  }
  console.log(
    `${name.padEnd(34)} AUC=${a.toFixed(4)} EER=${(e.eer * 100).toFixed(1)}% @sim>=${e.th.toFixed(3)} (score ${toScore(e.th)})  | at app thr ${APP_THRESHOLD}: TPR=${(atApp.tpr * 100).toFixed(1)}% FPR=${(atApp.fpr * 100).toFixed(1)}%  (${pos.length}+/${neg.length}-, ${((Date.now() - t0) / 1000).toFixed(0)}s)`,
  )
  return { auc: a, eer: e.eer, th: e.th }
}

export { evaluate, meanVec, trials, toScore, score, corpus, wordsWithData, auc, eer, rand, SIGNERS, MOTION_THRESHOLD, motionOf, dtwSim, trim, mirrorS }

const configs = process.env.ONLY ? JSON.parse(process.env.ONLY) : null
if (!configs) {
  console.log(`words=${wordsWithData.length} trials=${trials.length}`)
  evaluate('baseline (app as shipped)', {}, false)
  evaluate('trim both sides', {}, true)
  evaluate('centered by corpus mean', { center: meanVec }, true)
  evaluate('centered + band 0.3', { center: meanVec, band: 0.3 }, true)
  evaluate('centered + velocity w=1', { center: meanVec, delta: 1 }, true)
  for (const lambda of [0.05, 0.1, 0.2, 0.4]) evaluate(`+ wrist trajectory lambda=${lambda}`, { lambda, tscale: 3 }, true)
  const good = (t) => t.qMotion >= MOTION_THRESHOLD && t.rMotion >= MOTION_THRESHOLD
  console.log('--- subset: both sequences have real motion ---')
  evaluate('baseline', {}, false, good)
  evaluate('centered by corpus mean', { center: meanVec }, true, good)
}
