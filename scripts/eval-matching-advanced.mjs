// Second-stage experiments: multi-reference aggregation and cohort normalisation.
// Run: ONLY='[]' node scripts/eval-matching-advanced.mjs [N]
import { score, corpus, wordsWithData, auc, eer, rand, SIGNERS, MOTION_THRESHOLD, motionOf, meanVec, toScore } from './eval-matching.mjs'

const good = (seq) => motionOf(seq) >= MOTION_THRESHOLD
const refsOf = (w, exclude) => SIGNERS.filter((s) => s !== exclude && corpus[w][s]).map((s) => corpus[w][s])

const COHORT = 12
function cohortFor(w) {
  const out = []
  while (out.length < COHORT) {
    const w2 = wordsWithData[Math.floor(rand() * wordsWithData.length)]
    if (w2 === w) continue
    const sg = Object.keys(corpus[w2])
    out.push(corpus[w2][sg[Math.floor(rand() * sg.length)]])
  }
  return out
}

const OPT = { center: meanVec }
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length
const top2 = (xs) => mean([...xs].sort((a, b) => b - a).slice(0, 2))
// Select refs by their precomputed motion value (what the app can do without
// scoring everything), then mean the scores of the top-k selected.
const byMotion = (k) => ({ opts: {}, select: (refs) => [...refs].sort((a, b) => motionOf(b) - motionOf(a)).slice(0, k), agg: mean, cohort: false })
// Same top-2-score mean, but only over healthy references (falls back to all when none pass).
const HEALTHY = 0.001
const healthyFirst = (refs) => { const h = refs.filter((r) => motionOf(r) >= HEALTHY); return h.length ? h : refs }
const variants = {
  mean_top2_healthy: { opts: {}, select: healthyFirst, agg: top2, cohort: false },
  motion_top1_single: byMotion(1),
  single_ref: { opts: {}, agg: (xs) => xs[0], cohort: false },
  max_of_refs: { opts: {}, agg: (xs) => Math.max(...xs), cohort: false },
  mean_top2: { opts: {}, agg: top2, cohort: false },
}

const queries = []
for (const w of wordsWithData) for (const s of SIGNERS) if (corpus[w][s]) queries.push({ w, s, q: corpus[w][s] })
const impostorWords = new Map()
const cohorts = new Map()
for (const { w, s } of queries) {
  const list = []
  while (list.length < 3) {
    const w2 = wordsWithData[Math.floor(rand() * wordsWithData.length)]
    if (w2 !== w) list.push(w2)
  }
  impostorWords.set(w + s, list)
  cohorts.set(w + s, cohortFor(w))
}

function run(name, v, subsetGood) {
  const pos = []
  const neg = []
  for (const { w, s, q } of queries) {
    if (subsetGood && !good(q)) continue
    let refs = refsOf(w, s)
    if (subsetGood) refs = refs.filter(good)
    if (!refs.length) continue
    const base = v.cohort ? mean(cohorts.get(w + s).map((c) => score(q, c, v.opts, true))) : 0
    if (v.select) refs = v.select(refs)
    pos.push(v.agg(refs.map((r) => score(q, r, v.opts, true))) - base)
    for (const w2 of impostorWords.get(w + s)) {
      let rs = SIGNERS.filter((x) => corpus[w2][x]).map((x) => corpus[w2][x])
      if (subsetGood) rs = rs.filter(good)
      if (!rs.length) continue
      if (v.select) rs = v.select(rs)
      neg.push(v.agg(rs.slice(0, 4).map((r) => score(q, r, v.opts, true))) - base)
    }
  }
  const a = auc(pos, neg)
  const e = eer(pos, neg)
  const at = (th) => `${(100 * pos.filter((x) => toScore(x) >= th).length / pos.length).toFixed(0)}/${(100 * neg.filter((x) => toScore(x) >= th).length / neg.length).toFixed(0)}`
  console.log(`${name.padEnd(24)} ${subsetGood ? '[good]' : '[all ]'} AUC=${a.toFixed(4)} EER=${(e.eer * 100).toFixed(1)}%  TPR/FPR% @88=${at(88)} @90=${at(90)} @92=${at(92)} @94=${at(94)}`)
}

for (const sub of [false, true]) {
  for (const [name, v] of Object.entries(variants)) run(name, v, sub)
  console.log('')
}
