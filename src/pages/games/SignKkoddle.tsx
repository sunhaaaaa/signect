import { useEffect, useMemo, useRef, useState } from 'react'
import styled, { css, keyframes } from 'styled-components'
import { GameShell } from './GameShell'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { HandCameraPanel } from '../../components/learn/HandCameraPanel'
import { useWebcam } from '../../hooks/useWebcam'
import { useHandTracking } from '../../hooks/useHandTracking'
import { useSignReferences } from '../../hooks/useSignReferences'
import { useSignRecognition } from '../../hooks/useSignRecognition'
import { useStudyTimer } from '../../hooks/useStudyTimer'
import { recordKkoddleWin } from '../../lib/progressStore'
import { KKODDLE_FIRST_WORD, evaluateGuess, pickRandomWord, pickWordForSeed, todayKey, type TileState } from '../../lib/wordle'
import { decomposeWord } from '../../lib/hangul'
import { LoadFailed } from '../../components/ui/LoadFailed'
import { playSfx, haptic } from '../../lib/sfx'
import { Confetti } from '../../components/ui/Confetti'
import { bump, popIn } from '../../styles/motion'

const MAX_ATTEMPTS = 6
const JAMO_LENGTH = 6 // e.g. "간편" → ㄱ,ㅏ,ㄴ,ㅍ,ㅕ,ㄴ (6) — words are picked so the total comes to exactly this

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(${JAMO_LENGTH}, 44px);
  gap: ${({ theme }) => theme.space.xs};
  margin: 0 auto;
  justify-content: center;
`

// Wordle-style reveal: the tile turns edge-on, swaps to its result color at
// the midpoint (--from -> --to), and turns back.
const flipReveal = keyframes`
  0% { transform: perspective(260px) rotateX(0); background: var(--from); }
  49% { transform: perspective(260px) rotateX(90deg); background: var(--from); }
  50% { background: var(--to); }
  100% { transform: perspective(260px) rotateX(0); background: var(--to); }
`
const FLIP_STEP_MS = 120

const Tile = styled.div<{ $state?: TileState; $pending?: boolean; $col: number }>`
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
  /* Dark text on every state: white on the green/amber/grey fills was 1.9-2.2:1. */
  color: ${({ theme }) => theme.colors.text};
  background: ${({ $state, $pending, theme }) =>
    $state === 'correct'
      ? theme.colors.accent
      : $state === 'present'
        ? '#E8A33D'
        : $state === 'absent'
          ? '#B7BAD1'
          : $pending
            ? theme.colors.gold
            : theme.colors.bg};
  border-radius: ${({ theme }) => theme.radius.sm};
  /* Empty tiles sit on a white card: a bg-tinted fill + hairline keeps the 6x6 grid visible. */
  box-shadow: inset 0 0 0 2px ${({ $state, $pending, theme }) => ($state || $pending ? 'transparent' : theme.colors.border)};
  ${({ $state, $pending, $col, theme }) =>
    $state
      ? css`
          --from: ${theme.colors.gold};
          --to: ${$state === 'correct' ? theme.colors.accent : $state === 'present' ? '#E8A33D' : '#B7BAD1'};
          animation: ${flipReveal} 0.5s ease-in-out ${$col * (FLIP_STEP_MS / 1000)}s both;
        `
      : $pending
        ? css`
            animation: ${bump} 0.22s ease-out;
          `
        : ''}
`

const Legend = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.space.md};
  justify-content: center;
  flex-wrap: wrap;
  margin-bottom: ${({ theme }) => theme.space.md};
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
`

const LegendItem = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.xs};
`

const LegendSwatch = styled.span<{ $color: string }>`
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 5px;
  background: ${({ $color }) => $color};
`

const Message = styled.p<{ $tone: 'error' | 'success' | 'muted' }>`
  animation: ${popIn} 0.4s cubic-bezier(0.2, 0.8, 0.3, 1.2) backwards;
  text-align: center;
  font-size: ${({ theme }) => theme.fontSize.body};
  margin: ${({ theme }) => theme.space.sm} 0 0;
  color: ${({ theme, $tone }) =>
    $tone === 'error' ? theme.colors.error : $tone === 'success' ? theme.colors.accentInk : theme.colors.textMuted};
`

const AttemptCount = styled.span`
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
  display: block;
  text-align: center;
  margin-top: ${({ theme }) => theme.space.sm};
`

const RecognitionRow = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.space.sm};
`

function tokensEqual(a: string[], b: string[]) {
  return a.length === b.length && a.every((t, i) => t === b[i])
}

export default function SignKkoddle() {
  useStudyTimer()
  const { references, isLoading, failed, retry } = useSignReferences()

  const wordPool = useMemo(() => {
    const labels = Array.from(new Set(references.filter((r) => r.category === 'word').map((r) => r.label)))
    return labels.filter((w) => decomposeWord(w)?.length === JAMO_LENGTH)
  }, [references])

  const letterRefs = useMemo(
    () => references.filter((r) => r.category === 'consonant' || r.category === 'vowel'),
    [references],
  )

  const [target, setTarget] = useState('')
  const [guesses, setGuesses] = useState<string[][]>([])
  const [currentGuess, setCurrentGuess] = useState<string[]>([])
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' | 'muted' } | null>(null)

  useEffect(() => {
    if (wordPool.length > 0 && !target) {
      // First game is always KKODDLE_FIRST_WORD; "새 단어로 다시하기" then draws random words.
      setTarget(decomposeWord(KKODDLE_FIRST_WORD)?.length === JAMO_LENGTH ? KKODDLE_FIRST_WORD : pickWordForSeed(wordPool, todayKey()))
    }
  }, [wordPool, target])

  const targetTokens = useMemo(() => decomposeWord(target) ?? [], [target])

  const isWin = guesses.some((g) => tokensEqual(g, targetTokens))
  const isLose = !isWin && guesses.length >= MAX_ATTEMPTS
  const isOver = isWin || isLose

  const [burst, setBurst] = useState(0)
  const timersRef = useRef<number[]>([])
  useEffect(() => {
    const timers = timersRef
    return () => timers.current.forEach((t) => window.clearTimeout(t))
  }, [])
  const later = (ms: number, fn: () => void) => {
    timersRef.current.push(window.setTimeout(fn, ms))
  }

  const wonRef = useRef(false)
  useEffect(() => {
    if (isWin && !wonRef.current) {
      wonRef.current = true
      recordKkoddleWin()
    }
  }, [isWin])

  const { videoRef, isActive, error, start } = useWebcam()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { landmarks, isModelLoading, modelError } = useHandTracking(videoRef, canvasRef, isActive)
  const { label: recognizedJamo, score: recognizedScore, isConfident } = useSignRecognition(
    landmarks,
    letterRefs,
  )

  const canFillMore = !isOver && currentGuess.length < JAMO_LENGTH

  const commitRecognizedJamo = () => {
    if (!canFillMore || !recognizedJamo) return
    playSfx('pop')
    setCurrentGuess((prev) => [...prev, recognizedJamo])
    setMessage(null)
  }

  const undoLast = () => {
    setCurrentGuess((prev) => prev.slice(0, -1))
    setMessage(null)
  }

  const submitGuess = () => {
    if (isOver) return
    if (currentGuess.length !== JAMO_LENGTH) {
      setMessage({ text: `지문자 ${JAMO_LENGTH}개를 다 채운 뒤 확인을 누르세요`, tone: 'error' })
      return
    }
    const won = tokensEqual(currentGuess, targetTokens)
    const lastAttempt = guesses.length + 1 >= MAX_ATTEMPTS
    for (let c = 0; c < JAMO_LENGTH; c++) later(c * FLIP_STEP_MS + 120, () => playSfx('flip'))
    later(JAMO_LENGTH * FLIP_STEP_MS + 300, () => {
      if (won) {
        playSfx('success')
        setBurst((b) => b + 1)
      } else if (lastAttempt) {
        playSfx('wrong')
        haptic([30, 40, 30])
      } else {
        playSfx('pop')
      }
    })
    setGuesses((prev) => [...prev, currentGuess])
    setCurrentGuess([])
    setMessage(null)
  }

  const newGame = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t))
    timersRef.current = []
    setTarget(pickRandomWord(wordPool, target))
    setGuesses([])
    setCurrentGuess([])
    setMessage(null)
    wonRef.current = false
  }

  const rows = Array.from({ length: MAX_ATTEMPTS }, (_, i) => guesses[i] ?? (i === guesses.length ? currentGuess : null))

  const statusText = isModelLoading
    ? '모델 로딩 중...'
    : modelError
      ? modelError
      : letterRefs.length === 0
        ? '지문자 레퍼런스 없음'
        : recognizedJamo
          ? `인식됨: ${recognizedJamo} (${recognizedScore}%)`
          : '손을 보여주세요'

  return (
    <>
    {burst > 0 && <Confetti burstKey={burst} count={56} />}
    <GameShell
      title="수어 꼬들"
      boardWidth="compact"
      actions={
        <Button $variant="secondary" onClick={newGame} disabled={wordPool.length === 0}>
          새 단어로 다시하기
        </Button>
      }
      board={
        <div>
          {isLoading ? (
            <p style={{ textAlign: 'center', color: '#6B7290', fontSize: 13 }}>단어 데이터를 불러오는 중...</p>
          ) : failed ? (
            <LoadFailed onRetry={retry} />
          ) : wordPool.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#6B7290', fontSize: 13 }}>
              사용할 수 있는 단어가 없습니다.
            </p>
          ) : (
            <>
              <Legend>
                <LegendItem>
                  <LegendSwatch $color="#34C759" /* = theme.colors.accent, the actual 'correct' tile fill (was teal, which matched nothing) */ />
                  초록 = 정답 (정확한 위치)
                </LegendItem>
                <LegendItem>
                  <LegendSwatch $color="#E8A33D" />
                  노랑 = 다른 자리에 있음
                </LegendItem>
                <LegendItem>
                  <LegendSwatch $color="#B7BAD1" />
                  회색 = 없는 지문자
                </LegendItem>
              </Legend>

              {rows.map((rowTokens, r) => {
                const isSubmitted = r < guesses.length
                const tiles = isSubmitted && rowTokens ? evaluateGuess(rowTokens, targetTokens) : null
                return (
                  <Grid key={r} style={{ marginBottom: 8 }}>
                    {Array.from({ length: JAMO_LENGTH }).map((_, c) => (
                      <Tile
                        key={c}
                        $col={c}
                        $state={tiles?.[c]}
                        $pending={!isSubmitted && !!rowTokens && c < rowTokens.length}
                      >
                        {rowTokens ? (rowTokens[c] ?? '') : ''}
                      </Tile>
                    ))}
                  </Grid>
                )
              })}

              {message && <Message $tone={message.tone}>{message.text}</Message>}
              {isWin && <Message $tone="success">🎉 정답입니다! "{target}"</Message>}
              {isLose && <Message $tone="error">아쉬워요, 정답은 "{target}" 였습니다.</Message>}
              <AttemptCount>
                {guesses.length} / {MAX_ATTEMPTS}번 시도
              </AttemptCount>
            </>
          )}
        </div>
      }
      camera={
        <HandCameraPanel
          videoRef={videoRef}
          canvasRef={canvasRef}
          isActive={isActive}
          error={error}
          onStart={start}
          statusText={statusText}
        />
      }
    >
      <div style={{ marginTop: 16 }}>
        <Card>
          <strong>지문자로 한 칸씩 입력</strong>
          <p style={{ color: '#6B7290', fontSize: 13, margin: '8px 0 12px' }}>
            {letterRefs.length === 0
              ? '지문자 손 모양 레퍼런스가 없습니다. /dev/capture 에서 ID "consonant-ㄱ" ~ "vowel-ㅣ"로 녹화해 추가하세요.'
              : `카메라에 지문자를 보여주고 입력하세요. 현재 ${currentGuess.length}/${JAMO_LENGTH}칸 채움.`}
          </p>
          <RecognitionRow>
            <Button style={{ flex: 2 }} disabled={!canFillMore || !isConfident} onClick={commitRecognizedJamo}>
              {recognizedJamo ? `"${recognizedJamo}" 입력하기` : '지문자 인식 대기 중'}
            </Button>
            <Button $variant="secondary" style={{ flex: 1 }} disabled={currentGuess.length === 0} onClick={undoLast}>
              지우기
            </Button>
          </RecognitionRow>
          <Button
            style={{ width: '100%', marginTop: 8 }}
            $variant="accent"
            disabled={isOver || currentGuess.length !== JAMO_LENGTH}
            onClick={submitGuess}
          >
            이 줄 확인
          </Button>
        </Card>
      </div>
    </GameShell>
    </>
  )
}
