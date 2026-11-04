export const QUIZ_ROUNDS = 5

function shuffled<T>(arr: T[], random: () => number): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Picks the words for one 단어 퀴즈 session: the learner's own words first
 * (단어장 + already-learned), then random words from the whole set to top the
 * session up to `rounds`. Without the top-up, a learner who has only a couple
 * of own words would get a one- or two-question quiz.
 *
 * `ownCount` is how many of the picked words came from the learner's own list.
 */
export function pickQuizWords(
  own: string[],
  all: string[],
  rounds = QUIZ_ROUNDS,
  random: () => number = Math.random,
): { words: string[]; ownCount: number } {
  const fromOwn = shuffled(Array.from(new Set(own)), random).slice(0, rounds)
  const taken = new Set(fromOwn)
  const topUp = shuffled(
    all.filter((word) => !taken.has(word)),
    random,
  ).slice(0, Math.max(0, rounds - fromOwn.length))
  // Mixed so the learner's own words aren't always the first questions.
  return { words: shuffled([...fromOwn, ...topUp], random), ownCount: fromOwn.length }
}
