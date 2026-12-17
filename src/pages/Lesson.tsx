import { useEffect, useMemo, useRef, useState } from 'react'
import styled, { css, keyframes } from 'styled-components'
import { useNavigate, useParams } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { HandCameraPanel } from '../components/learn/HandCameraPanel'
import { SignAnimationPlayer } from '../components/learn/SignAnimationPlayer'
import { StaticHandGuide } from '../components/learn/StaticHandGuide'
import { PracticeStage } from '../components/learn/PracticeStage'
import { MatchCelebration } from '../components/learn/MatchCelebration'
import { useAuth } from '../hooks/useAuth'
import { useWebcam } from '../hooks/useWebcam'
import { useHandTracking } from '../hooks/useHandTracking'
import { useSignReferences } from '../hooks/useSignReferences'
import { useSignMatch } from '../hooks/useSignMatch'
import { useWordScoringReferences } from '../hooks/useWordScoringReferences'
import { useMotionRecorder } from '../hooks/useMotionRecorder'
import { useStudyTimer } from '../hooks/useStudyTimer'
import { useStageHeight } from '../hooks/useStageHeight'
import { playSfx, haptic } from '../lib/sfx'
import { Confetti } from '../components/ui/Confetti'
import { bump, enterPop, shake } from '../styles/motion'
import { pickScoringReferenceIds, scoreAgainstReferences, WORD_MATCH_THRESHOLD } from '../lib/dtw'
import { buildLevelPath, type LessonItem } from '../lib/levelPath'
import { markMastered } from '../lib/progressStore'
import { useProgress } from '../hooks/useProgress'

const Title = styled.h1`
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
  margin: 0 0 ${({ theme }) => theme.space.xs};
  color: ${({ theme }) => theme.colors.primaryDark};
`

const PhaseBadge = styled.span<{ $phase: 'teach' | 'check' }>`
  display: inline-block;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.caption};
  padding: ${({ theme }) => theme.space.xs} ${({ theme }) => theme.space.sm};
  margin-bottom: ${({ theme }) => theme.space.sm};
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme, $phase }) => ($phase === 'teach' ? theme.colors.primarySoft : theme.colors.gold)};
  color: ${({ theme, $phase }) => ($phase === 'teach' ? theme.colors.primaryDark : theme.colors.text)};
`

const ProgressTrack = styled.div`
  width: 100%;
  height: 10px;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.bg};
  overflow: hidden;
  margin-bottom: ${({ theme }) => theme.space.lg};
`

const ProgressFill = styled.div<{ $pct: number }>`
  width: ${({ $pct }) => $pct}%;
  height: 100%;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.gold};
  transition: width 0.35s ease;
`

// See the identical comment in Learn.tsx — plays once when the teach/check
// phase JSX branch first mounts, not per-word (no forced remount, so the
// live camera elements never get torn down between words).
const popIn = keyframes`
  0% { opacity: 0; transform: translateY(14px) scale(0.98); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
`

const WordPrompt = styled.h2`
  text-align: center;
  font-size: ${({ theme }) => theme.fontSize.heading};
  margin: 0 0 ${({ theme }) => theme.space.sm};
  color: ${({ theme }) => theme.colors.primaryDark};
  animation: ${popIn} 0.45s cubic-bezier(0.2, 0.8, 0.3, 1.1) both;
  flex-shrink: 0;
`

// Flexible child of PracticeScreenWrap — see the identical Learn.tsx setup.
const StagePop = styled.div`
  animation: ${popIn} 0.45s cubic-bezier(0.2, 0.8, 0.3, 1.1) 0.1s both;
  flex: 1 1 auto;
  min-height: 220px;
  overflow: hidden;

  @media (max-width: 720px) {
    flex: none;
    overflow: visible;
  }
`

const PracticeScreenWrap = styled.div<{ $height: string }>`
  display: flex;
  flex-direction: column;
  height: ${({ $height }) => $height};

  @media (max-width: 720px) {
    height: auto;
  }
`

const ActionArea = styled.div`
  padding-top: ${({ theme }) => theme.space.sm};
  flex-shrink: 0;
  animation: ${popIn} 0.45s cubic-bezier(0.2, 0.8, 0.3, 1.1) 0.16s both;
`

const PanelLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.body};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.textMuted};
  margin-bottom: ${({ theme }) => theme.space.sm};
`

const HintText = styled.p`
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
  margin: 0 0 ${({ theme }) => theme.space.md};
`

const CompleteWrap = styled.div`
  text-align: center;
  padding: ${({ theme }) => theme.space.xl} ${({ theme }) => theme.space.sm};
`

const CompleteEmoji = styled.div`
  animation: ${popIn} 0.6s cubic-bezier(0.2, 0.8, 0.3, 1.3) 0.1s backwards;
  font-size: 48px;
  margin-bottom: ${({ theme }) => theme.space.sm};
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

// Check-phase layout: guide clip on the left (height-bound, same idea as
// PracticeStage — see useStageHeight), the 4-choice quiz on the right,
// vertically centered since it doesn't need to fill the column.
const CheckStageWrap = styled.div<{ $maxHeight: string }>`
  display: flex;
  gap: ${({ theme }) => theme.space.lg};
  align-items: stretch;
  height: ${({ $maxHeight }) => $maxHeight};
  min-height: 260px;

  @media (max-width: 720px) {
    flex-direction: column;
    height: auto;
    min-height: 0;
  }
`

const CheckGuideCol = styled.div`
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;

  // flex:1 1 0 + min-height:0 is right for the desktop row case (shrinks to
  // fit CheckStageWrap's bounded $maxHeight), but under the mobile column
  // layout the wrap's height is auto (content-driven) with no extra space
  // to distribute, so flex-grow has nothing to grow into — with min-height
  // reset to 0, this collapsed all the way to 0px instead of falling back
  // to its aspect-ratio-driven content size (verified: computed height was
  // literally 0px despite a 310px-wide, aspect-ratio:4/3 child inside it).
  // flex:none here matches the identical pattern PracticeStage.tsx's
  // GuideColumn already uses for the same mobile-column situation.
  @media (max-width: 720px) {
    flex: none;
    max-height: 40vh;
  }
`

const CheckQuizCol = styled.div`
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
`

const ChoiceButton = styled.button<{ $state: 'idle' | 'correct' | 'wrong' | 'reveal'; $i: number }>`
  padding: ${({ theme }) => theme.space.md} ${({ theme }) => theme.space.sm};
  font-family: ${({ theme }) => theme.fonts.body};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.body};
  border: none;
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme, $state }) =>
    $state === 'correct' || $state === 'reveal'
      ? theme.colors.success
      : $state === 'wrong'
        ? theme.colors.error
        : theme.colors.surface};
  color: ${({ theme, $state }) => ($state === 'idle' ? theme.colors.text : '#fff')};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease, background 0.2s ease;
  ${({ $state, $i }) =>
    $state === 'wrong'
      ? css`
          animation: ${shake} 0.42s ease-in-out;
        `
      : $state === 'correct' || $state === 'reveal'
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

function itemMatchKey(item: LessonItem): string {
  return `${item.category}:${item.label}`
}

function shuffled<T>(arr: T[]): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export default function Lesson() {
  useStudyTimer()
  const { ref: teachStageRef, height: teachStageHeight } = useStageHeight()
  const { ref: checkStageRef, height: checkStageHeight } = useStageHeight()
  const navigate = useNavigate()
  const { nodeIndex } = useParams<{ nodeIndex: string }>()
  const targetIndex = Number(nodeIndex)

  const { user, isLoading: isAuthLoading } = useAuth()
  useEffect(() => {
    if (!isAuthLoading && !user) navigate('/login', { replace: true })
  }, [isAuthLoading, user, navigate])

  const { references, isLoading: isReferencesLoading } = useSignReferences()
  const [progress] = useProgress()
  const levelPath = useMemo(
    () => (progress ? buildLevelPath(references, progress) : null),
    [references, progress],
  )
  const node = levelPath?.nodes.find((n) => n.index === targetIndex) ?? null
  const locked = !!(levelPath && node && node.index - 1 > levelPath.currentIndex)

  useEffect(() => {
    if (levelPath && (!node || locked)) navigate('/path', { replace: true })
  }, [levelPath, node, locked, navigate])

  const [phase, setPhase] = useState<'teach' | 'check' | 'complete'>('teach')
  const [teachStep, setTeachStep] = useState(0)
  const [checkQueue, setCheckQueue] = useState<LessonItem[]>([])
  const [checkStep, setCheckStep] = useState(0)
  const teachMarkedRef = useRef<Set<string>>(new Set())
  const checkMarkedRef = useRef<Set<string>>(new Set())

  // Reset the whole session if the URL points at a different node.
  useEffect(() => {
    setPhase('teach')
    setTeachStep(0)
    setCheckQueue([])
    setCheckStep(0)
    teachMarkedRef.current = new Set()
    checkMarkedRef.current = new Set()
  }, [targetIndex])

  const teachItems = node?.items ?? []
  const currentItem: LessonItem | undefined =
    phase === 'teach' ? teachItems[teachStep] : phase === 'check' ? checkQueue[checkStep] : undefined

  // 확인 단계 선택지 풀 — 카테고리별 라벨 전체(단어는 단어끼리, 숫자는 숫자끼리 헷갈리게).
  const labelPoolByCategory = useMemo(() => {
    const pools: Record<LessonItem['category'], string[]> = { number: [], consonant: [], vowel: [], word: [] }
    const seen: Record<LessonItem['category'], Set<string>> = {
      number: new Set(),
      consonant: new Set(),
      vowel: new Set(),
      word: new Set(),
    }
    for (const r of references) {
      const cat = r.category as LessonItem['category']
      if (!pools[cat] || seen[cat].has(r.label)) continue
      seen[cat].add(r.label)
      pools[cat].push(r.label)
    }
    return pools
  }, [references])

  const [choices, setChoices] = useState<string[]>([])
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  const [choiceFeedback, setChoiceFeedback] = useState<'correct' | 'incorrect' | null>(null)

  useEffect(() => {
    if (phase !== 'check' || !currentItem) return
    const pool = labelPoolByCategory[currentItem.category].filter((l) => l !== currentItem.label)
    const distractors = shuffled(pool).slice(0, 3)
    setChoices(shuffled([...distractors, currentItem.label]))
    setSelectedChoice(null)
    setChoiceFeedback(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, checkStep, currentItem])

  const { videoRef, isActive, error, start } = useWebcam()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { landmarks, isModelLoading, modelError } = useHandTracking(videoRef, canvasRef, isActive)

  const targets = useMemo(
    () => (currentItem ? references.filter((r) => r.category === currentItem.category && r.label === currentItem.label) : []),
    [references, currentItem],
  )
  const isWordItem = currentItem?.category === 'word'
  const hasReference = targets.length > 0
  // Prefer whichever sibling entry actually has real motion — see the
  // identical comment in Learn.tsx / build-word-references.mjs's `motion`.
  const nonMirrorWordTargets = targets.filter((t) => !t.id.endsWith('-mirror'))
  const animationSignId =
    isWordItem && hasReference
      ? nonMirrorWordTargets.reduce(
          (best, t) => ((t.motion ?? 0) > (best.motion ?? 0) ? t : best),
          nonMirrorWordTargets[0] ?? targets[0],
        )?.id
      : undefined
  const scoringReferences = useWordScoringReferences(isWordItem ? pickScoringReferenceIds(targets) : [])

  const { score: staticScore, isMatch: staticIsMatch, hasHand } = useSignMatch(landmarks, isWordItem ? [] : targets)
  const motion = useMotionRecorder(landmarks, videoRef)
  const [wordAttempt, setWordAttempt] = useState<{ score: number; isMatch: boolean } | null>(null)
  // See Learn.tsx's identical `attemptError` for why this exists: without
  // it, stopping a recording that can't be scored (too short, or this
  // item's reference motion data itself is too short) silently did nothing.
  const [wordAttemptError, setWordAttemptError] = useState<string | null>(null)

  useEffect(() => {
    setWordAttempt(null)
    setWordAttemptError(null)
    motion.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentItem?.category, currentItem?.label, phase])

  // Teach phase: correctness is opportunistic (never blocks "다음") — mark
  // mastered once per item the moment it's seen, so a fast learner can skip
  // straight to done without needing the check round to re-prove it.
  useEffect(() => {
    if (phase !== 'teach' || !currentItem || currentItem.isReview || isWordItem) return
    if (!staticIsMatch) return
    const key = itemMatchKey(currentItem)
    if (teachMarkedRef.current.has(key)) return
    teachMarkedRef.current.add(key)
    markMastered(currentItem.category, currentItem.label)
  }, [phase, currentItem, isWordItem, staticIsMatch])

  const toggleWordRecording = () => {
    if (motion.isRecording) {
      motion.stop()
      if (motion.sequence.length < 5) {
        setWordAttemptError('녹화 시간이 너무 짧아요. 동작을 하면서 좀 더 길게 녹화해보세요.')
      } else if (scoringReferences === null) {
        setWordAttemptError('채점용 동작 데이터를 불러오는 중이에요. 잠시 후 다시 시도해보세요.')
      } else if (scoringReferences.length === 0) {
        setWordAttemptError('이 단어는 채점용 동작 데이터가 부족해요.')
      } else {
        // Trims the button-press dead frames and keeps the best score across
        // all signers' references — see scoreAgainstReferences in dtw.ts.
        const s = scoreAgainstReferences(motion.sequence, scoringReferences)
        const matched = s >= WORD_MATCH_THRESHOLD
        setWordAttempt({ score: s, isMatch: matched })
        setWordAttemptError(null)
        if (matched && currentItem) {
          const key = itemMatchKey(currentItem)
          const ref = phase === 'teach' ? teachMarkedRef : checkMarkedRef
          if (!ref.current.has(key)) {
            ref.current.add(key)
            markMastered(currentItem.category, currentItem.label)
          }
        }
      }
    } else {
      setWordAttempt(null)
      setWordAttemptError(null)
      motion.start()
    }
  }

  const startCheckPhase = () => {
    // Quiz EVERY new item this lesson taught — including the ones the learner
    // already matched on camera while learning them. (Filtering those out
    // used to leave a single question, or none, after a six-item lesson.)
    // Shuffled so the quiz isn't just the teaching order replayed.
    const queue = shuffled(teachItems.filter((it) => !it.isReview))
    if (queue.length === 0) {
      setPhase('complete')
    } else {
      setCheckQueue(queue)
      setCheckStep(0)
      setPhase('check')
      playSfx('whoosh')
    }
  }

  // Guards advanceTeach/advanceCheck against a fast double-click: both read
  // teachStep/checkStep from the render closure to decide "at the last
  // item?", so two clicks processed before the first's setState commits
  // would both see the same stale step and both advance — silently
  // skipping an item. Blocked until the resulting state actually commits.
  const isAdvancingRef = useRef(false)
  useEffect(() => {
    isAdvancingRef.current = false
  }, [teachStep, checkStep, phase])

  const advanceTeach = () => {
    if (isAdvancingRef.current) return
    isAdvancingRef.current = true
    if (teachStep + 1 >= teachItems.length) {
      if (node?.done) setPhase('complete')
      else startCheckPhase()
    } else {
      setTeachStep((s) => s + 1)
    }
  }

  const advanceCheck = () => {
    if (!currentItem) return
    if (isAdvancingRef.current) return
    isAdvancingRef.current = true
    const key = itemMatchKey(currentItem)
    if (!checkMarkedRef.current.has(key)) {
      checkMarkedRef.current.add(key)
      markMastered(currentItem.category, currentItem.label)
    }
    if (checkStep + 1 >= checkQueue.length) {
      setPhase('complete')
    } else {
      setCheckStep((s) => s + 1)
    }
  }

  const handleChoiceClick = (choice: string) => {
    if (!currentItem || choiceFeedback === 'correct') return
    setSelectedChoice(choice)
    if (choice === currentItem.label) {
      setChoiceFeedback('correct')
      playSfx('correct')
      haptic(18)
      window.setTimeout(advanceCheck, 650)
    } else {
      setChoiceFeedback('incorrect')
      playSfx('wrong')
      haptic([30, 40, 30])
    }
  }

  // 레슨 완료 — 팡파레.
  useEffect(() => {
    if (phase === 'complete') playSfx('success')
  }, [phase])

  if (isAuthLoading || !user || isReferencesLoading || !levelPath || !node || locked) {
    return (
      <Card>
        <p style={{ color: '#6B7290', fontSize: 13 }}>레슨을 불러오는 중...</p>
      </Card>
    )
  }

  if (phase === 'complete') {
    return (
      <Card>
        <Confetti burstKey={`lesson-${node.index}`} count={48} />
        <CompleteWrap>
          <CompleteEmoji>🎉</CompleteEmoji>
          <Title>레슨 {node.index} 완료!</Title>
          <p style={{ color: '#6B7290', fontSize: 13, marginBottom: 20 }}>
            새 항목 {node.newCount}개를 학습했어요.
          </p>
          <Button style={{ width: '100%' }} onClick={() => navigate('/path')}>
            학습 경로로 돌아가기
          </Button>
        </CompleteWrap>
      </Card>
    )
  }

  const status: 'idle' | 'correct' | 'incorrect' = !hasReference
    ? 'idle'
    : isWordItem
      ? wordAttempt
        ? wordAttempt.isMatch
          ? 'correct'
          : 'incorrect'
        : 'idle'
      : !hasHand
        ? 'idle'
        : staticIsMatch
          ? 'correct'
          : 'incorrect'

  const showMatchCelebration = isWordItem && !!wordAttempt?.isMatch

  const statusText = showMatchCelebration
    ? undefined
    : isModelLoading
      ? '모델 로딩 중...'
      : modelError
        ? modelError
        : !hasReference
          ? '레퍼런스 없음'
          : isWordItem
            ? motion.isRecording
              ? `녹화 중... (${motion.sequence.length}프레임)`
              : wordAttempt
                ? `일치도 ${wordAttempt.score}%`
                : wordAttemptError
                  ? wordAttemptError
                  : '녹화 버튼을 눌러 시작'
            : !hasHand
              ? '손을 카메라에 보여주세요'
              : `일치도 ${staticScore}%`

  const stepIndex = phase === 'teach' ? teachStep : checkStep
  const stepTotal = phase === 'teach' ? teachItems.length : checkQueue.length
  const pct = stepTotal > 0 ? ((stepIndex + 1) / stepTotal) * 100 : 0

  return (
    <>
      <PhaseBadge $phase={phase}>{phase === 'teach' ? '배우기' : '확인'}</PhaseBadge>
      <Title>
        레슨 {node.index} · {stepIndex + 1} / {stepTotal}
      </Title>
      <ProgressTrack>
        <ProgressFill $pct={pct} />
      </ProgressTrack>

      {currentItem && phase === 'teach' && (
        <PracticeScreenWrap ref={teachStageRef} $height={teachStageHeight}>
          <WordPrompt>
            "{currentItem.label}"
            {currentItem.isReview && <span style={{ fontSize: 13, color: '#6B7290' }}> (복습)</span>}
          </WordPrompt>

          <StagePop>
          <PracticeStage
            cameraLabel="내 카메라"
            guideLabel="가이드"
            camera={
              <HandCameraPanel
                videoRef={videoRef}
                canvasRef={canvasRef}
                isActive={isActive}
                error={error}
                onStart={start}
                statusText={statusText}
                borderStatus={status}
                overlay={showMatchCelebration && wordAttempt ? <MatchCelebration score={wordAttempt.score} /> : undefined}
                fillHeight
              />
            }
            guide={
              animationSignId ? (
                <SignAnimationPlayer signId={animationSignId} label={currentItem.label} />
              ) : hasReference && targets[0] ? (
                <StaticHandGuide vector={targets[0].vector} label={currentItem.label} />
              ) : (
                <Card>
                  <p style={{ color: '#6B7290', fontSize: 13 }}>이 항목의 레퍼런스가 없습니다.</p>
                </Card>
              )
            }
          />
          </StagePop>

          <ActionArea>
            <HintText>가이드를 보고 따라 해보세요. 맞든 틀리든 "다음"을 누르면 넘어갑니다.</HintText>

            {isWordItem && (
              <Button
                $variant={motion.isRecording ? 'accent' : 'secondary'}
                style={{ width: '100%', marginBottom: 10 }}
                onClick={toggleWordRecording}
                disabled={!isActive || !hasReference}
              >
                {motion.isRecording ? `녹화 중지 & 채점 (${motion.sequence.length})` : '동작 녹화 시작'}
              </Button>
            )}

            <Button style={{ width: '100%' }} onClick={advanceTeach}>
              다음 →
            </Button>
          </ActionArea>
        </PracticeScreenWrap>
      )}

      {currentItem && phase === 'check' && (
        <Card>
          <PanelLabel style={{ textAlign: 'center' }}>이 동작을 보고 뜻을 맞혀보세요</PanelLabel>
          <CheckStageWrap ref={checkStageRef} $maxHeight={checkStageHeight}>
            <CheckGuideCol>
              {animationSignId ? (
                <SignAnimationPlayer signId={animationSignId} label="?" />
              ) : hasReference && targets[0] ? (
                <StaticHandGuide vector={targets[0].vector} label="?" />
              ) : (
                <p style={{ color: '#6B7290', fontSize: 13 }}>이 항목의 레퍼런스가 없습니다.</p>
              )}
            </CheckGuideCol>
            <CheckQuizCol>
              <QuizQuestion>이 수어는 무슨 뜻일까요?</QuizQuestion>
              <ChoiceGrid>
                {choices.map((choice, i) => {
                  const isCorrectAnswer = choice === currentItem.label
                  const isSelected = choice === selectedChoice
                  // Only reveal the correct answer once the learner actually
                  // gets it right — showing it green the instant they pick
                  // wrong (the old `choiceFeedback && isCorrectAnswer`, true
                  // for BOTH 'correct' and 'incorrect') defeated "다시
                  // 골라보세요" by handing them the answer on the first miss.
                  const state: 'idle' | 'correct' | 'wrong' | 'reveal' =
                    choiceFeedback === 'correct' && isCorrectAnswer
                      ? 'correct'
                      : choiceFeedback === 'incorrect' && isSelected
                        ? 'wrong'
                        : 'idle'
                  return (
                    <ChoiceButton
                      key={choice}
                      type="button"
                      $state={state}
                      $i={i}
                      data-sfx="off"
                      disabled={choiceFeedback === 'correct'}
                      onClick={() => handleChoiceClick(choice)}
                    >
                      {choice}
                    </ChoiceButton>
                  )
                })}
              </ChoiceGrid>
              {choiceFeedback === 'incorrect' && (
                <HintText style={{ margin: 0, textAlign: 'center' }}>아쉬워요! 다시 골라보세요.</HintText>
              )}
              {choiceFeedback === 'correct' && (
                <HintText style={{ margin: 0, textAlign: 'center' }}>정답이에요! 다음으로 넘어갑니다...</HintText>
              )}
            </CheckQuizCol>
          </CheckStageWrap>
        </Card>
      )}
    </>
  )
}
