#!/usr/bin/env node
/**
 * Shrinks public/data/signReferences.word.json for shipping (28 MB -> ~2 MB).
 *
 * The app loads this file on every page (the header computes the learner's
 * level from it), but never reads two things in it for words:
 *   - `vector`: word verification runs DTW over the animation files, not this
 *     averaged pose. Kept as an empty array so the SignReference shape holds.
 *   - the `-mirror` entries: dtwScore() already compares the mirrored
 *     sequence, and every consumer filters mirrors out.
 * Everything else (id, label, category, topic, subtopic, motion) is untouched.
 *
 * Run it LAST in the data pipeline:
 *   node scripts/build-word-references.mjs
 *   npm run data:refine
 *   node scripts/recover-missing-word-references.mjs
 *   npm run data:slim
 * It is idempotent. refine/recover accept a slimmed file as input (they
 * recompute vectors from the raw dataset), but re-run slim afterwards.
 *
 * Usage: node scripts/slim-word-references.mjs [file]   (default: in place)
 */
import fs from 'node:fs'

const FILE = process.argv[2] || 'public/data/signReferences.word.json'
const before = fs.statSync(FILE).size
const refs = JSON.parse(fs.readFileSync(FILE, 'utf8'))

const slim = refs
  .filter((r) => !(r.category === 'word' && r.id.endsWith('-mirror')))
  .map((r) => (r.category === 'word' ? { ...r, vector: [] } : r))

fs.writeFileSync(FILE, JSON.stringify(slim))
const after = fs.statSync(FILE).size
console.log(`${FILE}: ${refs.length} -> ${slim.length} entries, ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`)
