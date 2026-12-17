import { useEffect, useMemo, useState } from 'react'
import styled, { css } from 'styled-components'
import { GameShell } from './GameShell'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { SignAnimationPlayer } from '../../components/learn/SignAnimationPlayer'
import { StaticHandGuide } from '../../components/learn/StaticHandGuide'
import { useSignReferences } from '../../hooks/useSignReferences'
import { useStudyTimer } from '../../hooks/useStudyTimer'
import { loadProgress, masteredWordLabels, recordQuizResult } from '../../lib/progressStore'
import { LoadFailed } from '../../components/ui/LoadFailed'
import { QUIZ_ROUNDS, pickQuizWords } from '../../lib/quizWords'
import { playSfx, haptic } from '../../lib/sfx'
import { speak, stopSpeaking, correctLine, wrongLine, resultLine } from '../../lib/tts'
import { Confetti } from '../../components/ui/Confetti'
import { bump, enterPop, enterUp, popIn, shake } from '../../styles/motion'

const AUTO_ADVANCE_MS = 1100

function shuffled<T>(arr: T[]): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const RoundBadge = styled.span`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.label};
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.gold};
  color: ${({ theme }) => theme.colors.text};
  padding: ${({ theme }) => theme.space.xs} ${({ theme }) => theme.space.sm};
`

const SourceNote = styled.p`
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
  text-align: center;
  margin: 0 0 ${({ theme }) => theme.space.md};
`

const ResultCard = styled.div`
  text-align: center;
  padding: ${({ theme }) => theme.space.lg} ${({ theme }) => theme.space.sm};
`

const ResultScore = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.display};
  color: ${({ theme }) => theme.colors.accentInk};
  margin-bottom: ${({ theme }) => theme.space.sm};
  animation: ${popIn} 0.6s cubic-bezier(0.2, 0.8, 0.3, 1.3) 0.1s backwards;
`

const ResultDots = styled.div`
  display: flex;
  justify-content: center;
  gap: ${({ theme }) => theme.space.sm};
  margin: ${({ theme }) => theme.space.md} 0;
`

const ResultDot = styled.span<{ $solved: boolean; $i: number }>`
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: ${({ theme, $solved }) => ($solved ? theme.colors.success : theme.colors.border)};
  ${({ $i }) => enterPop($i, 0.09)}
`

const ResultActions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm};
`

const QuizQuestion = styled.p`
  text-align: center;
  font-size: ${({ theme }) => theme.fontSize.body};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.text};
  margin: 0 0 ${({ theme }) => theme.space.md};
`

const ChoiceGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${({ theme }) => theme.space.sm};
  margin-bottom: ${({ theme }) => theme.space.md};

  @media (max-width: 480px) {
    grid-template-columns: 1fr;
  }
`

const ChoiceButton = styled.button<{ $state: 'idle' | 'correct' | 'wrong'; $i: number }>`
  padding: ${({ theme }) => theme.space.md} ${({ theme }) => theme.space.sm};
  font-family: ${({ theme }) => theme.fonts.body};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.body};
  border: none;
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme, $state }) =>
    $state === 'correct' ? theme.colors.success : $state === 'wrong' ? theme.colors.error : theme.colors.surface};
  color: ${({ theme, $state }) => ($state === 'wrong' ? '#fff' : theme.colors.text)};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease, background 0.2s ease;
  ${({ $state, $i }) =>
    $state === 'wrong'
      ? css`
          animation: ${shake} 0.42s ease-in-out;
        `
      : $state === 'correct'
        ? css`
            animation: ${bump} 0.45s ease-out;
            box-shadow: 0 0 0 4px rgba(52, 199, 89, 0.28);
          `
        : enterPop($i, 0.07)}

  &:active:not(:disabled) {
    transform: scale(0.96);
  }

  &:disabled {
    cursor: not-allowed;
  }
`

const Feedback = styled.p<{ $good?: boolean }>`
  font-size: ${({ theme }) => theme.fontSize.body};
  font-weight: 800;
  text-align: center;
  margin: 0;
  color: ${({ theme, $good }) => ($good ? theme.colors.accentInk : theme.colors.error)};
  ${enterUp(0)}
`

// Reserves the feedback line's height so picking an answer doesn't resize the
// card — with no button below to anchor it, the jump would read as a glitch.
const FeedbackSlot = styled.div`
  min-height: 1.6em;
  display: flex;
  align-items: center;
  justify-content: center;
`

const QuestionCard = styled(Card)`
  ${enterUp(1)}
`

export default function WordQuiz() {
  useStudyTimer()
  const { references, isLoading, failed, retry } = useSignReferences()
  const wordRefs = useMemo(() => references.filter((r) => r.category === 'word'), [references])
  const allLabels = useMemo(() => Array.from(new Set(wordRefs.map((r) => r.label))), [wordRefs])

  const [sessionWords, setSessionWords] = useState<string[]>([])
  // How many of this session's questions came from the learner's own material
  // (단어장 + words they already learned); the rest are topped-up random words.
  const [ownCount, setOwnCount] = useState(0)
  const [roundIndex, setRoundIndex] = useState(0)
  // First-try results for sessionWords — this is the score. A wrong first pick
  // doesn't block the quiz: it moves on, and the misses are replayed afterwards
  // as a review pass (reviewWords), which never changes the score.
  const [roundSolved, setRoundSolved] = useState<boolean[]>([])
  const [reviewWords, setReviewWords] = useState<string[] | null>(null)
  const [finished, setFinished] = useState(false)
  const [burst, setBurst] = useState(0)

  useEffect(() => () => stopSpeaking(), [])

  const startSession = () => {
    const progress = loadProgress()
    // 단어장 + 레슨/학습에서 익힌 단어를 합쳐서 출제 (중복 제거). 둘 다 비어 있을 때만 전체 단어.
    const own = Array.from(new Set([...progress.wordList.map((w) => w.label), ...masteredWordLabels(progress)])).filter(
      (label) => allLabels.includes(label),
    )
    const { words, ownCount: fromOwn } = pickQuizWords(own, allLabels)
    setSessionWords(words)
    setOwnCount(fromOwn)
    setRoundIndex(0)
    setRoundSolved(words.map(() => false))
    setReviewWords(null)
    setFinished(false)
  }

  const startReview = () => {
    setReviewWords(sessionWords.filter((_, i) => !roundSolved[i]))
    setRoundIndex(0)
    setFinished(false)
  }

  useEffect(() => {
    if (allLabels.length > 0 && sessionWords.length === 0) startSession()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allLabels.length])

  const inReview = reviewWords !== null
  const queue = reviewWords ?? sessionWords
  const currentWord = queue[roundIndex]
  const targets = useMemo(
    () => (currentWord ? wordRefs.filter((r) => r.label === currentWord) : []),
    [wordRefs, currentWord],
  )
  const hasReference = targets.length > 0
  // A word can have several independent recordings (one per AIHub signer
  // chunk), and some are near-motionless due to source annotation issues
  // (see scripts/build-word-references.mjs's motionQualityFromAnim) —
  // picking the plain first match risked locking a word to a broken
  // reference even when a healthy sibling exists. Highest `motion` wins;
  // reduce keeps the first entry on a tie/all-missing, so this degrades
  // exactly to the old "first match" behavior when no motion data exists.
  const nonMirrorTargets = targets.filter((t) => !t.id.endsWith('-mirror'))
  const animationSignId = hasReference
    ? nonMirrorTargets.reduce(
        (best, t) => ((t.motion ?? 0) > (best.motion ?? 0) ? t : best),
        nonMirrorTargets[0] ?? targets[0],
      )?.id
    : undefined

  // 오답 선택지 — 단어 카테고리 전체 라벨 풀에서 정답을 뺀 나머지 중 무작위 3개
  // (Lesson.tsx 확인 단계의 labelPoolByCategory/handleChoiceClick과 같은 패턴).
  const [choices, setChoices] = useState<string[]>([])
  // Every wrong pick this round stays marked (and disabled) so a retry never
  // re-offers a choice the learner already knows is wrong.
  const [wrongChoices, setWrongChoices] = useState<string[]>([])
  const [choiceFeedback, setChoiceFeedback] = useState<'correct' | 'incorrect' | null>(null)

  useEffect(() => {
    if (!currentWord) return
    const pool = allLabels.filter((l) => l !== currentWord)
    const distractors = shuffled(pool).slice(0, 3)
    setChoices(shuffled([...distractors, currentWord]))
    setWrongChoices([])
    setChoiceFeedback(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundIndex, currentWord, reviewWords])

  // First pass: one guess per question, a miss moves on. Review pass: keep
  // guessing until it's right, so the learner leaves each missed word knowing it.
  const missedAndMovingOn = choiceFeedback === 'incorrect' && !inReview
  const canAdvance = choiceFeedback === 'correct' || missedAndMovingOn

  const handleChoiceClick = (choice: string) => {
    if (!currentWord || choiceFeedback === 'correct' || missedAndMovingOn) return
    if (wrongChoices.includes(choice)) return
    const matched = choice === currentWord
    if (!matched) setWrongChoices((prev) => [...prev, choice])
    setChoiceFeedback(matched ? 'correct' : 'incorrect')
    recordQuizResult(matched)
    if (matched) {
      if (!inReview) setRoundSolved((prev) => prev.map((solved, i) => (i === roundIndex ? true : solved)))
      playSfx('correct')
      haptic(18)
      setBurst((b) => b + 1)
      speak(`${correctLine(roundIndex)} ${currentWord}`)
    } else {
      playSfx('wrong')
      haptic([30, 40, 30])
      speak(wrongLine(roundIndex + wrongChoices.length))
    }
  }

  const goNext = () => {
    stopSpeaking()
    playSfx('whoosh')
    if (roundIndex + 1 >= queue.length) {
      setFinished(true)
    } else {
      setRoundIndex((i) => i + 1)
    }
  }

  // Advance on its own once the pick's feedback has had a moment to land, so
  // there's no "next" tap after every answer.
  useEffect(() => {
    if (!canAdvance) return
    const timer = window.setTimeout(goNext, AUTO_ADVANCE_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAdvance, roundIndex, reviewWords])

  // 결과 화면 — 점수에 맞는 효과음·음성·색종이.
  useEffect(() => {
    if (!finished || sessionWords.length === 0) return
    if (inReview) {
      // Score is unchanged by the review, so celebrate finishing it instead of re-announcing it.
      playSfx('success')
      setBurst((b) => b + 1)
      return
    }
    const solved = roundSolved.filter(Boolean).length
    const good = solved / sessionWords.length >= 0.6
    playSfx(good ? 'success' : 'pop')
    if (good) setBurst((b) => b + 1)
    speak(resultLine(solved, sessionWords.length))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  const solvedCount = roundSolved.filter(Boolean).length
  const missedCount = sessionWords.length - solvedCount

  if (isLoading) {
    return (
      <GameShell
        title="맞춤형 단어 퀴즈"
        board={<p style={{ textAlign: 'center', color: '#6B7290', fontSize: 13 }}>단어 데이터를 불러오는 중...</p>}
        camera={<></>}
      />
    )
  }

  if (failed) {
    return <GameShell title="맞춤형 단어 퀴즈" board={<LoadFailed onRetry={retry} />} camera={<></>} />
  }

  if (allLabels.length === 0) {
    return (
      <GameShell
        title="맞춤형 단어 퀴즈"
        board={<p style={{ textAlign: 'center', color: '#6B7290', fontSize: 13 }}>사용할 수 있는 단어가 없습니다.</p>}
        camera={<></>}
      />
    )
  }

  if (finished) {
    return (
      <>
      <GameShell
        title="맞춤형 단어 퀴즈"
        camera={<></>}
        board={
          <ResultCard>
            <ResultScore>
              {solvedCount} / {sessionWords.length}
            </ResultScore>
            <p style={{ color: '#6B7290', fontSize: 13 }}>
              {ownCount >= QUIZ_ROUNDS
                ? '내 단어장과 배운 단어에서 낸 문제였어요.'
                : ownCount > 0
                  ? `내 단어장·배운 단어 ${ownCount}개와 새 단어 ${sessionWords.length - ownCount}개로 냈어요.`
                  : '단어장과 배운 단어가 아직 없어 전체 단어 중에서 냈어요.'}
            </p>
            <ResultDots>
              {roundSolved.map((solved, i) => (
                <ResultDot key={i} $solved={solved} $i={i} />
              ))}
            </ResultDots>
            {inReview && (
              <p style={{ color: '#6B7290', fontSize: 13 }}>틀렸던 {missedCount}문제를 다시 풀어 모두 맞혔어요! 🎉</p>
            )}
            <ResultActions>
              {!inReview && missedCount > 0 && (
                <Button onClick={startReview}>틀린 문제 다시 풀기 ({missedCount})</Button>
              )}
              <Button $variant={!inReview && missedCount > 0 ? 'secondary' : 'primary'} onClick={startSession}>
                새 퀴즈 도전하기
              </Button>
            </ResultActions>
          </ResultCard>
        }
      />
      {burst > 0 && <Confetti burstKey={burst} count={48} />}
      </>
    )
  }

  return (
    <>
    <GameShell
      title="맞춤형 단어 퀴즈"
      boardWidth="even"
      actions={
        <RoundBadge>
          {inReview && '복습 '}
          {roundIndex + 1} / {queue.length}
        </RoundBadge>
      }
      board={
        <div>
          <SourceNote>
            {inReview
              ? '🔁 틀렸던 문제를 다시 풀어봐요'
              : ownCount >= QUIZ_ROUNDS
                ? '📖 단어장 · 배운 단어에서 출제'
                : ownCount > 0
                  ? '📖 단어장 · 배운 단어 + 🎲 새 단어'
                  : '🎲 전체 단어 중 무작위 출제'}
          </SourceNote>
          {animationSignId ? (
            <SignAnimationPlayer signId={animationSignId} label="?" />
          ) : hasReference && targets[0] ? (
            <StaticHandGuide vector={targets[0].vector} label="?" />
          ) : (
            <Card>
              <p style={{ color: '#6B7290', fontSize: 13 }}>이 단어의 레퍼런스가 없습니다.</p>
            </Card>
          )}
        </div>
      }
      camera={
        <QuestionCard key={`${inReview ? 'r' : 'q'}${roundIndex}`}>
          <QuizQuestion>이 수어는 무슨 뜻일까요?</QuizQuestion>
          <ChoiceGrid>
            {choices.map((choice, i) => {
              const isWrongPick = wrongChoices.includes(choice)
              // The right answer is only revealed once the learner actually
              // picks it — a wrong pick must not hand it over.
              const state: 'idle' | 'correct' | 'wrong' =
                choiceFeedback === 'correct' && choice === currentWord ? 'correct' : isWrongPick ? 'wrong' : 'idle'
              return (
                <ChoiceButton
                  key={choice}
                  type="button"
                  $state={state}
                  $i={i}
                  data-sfx="off"
                  disabled={choiceFeedback === 'correct' || missedAndMovingOn || isWrongPick}
                  onClick={() => handleChoiceClick(choice)}
                >
                  {choice}
                </ChoiceButton>
              )
            })}
          </ChoiceGrid>
          <FeedbackSlot>
            {choiceFeedback === 'incorrect' && (
              <Feedback key={wrongChoices.length} role="status">
                {inReview ? '아쉬워요! 다시 골라보세요.' : '아쉬워요! 마지막에 다시 풀어볼 수 있어요.'}
              </Feedback>
            )}
            {choiceFeedback === 'correct' && (
              <Feedback $good role="status">
                🎉 정답이에요! &ldquo;{currentWord}&rdquo;
              </Feedback>
            )}
          </FeedbackSlot>
        </QuestionCard>
      }
    />
    {burst > 0 && <Confetti burstKey={burst} count={choiceFeedback === 'correct' ? 26 : 36} />}
    </>
  )
}
