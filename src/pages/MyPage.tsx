import { useEffect, useMemo, useState } from 'react'
import styled from 'styled-components'
import { useNavigate } from 'react-router-dom'
import { Card, AccentCard } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { PixelMascot } from '../components/brand/PixelMascot'
import { useAuth } from '../hooks/useAuth'
import { useSignReferences } from '../hooks/useSignReferences'
import { buildLevelPath } from '../lib/levelPath'
import { computeDailyQuests, computeWeeklyQuests, suggestReviewWords } from '../lib/quests'
import { writeWeeklyScore, fetchWeeklyLeaderboard, type LeaderboardEntry } from '../lib/leaderboard'
import {
  MASCOT_SLOTS,
  itemsForSlot,
  isMascotItemUnlocked,
  resolveEquippedItems,
  resolvedToMascotProps,
  type MascotSlot,
} from '../lib/mascotItems'
import {
  loadProgress,
  computeStreak,
  masteredCount,
  totalStudyMs,
  weeklyAverageMinutes,
  quizAccuracy,
  weeklyPoints,
  currentWeekRange,
  setEquippedMascotItem,
  type ProgressData,
} from '../lib/progressStore'

// Signect's primary users are laptop/desktop, not phones — this page's
// structure genuinely recomposes at this width (identity+streak+stats fold
// into one hero row, CTA/quest sit side by side) rather than just stretching
// the mobile column wider. Kept as one literal shared by every breakpoint
// below so the whole page switches modes at the same point.
const DESKTOP = '900px'

const Section = styled.div`
  margin-top: ${({ theme }) => theme.space.lg};
`

const HeroCard = styled(Card)`
  display: flex;
  flex-direction: column;

  @media (min-width: ${DESKTOP}) {
    flex-direction: row;
    align-items: center;
    gap: ${({ theme }) => theme.space.lg};
  }
`

const HeroTop = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.md};

  @media (min-width: ${DESKTOP}) {
    flex-shrink: 0;
  }
`

const HeroDivider = styled.div`
  display: none;

  @media (min-width: ${DESKTOP}) {
    display: block;
    width: 1px;
    align-self: stretch;
    background: ${({ theme }) => theme.colors.border};
  }
`

const DesktopStats = styled.div`
  display: none;

  @media (min-width: ${DESKTOP}) {
    display: flex;
    flex-shrink: 0;
    gap: ${({ theme }) => theme.space.lg};
    text-align: center;
  }
`

const MobileStatsSection = styled(Section)`
  @media (min-width: ${DESKTOP}) {
    display: none;
  }
`

const MascotButton = styled.button`
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.94);
  }
`

const UserInfo = styled.div`
  text-align: left;
`

const UserName = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.title};
  margin-bottom: ${({ theme }) => theme.space.xs};
`

const LevelPill = styled.span`
  display: inline-block;
  margin-top: 4px;
  padding: 3px 10px;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.primarySoft};
  color: ${({ theme }) => theme.colors.primaryDark};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.caption};
`

const StreakBlock = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm};
  margin-top: ${({ theme }) => theme.space.md};
  padding: ${({ theme }) => theme.space.sm} ${({ theme }) => theme.space.md};
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme }) => theme.colors.goldSoft};

  @media (min-width: ${DESKTOP}) {
    flex: 1;
    margin-top: 0;
  }
`

const StreakValue = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 900;
  font-size: ${({ theme }) => theme.fontSize.display};
  color: ${({ theme }) => theme.colors.goldDark};
  line-height: 1;
`

const StreakMeta = styled.div``

const StreakLabel = styled.div`
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.body};
`

const StreakHint = styled.div`
  font-size: ${({ theme }) => theme.fontSize.caption};
  color: ${({ theme }) => theme.colors.textMuted};
`

const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(27, 27, 47, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
`

const ModalCard = styled.div`
  position: relative;
  width: 100%;
  max-width: 440px;
  max-height: 85vh;
  overflow-y: auto;
  background: ${({ theme }) => theme.colors.surface};
  border-radius: ${({ theme }) => theme.radius.lg};
  box-shadow: 0 24px 48px rgba(22, 22, 29, 0.25);
  padding: ${({ theme }) => theme.space.lg};
`

const CloseButton = styled.button`
  position: absolute;
  top: 14px;
  right: 14px;
  width: 32px;
  height: 32px;
  font-size: ${({ theme }) => theme.fontSize.body};
  border: none;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.bg};
  color: ${({ theme }) => theme.colors.textMuted};
  cursor: pointer;
`

const Grid = styled.div`
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: ${({ theme }) => theme.space.lg};

  @media (max-width: 780px) {
    grid-template-columns: 1fr;
  }
`

const CtaQuestGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: ${({ theme }) => theme.space.lg};

  @media (min-width: ${DESKTOP}) {
    grid-template-columns: 1fr 1.3fr;
    align-items: start;
  }
`

const WordListGrid = styled.div`
  @media (min-width: ${DESKTOP}) {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    column-gap: ${({ theme }) => theme.space.xl};
  }
`

const SectionTitle = styled.strong`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.body};
`

const CardHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: ${({ theme }) => theme.space.md};
`

const MutedNote = styled.p`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSize.caption};
  margin: ${({ theme }) => theme.space.xs} 0 0;
`

const ErrorNote = styled(MutedNote)`
  color: ${({ theme }) => theme.colors.error};
`

const MiniStats = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-around;
  gap: ${({ theme }) => theme.space.md} 0;
  text-align: center;
`

const MiniStatItem = styled.div`
  flex: 1 1 25%;
  min-width: 76px;
`

const MiniValue = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
`

const MiniLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.label};
  color: ${({ theme }) => theme.colors.textMuted};
`

const WordRow = styled.div`
  display: flex;
  justify-content: space-between;
  padding: ${({ theme }) => theme.space.sm} 0;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  font-size: ${({ theme }) => theme.fontSize.body};

  &:last-child {
    border-bottom: none;
  }
`

const WordRowDate = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
`

const EmptyNote = styled.p`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSize.body};
  margin: 0;
`

const WordCount = styled.span`
  font-size: ${({ theme }) => theme.fontSize.caption};
  color: ${({ theme }) => theme.colors.textMuted};
`

const QuestGroupLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.label};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.textMuted};
  margin: ${({ theme }) => theme.space.md} 0 ${({ theme }) => theme.space.xs};

  &:first-child {
    margin-top: 0;
  }
`

const QuestRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm};
  padding: 7px 0;
`

const QuestCheck = styled.span<{ $done: boolean }>`
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${({ theme, $done }) => ($done ? theme.colors.success : theme.colors.bg)};
  transition: background 0.2s ease;
`

const QuestLabel = styled.span<{ $done: boolean }>`
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme, $done }) => ($done ? theme.colors.textMuted : theme.colors.text)};
  text-decoration: ${({ $done }) => ($done ? 'line-through' : 'none')};
`

const ReviewChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: ${({ theme }) => theme.space.xs};
`

const ReviewChip = styled.button`
  padding: 6px 12px;
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.bg};
  color: ${({ theme }) => theme.colors.text};
  font-size: ${({ theme }) => theme.fontSize.label};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.94);
  }
`

const CtaLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.caption};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.primaryDark};
  opacity: 0.8;
`

const CtaHeadline = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.title};
  color: ${({ theme }) => theme.colors.primaryDark};
  margin: 2px 0 ${({ theme }) => theme.space.xs};
`

const PointsRow = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${({ theme }) => theme.space.sm};
  margin-top: ${({ theme }) => theme.space.xs};
`

const PointsNum = styled.span`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 900;
  font-size: ${({ theme }) => theme.fontSize.heading};
  color: ${({ theme }) => theme.colors.primaryDark};
`

const PointsUnit = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSize.body};
`

const RankList = styled.ol`
  list-style: none;
  margin: ${({ theme }) => theme.space.md} 0 0;
  padding: 0;
`

const RankRow = styled.li<{ $me: boolean }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm};
  padding: ${({ theme }) => theme.space.xs} 6px;
  font-size: ${({ theme }) => theme.fontSize.body};
  background: ${({ theme, $me }) => ($me ? theme.colors.goldSoft : 'transparent')};
  border-radius: ${({ theme }) => theme.radius.sm};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  &:last-child {
    border-bottom: none;
  }
`

const RankNum = styled.span`
  flex-shrink: 0;
  width: 22px;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.caption};
  color: ${({ theme }) => theme.colors.textMuted};
`

const RankName = styled.span`
  flex: 1;
  font-weight: 700;
`

const RankPoints = styled.span`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.label};
  color: ${({ theme }) => theme.colors.primaryDark};
`

const MascotPreviewRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.lg};
  margin-bottom: ${({ theme }) => theme.space.md};
`

const SwatchGrid = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
`

const Swatch = styled.button<{ $color: string; $active: boolean; $locked: boolean }>`
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 3px solid ${({ theme, $active }) => ($active ? theme.colors.primary : 'transparent')};
  background: ${({ $color }) => $color};
  box-shadow: ${({ $active }) => ($active ? '0 4px 10px rgba(22,22,29,0.15)' : 'none')};
  opacity: ${({ $locked }) => ($locked ? 0.35 : 1)};
  cursor: ${({ $locked }) => ($locked ? 'not-allowed' : 'pointer')};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active:not(:disabled) {
    transform: scale(0.92);
  }
`

const SlotLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.label};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.textMuted};
  margin-bottom: ${({ theme }) => theme.space.sm};
`

const OptionPill = styled.button<{ $active: boolean; $locked: boolean }>`
  height: 44px;
  padding: 0 ${({ theme }) => theme.space.md};
  border: none;
  // Capped rather than a literal pill (999px) — same reasoning as
  // Button.tsx: a label longer than its slot's usual short words would
  // balloon a true pill into a stadium shape once it wraps to two lines.
  border-radius: ${({ theme }) => theme.radius.lg};
  font-size: ${({ theme }) => theme.fontSize.label};
  font-weight: 800;
  background: ${({ theme, $active }) => ($active ? theme.colors.gold : theme.colors.bg)};
  color: ${({ theme }) => theme.colors.text};
  opacity: ${({ $locked }) => ($locked ? 0.5 : 1)};
  cursor: ${({ $locked }) => ($locked ? 'not-allowed' : 'pointer')};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active:not(:disabled) {
    transform: scale(0.94);
  }
`

const SwatchLabel = styled.div`
  font-size: ${({ theme }) => theme.fontSize.caption};
  color: ${({ theme }) => theme.colors.textMuted};
  text-align: center;
  margin-top: 4px;
  width: 44px;
`

const ModalTitle = styled.strong`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.title};
`

const LogoutLink = styled.button`
  display: block;
  margin: ${({ theme }) => theme.space.xl} auto 0;
  padding: ${({ theme }) => theme.space.xs} ${({ theme }) => theme.space.sm};
  border: none;
  background: none;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSize.caption};
  cursor: pointer;

  &:active:not(:disabled) {
    opacity: 0.6;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`

function formatDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours > 0) return `${hours}시간 ${minutes}분`
  return `${minutes}분`
}

function formatRelativeDate(dateStr: string): string {
  const [y, m, d] = (dateStr ?? '').split('-').map(Number)
  const then = new Date(y, (m ?? 1) - 1, d ?? 1)
  if (Number.isNaN(then.getTime())) return ''
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const diffDays = Math.round((now.getTime() - then.getTime()) / 86400000)
  if (diffDays <= 0) return '오늘'
  if (diffDays === 1) return '어제'
  return `${diffDays}일 전`
}

export default function MyPage() {
  const navigate = useNavigate()
  const { user, isLoading: isAuthLoading, signOutUser } = useAuth()
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [showCustomize, setShowCustomize] = useState(false)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | 'loading' | 'error'>('loading')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const { references } = useSignReferences()

  useEffect(() => {
    if (!isAuthLoading && !user) navigate('/login', { replace: true })
  }, [isAuthLoading, user, navigate])

  useEffect(() => {
    setProgress(loadProgress())
  }, [])

  const handleLogout = async () => {
    if (isLoggingOut) return
    setLogoutError(null)
    setIsLoggingOut(true)
    try {
      await signOutUser()
      navigate('/')
    } catch {
      setLogoutError('로그아웃에 실패했어요. 잠시 후 다시 시도해주세요.')
      setIsLoggingOut(false)
    }
  }

  const levelPath = useMemo(
    () => (progress ? buildLevelPath(references, progress) : null),
    [references, progress],
  )
  const level = levelPath?.level ?? 0
  const points = progress ? weeklyPoints(progress) : 0
  const resolvedMascot = resolveEquippedItems(progress?.equippedMascotItems, level)
  const mascotProps = resolvedToMascotProps(resolvedMascot)

  const weekKey = currentWeekRange().start
  // Only the null→loaded transition should re-trigger the write below, not
  // every subsequent progress update (e.g. a mascot-equip click swaps in a
  // new `progress` object without changing points/level, which would
  // otherwise fire an unnecessary extra Firestore write+refetch per tap).
  const hasProgress = progress !== null

  useEffect(() => {
    if (!user || !hasProgress) return
    let cancelled = false
    setLeaderboard('loading')
    writeWeeklyScore(user, weekKey, points, level)
      .then(() => fetchWeeklyLeaderboard(weekKey))
      .then((entries) => {
        if (!cancelled) setLeaderboard(entries)
      })
      .catch((err) => {
        console.error('[leaderboard] failed to sync/fetch weekly score', err)
        if (!cancelled) setLeaderboard('error')
      })
    return () => {
      cancelled = true
    }
  }, [user, hasProgress, weekKey, points, level])

  const handleEquip = (slot: MascotSlot, itemId: string, unlocked: boolean) => {
    if (!unlocked) return
    setProgress(setEquippedMascotItem(slot, itemId))
  }

  const streak = progress ? computeStreak(progress) : 0
  const wordsMastered = progress ? masteredCount(progress, 'word') : 0
  const studyMs = progress ? totalStudyMs(progress) : 0
  const weeklyAvg = progress ? weeklyAverageMinutes(progress) : 0
  const accuracy = progress ? quizAccuracy(progress) : 0
  const wordList = progress?.wordList ?? []
  const dailyQuests = useMemo(() => (progress ? computeDailyQuests(progress) : []), [progress])
  const weeklyQuests = useMemo(() => (progress ? computeWeeklyQuests(progress) : []), [progress])
  const reviewWords = useMemo(() => (progress ? suggestReviewWords(progress) : []), [progress])

  const quickStats = [
    { value: `${wordsMastered}개`, label: '학습한 단어' },
    { value: formatDuration(studyMs), label: '총 학습 시간' },
    { value: `${weeklyAvg}분`, label: '주간 평균' },
    { value: `${accuracy}%`, label: '퀴즈 정답률' },
  ]

  if (isAuthLoading || !user) {
    return (
      <Card>
        <MutedNote>{isAuthLoading ? '로그인 상태를 확인하는 중...' : '로그인 페이지로 이동 중...'}</MutedNote>
      </Card>
    )
  }

  return (
    <>
      <HeroCard>
        <HeroTop>
          <MascotButton type="button" onClick={() => setShowCustomize(true)} title="마스코트 꾸미기">
            <PixelMascot size={72} variant="full" {...mascotProps} />
          </MascotButton>
          <UserInfo>
            <UserName>{user.displayName ?? '수어러'}</UserName>
            <LevelPill>Lv.{level}</LevelPill>
          </UserInfo>
        </HeroTop>

        <HeroDivider />

        <StreakBlock>
          <StreakValue>{streak}</StreakValue>
          <StreakMeta>
            <StreakLabel>일 연속 학습</StreakLabel>
            <StreakHint>{streak > 0 ? '오늘까지 꾸준히 이어가고 있어요' : '오늘부터 시작해보세요'}</StreakHint>
          </StreakMeta>
        </StreakBlock>

        <DesktopStats>
          {quickStats.map((s) => (
            <div key={s.label}>
              <MiniValue>{s.value}</MiniValue>
              <MiniLabel>{s.label}</MiniLabel>
            </div>
          ))}
        </DesktopStats>
      </HeroCard>

      <Section>
        <CtaQuestGrid>
          {levelPath && (
            <AccentCard $accent="primary">
              <CtaLabel>다음 학습</CtaLabel>
              <CtaHeadline>
                {levelPath.currentIndex < levelPath.nodes.length
                  ? `레슨 ${levelPath.currentIndex + 1}번`
                  : '모든 레슨을 완료했어요!'}
              </CtaHeadline>
              <MutedNote style={{ marginBottom: 16 }}>
                총 {levelPath.nodes.length}개 레슨 중 {levelPath.level}개 완료
              </MutedNote>
              <Button style={{ width: '100%' }} onClick={() => navigate('/path')}>
                이어서 학습하기 →
              </Button>
            </AccentCard>
          )}

          <Card>
            <SectionTitle>퀘스트</SectionTitle>

            <QuestGroupLabel>오늘의 퀘스트</QuestGroupLabel>
            {dailyQuests.map((q) => (
              <QuestRow key={q.id}>
                <QuestCheck $done={q.done}>
                  {q.done && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 12l5 5L20 6" />
                    </svg>
                  )}
                </QuestCheck>
                <QuestLabel $done={q.done}>{q.label}</QuestLabel>
              </QuestRow>
            ))}

            <QuestGroupLabel>이번 주 목표</QuestGroupLabel>
            {weeklyQuests.map((q) => (
              <QuestRow key={q.id}>
                <QuestCheck $done={q.done}>
                  {q.done && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 12l5 5L20 6" />
                    </svg>
                  )}
                </QuestCheck>
                <QuestLabel $done={q.done}>{q.label}</QuestLabel>
              </QuestRow>
            ))}

            {reviewWords.length > 0 && (
              <>
                <QuestGroupLabel>복습 추천</QuestGroupLabel>
                <ReviewChipRow>
                  {reviewWords.map((w) => (
                    <ReviewChip key={w} type="button" onClick={() => navigate(`/dictionary?q=${encodeURIComponent(w)}`)}>
                      {w}
                    </ReviewChip>
                  ))}
                </ReviewChipRow>
              </>
            )}
          </Card>
        </CtaQuestGrid>
      </Section>

      <MobileStatsSection>
        <Card>
          <MiniStats>
            {quickStats.map((s) => (
              <MiniStatItem key={s.label}>
                <MiniValue>{s.value}</MiniValue>
                <MiniLabel>{s.label}</MiniLabel>
              </MiniStatItem>
            ))}
          </MiniStats>
        </Card>
      </MobileStatsSection>

      <Section>
        <Grid>
          <Card>
            <CardHead>
              <SectionTitle>개인 단어장</SectionTitle>
              <WordCount>{wordList.length}개</WordCount>
            </CardHead>
            {wordList.length === 0 ? (
              <EmptyNote>학습하기 &gt; 단어 탭에서 "☆ 내 단어장에 추가"를 눌러 채워보세요.</EmptyNote>
            ) : (
              <WordListGrid>
                {wordList
                  .slice(0, 8)
                  .map((w) => (
                    <WordRow key={w.label}>
                      <span>{w.label}</span>
                      <WordRowDate>{formatRelativeDate(w.addedAt)}</WordRowDate>
                    </WordRow>
                  ))}
              </WordListGrid>
            )}
          </Card>

          <Card>
            <SectionTitle>이번 주 랭킹</SectionTitle>
            <MutedNote>단어 학습·게임 클리어마다 자동으로 점수가 쌓여요.</MutedNote>
            <PointsRow>
              <PointsNum>{points}</PointsNum>
              <PointsUnit>점</PointsUnit>
            </PointsRow>
            {leaderboard === 'loading' ? (
              <MutedNote style={{ marginTop: 12 }}>순위를 불러오는 중...</MutedNote>
            ) : leaderboard === 'error' ? (
              <ErrorNote style={{ marginTop: 12 }}>순위를 불러오지 못했어요. 잠시 후 다시 시도해주세요.</ErrorNote>
            ) : leaderboard.length === 0 ? (
              <MutedNote style={{ marginTop: 12 }}>아직 이번 주 기록이 없어요. 첫 번째 순위의 주인공이 되어보세요!</MutedNote>
            ) : (
              <RankList>
                {leaderboard.map((entry, i) => (
                  <RankRow key={entry.uid} $me={entry.uid === user?.uid}>
                    <RankNum>{i + 1}</RankNum>
                    <RankName>{entry.displayName}</RankName>
                    <RankPoints>{entry.points}점</RankPoints>
                  </RankRow>
                ))}
              </RankList>
            )}
          </Card>
        </Grid>
      </Section>

      <LogoutLink type="button" onClick={handleLogout} disabled={isLoggingOut}>
        {isLoggingOut ? '로그아웃 중...' : '로그아웃'}
      </LogoutLink>
      {logoutError && <ErrorNote style={{ textAlign: 'center' }}>{logoutError}</ErrorNote>}

      {showCustomize && (
        <ModalBackdrop onClick={() => setShowCustomize(false)}>
          <ModalCard onClick={(e) => e.stopPropagation()}>
            <CloseButton type="button" onClick={() => setShowCustomize(false)} aria-label="닫기">
              ✕
            </CloseButton>
            <ModalTitle>마스코트 꾸미기</ModalTitle>
            <MutedNote style={{ marginBottom: 16 }}>
              레벨을 올리면 반바지·모자·목걸이가 하나씩 잠금 해제돼요.
            </MutedNote>
            <MascotPreviewRow>
              <PixelMascot size={130} variant="full" {...mascotProps} />
            </MascotPreviewRow>
            {MASCOT_SLOTS.map(({ slot, label }) => (
              <div key={slot} style={{ marginBottom: 18 }}>
                <SlotLabel>{label}</SlotLabel>
                <SwatchGrid>
                  {itemsForSlot(slot).map((item) => {
                    const unlocked = isMascotItemUnlocked(item, level)
                    const active = resolvedMascot[slot].id === item.id
                    const isColorSlot = slot === 'palette' || slot === 'outfit'
                    return (
                      <div key={item.id}>
                        {isColorSlot ? (
                          <Swatch
                            type="button"
                            $color={item.value}
                            $active={active}
                            $locked={!unlocked}
                            disabled={!unlocked}
                            onClick={() => handleEquip(slot, item.id, unlocked)}
                            title={unlocked ? item.label : `Lv.${item.unlockLevel} 달성 시 해금`}
                          >
                            {!unlocked && '🔒'}
                          </Swatch>
                        ) : (
                          <OptionPill
                            type="button"
                            $active={active}
                            $locked={!unlocked}
                            disabled={!unlocked}
                            onClick={() => handleEquip(slot, item.id, unlocked)}
                            title={unlocked ? item.label : `Lv.${item.unlockLevel} 달성 시 해금`}
                          >
                            {unlocked ? item.label : '🔒'}
                          </OptionPill>
                        )}
                        <SwatchLabel>{unlocked ? item.label : `Lv.${item.unlockLevel}`}</SwatchLabel>
                      </div>
                    )
                  })}
                </SwatchGrid>
              </div>
            ))}
          </ModalCard>
        </ModalBackdrop>
      )}
    </>
  )
}
