import { useEffect, useMemo, useRef, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import { useSearchParams } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { LoadFailed } from '../components/ui/LoadFailed'
import { useWebcam } from '../hooks/useWebcam'
import { useHandTracking } from '../hooks/useHandTracking'
import { useSignMatch } from '../hooks/useSignMatch'
import { useSignReferences } from '../hooks/useSignReferences'
import { useWordScoringReferences } from '../hooks/useWordScoringReferences'
import { useMotionRecorder } from '../hooks/useMotionRecorder'
import { useStudyTimer } from '../hooks/useStudyTimer'
import { useStageHeight } from '../hooks/useStageHeight'
import { matchRank } from '../lib/search'
import { pickScoringReferenceIds, scoreAgainstReferences, WORD_MATCH_THRESHOLD } from '../lib/dtw'
import { markMastered, toggleWordListEntry, isInWordList, loadProgress, masteredCount } from '../lib/progressStore'
import { SignAnimationPlayer } from '../components/learn/SignAnimationPlayer'
import { StaticHandGuide } from '../components/learn/StaticHandGuide'
import { PracticeStage } from '../components/learn/PracticeStage'
import { MatchCelebration, MatchMiss } from '../components/learn/MatchCelebration'
import { PixelGlyph, TOPIC_ICON_KIND, topicGlyphKind } from '../components/brand/PixelTopicIcon'
import { koCollator } from '../lib/collator'
import {
  LEARN_TABS,
  LETTER_CURRICULUM,
  NUMBER_CURRICULUM,
  curriculumId,
  type CurriculumItem,
  type LearnTab,
} from '../data/curriculum'

const TabBar = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.space.sm};
  // overflow-x:auto also clips y, which sliced the pills' drop shadows into a
  // hard line — pad inside the scroller so the shadows have room.
  padding: 6px 6px 12px;
  margin: -6px -6px ${({ theme }) => theme.space.sm};
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`

const TabButton = styled.button<{ $active: boolean }>`
  flex-shrink: 0;
  white-space: nowrap;
  padding: ${({ theme }) => theme.space.sm} ${({ theme }) => theme.space.md};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.label};
  background: ${({ theme, $active }) => ($active ? theme.colors.primary : theme.colors.surface)};
  color: ${({ theme, $active }) => ($active ? '#fff' : theme.colors.text)};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  @media (max-width: 480px) {
    min-height: 44px;
  }

  &:active {
    transform: scale(0.96);
  }
`

const TopicGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: ${({ theme }) => theme.space.md};
  margin-bottom: ${({ theme }) => theme.space.lg};
`

const TopicCard = styled.button`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm};
  text-align: left;
  padding: ${({ theme }) => theme.space.md};
  border: none;
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.97);
  }
`

const TopicIcon = styled.span`
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: ${({ theme }) => theme.radius.sm};
  background: ${({ theme }) => theme.colors.goldSoft};
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${({ theme }) => theme.colors.goldDark};
`

const TopicName = styled.div`
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.body};
`

const BackRow = styled.button`
  display: flex;
  align-items: center;
  align-self: flex-start;
  width: fit-content;
  flex-shrink: 0;
  gap: ${({ theme }) => theme.space.xs};
  // Reset native button chrome — without this the row rendered as a
  // full-width grey bordered bar (stretched by the flex column parent).
  min-height: 44px;
  padding: 0;
  border: none;
  background: none;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.body};
  font-weight: 700;
  text-align: left;
  color: ${({ theme }) => theme.colors.primaryDark};
  margin-bottom: ${({ theme }) => theme.space.xs};
`

const BackButton = styled.button`
  display: flex;
  align-items: center;
  flex-shrink: 0;
  white-space: nowrap;
  padding: ${({ theme }) => theme.space.sm} ${({ theme }) => theme.space.md};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.label};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.textMuted};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  margin-right: 4px;
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  @media (max-width: 480px) {
    min-height: 44px;
  }

  &:active {
    transform: scale(0.95);
  }
`

const CurrentTopicLabel = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-weight: 600;
  margin-left: ${({ theme }) => theme.space.sm};
`

// One-time entrance for the practice screen — plays when this branch first
// mounts (switching in from the item list), not on every word (re-renders
// within the same mounted branch don't retrigger a CSS animation, and
// deliberately not forcing a remount per word since that would tear down
// and recreate the live <video>/<canvas> elements on every "다음" click).
const popIn = keyframes`
  0% { opacity: 0; transform: translateY(14px) scale(0.98); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
`

const WordHeader = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-shrink: 0;
  gap: ${({ theme }) => theme.space.sm};
  margin-bottom: ${({ theme }) => theme.space.sm};
  animation: ${popIn} 0.45s cubic-bezier(0.2, 0.8, 0.3, 1.1) both;
`

const WordTitle = styled.h1`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSize.title};
  color: ${({ theme }) => theme.colors.primaryDark};
`

const HeaderProgressTrack = styled.div`
  width: 100%;
  height: 10px;
  flex-shrink: 0;
  border-radius: ${({ theme }) => theme.radius.pill};
  // Was theme.colors.bg — the same color as the page, so the unfilled part
  // of the bar was invisible and the fill looked like a stray stripe.
  background: ${({ theme }) => theme.colors.border};
  overflow: hidden;
  margin-bottom: ${({ theme }) => theme.space.lg};
  animation: ${popIn} 0.45s cubic-bezier(0.2, 0.8, 0.3, 1.1) 0.04s both;
`

// Flexible child of PracticeScreenWrap — gets whatever height remains after
// its fixed-height siblings (back row, title, progress bar, action buttons)
// take their natural space, so the whole screen fits one viewport instead
// of the stage forcing a page scroll.
const StagePop = styled.div`
  animation: ${popIn} 0.45s cubic-bezier(0.2, 0.8, 0.3, 1.1) 0.1s both;
  flex: 1 1 auto;
  /* The guide video is the thing being imitated, so it must stay readable:
     it used to get only whatever viewport height was left after the header,
     title, hints and buttons (~130px on a laptop window). Keep it at roughly
     the size of 수어 꼬들's camera panel; the page scrolls if the window is shorter. */
  min-height: clamp(320px, 34vw, 460px);
  overflow: hidden;

  @media (max-width: 720px) {
    flex: none;
    min-height: 0;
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

const HeaderProgressFill = styled.div<{ $pct: number }>`
  width: ${({ $pct }) => $pct}%;
  height: 100%;
  background: ${({ theme }) => theme.colors.gold};
  transition: width 0.2s steps(6);
`

// See HandCameraPanel.tsx's identical correctPulse for why this is a
// single-shot animation rather than an infinite one. The ring is drawn INSIDE
// the box (inset) — an outer box-shadow was clipped by StagePop's
// overflow:hidden on the top/right/bottom edges, so the green/red frame never
// lined up with the guide panel beside it.
const correctPulse = keyframes`
  0% { box-shadow: inset 0 0 0 4px rgba(52, 199, 89, 1), inset 0 0 0 0 rgba(52, 199, 89, 0.4); }
  45% { box-shadow: inset 0 0 0 4px rgba(52, 199, 89, 1), inset 0 0 28px 6px rgba(52, 199, 89, 0.38); }
  100% { box-shadow: inset 0 0 0 4px rgba(52, 199, 89, 1), inset 0 0 0 0 rgba(52, 199, 89, 0); }
`

const CameraBox = styled.div<{ $status: 'idle' | 'correct' | 'incorrect' }>`
  position: relative;
  width: 100%;
  height: 100%;
  background: #0d1020;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: ${({ theme }) => theme.radius.lg};

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: inherit;
    pointer-events: none;
    box-shadow: inset 0 0 0 4px
      ${({ $status, theme }) =>
        $status === 'correct'
          ? theme.colors.success
          : $status === 'incorrect'
            ? theme.colors.error
            : 'transparent'};
    transition: box-shadow 0.2s ease;
    animation: ${({ $status }) => ($status === 'correct' ? correctPulse : 'none')} 0.6s ease-out;
  }

  /* Stacked layout: the parent has no fixed height, so 100% collapsed the
     idle camera panel to a ~70px sliver. Give it a real 4:3 frame. */
  @media (max-width: 720px) {
    height: auto;
    aspect-ratio: 4 / 3;
  }
`

const ScoreBadge = styled.span<{ $status: 'idle' | 'correct' | 'incorrect' }>`
  position: absolute;
  bottom: ${({ theme }) => theme.space.sm};
  left: ${({ theme }) => theme.space.sm};
  z-index: 2;
  background: ${({ $status, theme }) =>
    $status === 'correct' ? theme.colors.success : $status === 'incorrect' ? theme.colors.error : 'rgba(0, 0, 0, 0.55)'};
  border-radius: ${({ theme }) => theme.radius.pill};
  color: ${({ $status, theme }) => ($status === 'correct' ? theme.colors.text : 'white')};
  font-size: ${({ theme }) => theme.fontSize.label};
  font-weight: 700;
  padding: 5px ${({ theme }) => theme.space.sm};
`

const Video = styled.video`
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
`

const LandmarkCanvas = styled.canvas`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: scaleX(-1);
  pointer-events: none;
`

const LiveBadge = styled.span`
  position: absolute;
  top: ${({ theme }) => theme.space.sm};
  left: ${({ theme }) => theme.space.sm};
  z-index: 2;
  background: ${({ theme }) => theme.colors.error};
  border-radius: ${({ theme }) => theme.radius.pill};
  color: white;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.caption};
  padding: 5px ${({ theme }) => theme.space.sm};
`

const ModelBadge = styled.span`
  position: absolute;
  top: ${({ theme }) => theme.space.sm};
  right: ${({ theme }) => theme.space.sm};
  z-index: 2;
  background: rgba(0, 0, 0, 0.55);
  border-radius: ${({ theme }) => theme.radius.pill};
  color: #f1f1f5;
  font-size: ${({ theme }) => theme.fontSize.caption};
  font-weight: 600;
  padding: 5px ${({ theme }) => theme.space.sm};
`

const Placeholder = styled.p`
  margin: 0;
  padding: 0 ${({ theme }) => theme.space.md};
  text-align: center;
  color: #9aa0c3;
  font-size: ${({ theme }) => theme.fontSize.body};
`

const HintList = styled.ul`
  margin: 0 0 ${({ theme }) => theme.space.md};
  padding-left: 18px;
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
  line-height: 1.7;
`

const NavRow = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.space.sm};
  margin-bottom: ${({ theme }) => theme.space.sm};
`

const IntroHead = styled.div`
  max-width: 640px;
  margin: ${({ theme }) => theme.space.xl} auto 0;
  text-align: center;
`

const IntroTitle = styled.h1`
  margin: 0 0 ${({ theme }) => theme.space.xs};
  font-size: ${({ theme }) => theme.fontSize.heading};
`

const IntroSubtitle = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
`

const IntroGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: ${({ theme }) => theme.space.md};
  max-width: 640px;
  margin: ${({ theme }) => theme.space.lg} auto;
`

const IntroCard = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm};
  padding: ${({ theme }) => theme.space.xl} ${({ theme }) => theme.space.md};
  border: none;
  border-radius: ${({ theme }) => theme.radius.lg};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.card};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.97);
  }
`

const IntroIcon = styled.span`
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme }) => theme.colors.goldSoft};
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${({ theme }) => theme.colors.goldDark};
`

const IntroLabel = styled.div`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.body};
`

const IntroProgress = styled.div`
  font-size: ${({ theme }) => theme.fontSize.caption};
  color: ${({ theme }) => theme.colors.textMuted};
`

const ActionArea = styled.div`
  padding-top: ${({ theme }) => theme.space.sm};
  flex-shrink: 0;
  animation: ${popIn} 0.45s cubic-bezier(0.2, 0.8, 0.3, 1.1) 0.16s both;
`

const WordListGrid = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space.sm};
  margin-bottom: ${({ theme }) => theme.space.lg};
`

const WordListChip = styled.button`
  min-width: 52px;
  min-height: 44px;
  padding: ${({ theme }) => theme.space.sm} ${({ theme }) => theme.space.md};
  font-family: ${({ theme }) => theme.fonts.body};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.body};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.95);
  }
`

const WORD_LIST_PAGE = 150

const WordSearchInput = styled.input`
  width: 100%;
  margin-bottom: ${({ theme }) => theme.space.md};
  padding: ${({ theme }) => theme.space.md} ${({ theme }) => theme.space.lg};
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};

  &::placeholder {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`

const WordListNote = styled.p`
  margin: ${({ theme }) => theme.space.md} 0;
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
`

/**
 * The "전체 단어" list holds ~2,800 words; rendering them all at once made the
 * page heavy on phones. Shows the first page, a search box (words or 초성)
 * and a "더 보기" button. Keyed by category by the caller so its state resets
 * when the learner picks another category.
 */
function WordListPicker({ items, onPick }: { items: CurriculumItem[]; onPick: (label: string) => void }) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(WORD_LIST_PAGE)

  const matches = useMemo(() => {
    const q = query.trim()
    if (!q) return items
    return items
      .map((item, index) => ({ item, index, rank: matchRank(item.label, q) }))
      .filter((m): m is { item: CurriculumItem; index: number; rank: number } => m.rank !== null)
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map((m) => m.item)
  }, [items, query])
  const shown = matches.slice(0, limit)

  return (
    <>
      {items.length > WORD_LIST_PAGE && (
        <WordSearchInput
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setLimit(WORD_LIST_PAGE)
          }}
          placeholder="단어나 초성으로 찾기 (예: 가족, ㄱㅈ)"
          aria-label="단어 검색"
        />
      )}
      {matches.length === 0 ? (
        <WordListNote role="status">“{query.trim()}”에 해당하는 단어가 없어요</WordListNote>
      ) : (
        <WordListGrid>
          {shown.map((item) => (
            <WordListChip key={item.id} onClick={() => onPick(item.label)}>
              {item.label}
            </WordListChip>
          ))}
        </WordListGrid>
      )}
      {matches.length > shown.length && (
        <>
          <WordListNote>
            {matches.length.toLocaleString()}개 중 {shown.length.toLocaleString()}개 표시
          </WordListNote>
          <Button type="button" $variant="secondary" onClick={() => setLimit((n) => n + WORD_LIST_PAGE * 2)}>
            더 보기
          </Button>
        </>
      )}
    </>
  )
}

export default function Learn() {
  useStudyTimer()
  const { ref: stageWrapRef, height: stageHeight } = useStageHeight()
  const { videoRef, isActive, error, start } = useWebcam()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { landmarks, handedness, isModelLoading, modelError } = useHandTracking(
    videoRef,
    canvasRef,
    isActive,
  )
  const { references, isLoading: isReferencesLoading, failed: referencesFailed, retry: retryReferences } = useSignReferences()
  const [searchParams] = useSearchParams()

  // 대분류(topic) → 소분류(subtopic) breakdown. A topic with only one
  // subtopic (small categories where subtopic === topic, see
  // classify_word_topics.py) has no useful drill-down step, so it's flagged
  // via subtopics.length <= 1 and skipped straight to the word list.
  const wordTopics = useMemo(() => {
    const byTopic = new Map<string, { all: Set<string>; subtopics: Map<string, Set<string>> }>()
    for (const r of references) {
      if (r.category !== 'word') continue
      const topic = r.topic ?? '기타'
      const subtopic = r.subtopic ?? topic
      if (!byTopic.has(topic)) byTopic.set(topic, { all: new Set(), subtopics: new Map() })
      const entry = byTopic.get(topic)!
      entry.all.add(r.label)
      if (!entry.subtopics.has(subtopic)) entry.subtopics.set(subtopic, new Set())
      entry.subtopics.get(subtopic)!.add(r.label)
    }
    return Array.from(byTopic.entries())
      .map(([topic, { all, subtopics }]) => ({
        topic,
        count: all.size,
        subtopics: Array.from(subtopics.entries())
          .map(([subtopic, labels]) => ({ subtopic, count: labels.size }))
          .sort((a, b) => b.count - a.count),
      }))
      .sort((a, b) => b.count - a.count)
  }, [references])

  const wordLabelCount = useMemo(() => {
    const labels = new Set<string>()
    for (const r of references) {
      if (r.category === 'word') labels.add(r.label)
    }
    return labels.size
  }, [references])

  // Live mastery counts for the intro tiles, so the launcher reflects real
  // progress instead of being three static icon buttons. Deliberately NOT
  // memoized: progressStore is plain localStorage, not reactive state, so a
  // memo keyed on `references` would go stale the moment the learner
  // masters something and taps "처음으로" back to this screen without a
  // full reload. Reading it fresh on every render of the intro screen (the
  // only place this is called) keeps it honest at negligible cost.
  const introMastery = () => {
    const data = loadProgress()
    return {
      number: `${masteredCount(data, 'number')}/${NUMBER_CURRICULUM.length}`,
      letter: `${masteredCount(data, 'consonant') + masteredCount(data, 'vowel')}/${LETTER_CURRICULUM.length}`,
      word: `${masteredCount(data, 'word')}/${wordLabelCount}`,
    }
  }

  // null = the very first landing screen (choose 지숫자/지문자/단어, no
  // category content shown yet). Once a tab is picked it's never null again
  // for that visit — switchTab lets you swap between the three afterwards.
  const [tab, setTab] = useState<LearnTab | null>(null)
  const [wordTopic, setWordTopic] = useState<string | null>(null)
  const [wordSubtopic, setWordSubtopic] = useState<string | null>(null)
  // 지문자 only: split into 자음/모음 before showing that group's item list.
  const [letterGroup, setLetterGroup] = useState<'consonant' | 'vowel' | 'all' | null>(null)
  // Every tab shows a LIST of its items before the single-item practice
  // screen — `started` gates that final step, for number/letter/word alike.
  const [started, setStarted] = useState(false)
  const [index, setIndex] = useState(0)

  const wordCurriculum = useMemo<CurriculumItem[]>(() => {
    if (wordTopic === null || wordSubtopic === null) return []
    const labels = Array.from(
      new Set(
        references
          .filter((r) => {
            if (r.category !== 'word') return false
            if (wordTopic === 'all') return true
            if ((r.topic ?? '기타') !== wordTopic) return false
            if (wordSubtopic === 'all') return true
            return (r.subtopic ?? r.topic ?? '기타') === wordSubtopic
          })
          .map((r) => r.label),
      ),
    )
    labels.sort(koCollator.compare)
    return labels.map((label) => ({ id: `word-${label}`, label, category: 'word' as const }))
  }, [references, wordTopic, wordSubtopic])

  const letterCurriculum = useMemo(
    () =>
      letterGroup && letterGroup !== 'all'
        ? LETTER_CURRICULUM.filter((item) => item.category === letterGroup)
        : LETTER_CURRICULUM,
    [letterGroup],
  )

  const curriculum: CurriculumItem[] =
    tab === 'number' ? NUMBER_CURRICULUM : tab === 'letter' ? letterCurriculum : wordCurriculum
  const currentItem = curriculum[index]
  const showingWordPicker = tab === 'word' && wordTopic === null
  const showingSubtopicPicker = tab === 'word' && wordTopic !== null && wordTopic !== 'all' && wordSubtopic === null
  const showingWordListPicker = tab === 'word' && wordTopic !== null && wordSubtopic !== null && !started
  const showingLetterGroupPicker = tab === 'letter' && letterGroup === null
  const showingItemListPicker =
    (tab === 'number' || (tab === 'letter' && letterGroup !== null)) && !started

  const switchTab = (nextTab: LearnTab) => {
    setTab(nextTab)
    setIndex(0)
    setStarted(false)
    if (nextTab === 'word') {
      setWordTopic(null)
      setWordSubtopic(null)
    }
    if (nextTab === 'letter') setLetterGroup(null)
  }

  const chooseLetterGroup = (group: 'consonant' | 'vowel' | 'all') => {
    setLetterGroup(group)
    setStarted(false)
    setIndex(0)
  }

  const backToLetterGroups = () => {
    setLetterGroup(null)
    setStarted(false)
    setIndex(0)
  }

  const backToStart = () => {
    setTab(null)
    setWordTopic(null)
    setWordSubtopic(null)
    setLetterGroup(null)
    setStarted(false)
    setIndex(0)
  }

  const chooseTopic = (topic: string) => {
    setIndex(0)
    setStarted(false)
    if (topic === 'all') {
      setWordTopic('all')
      setWordSubtopic('all')
      return
    }
    setWordTopic(topic)
    const entry = wordTopics.find((t) => t.topic === topic)
    // A topic with only one subtopic has nothing to drill into — go
    // straight to its word list instead of showing a single-card screen.
    setWordSubtopic(!entry || entry.subtopics.length <= 1 ? 'all' : null)
  }

  const chooseSubtopic = (subtopic: string) => {
    setWordSubtopic(subtopic)
    setStarted(false)
    setIndex(0)
  }

  const chooseWord = (label: string) => {
    const foundIndex = wordCurriculum.findIndex((item) => item.label === label)
    setIndex(foundIndex >= 0 ? foundIndex : 0)
    setStarted(true)
  }

  const chooseItem = (label: string) => {
    const list = tab === 'number' ? NUMBER_CURRICULUM : letterCurriculum
    const foundIndex = list.findIndex((item) => item.label === label)
    setIndex(foundIndex >= 0 ? foundIndex : 0)
    setStarted(true)
  }

  const backToTopics = () => {
    setWordTopic(null)
    setWordSubtopic(null)
    setStarted(false)
    setIndex(0)
  }

  const backToSubtopics = () => {
    setWordSubtopic(null)
    setStarted(false)
    setIndex(0)
  }

  const backToWordList = () => setStarted(false)
  const backToItemList = () => setStarted(false)

  // Lets other screens (the level-path node map) deep-link straight past
  // the intro screen into a specific tab/topic via ?tab=&topic=, landing on
  // that item-list screen (not started=true — the list-before-practice gate
  // still applies here same as a normal click-through would).
  useEffect(() => {
    if (isReferencesLoading || tab !== null) return
    const tabParam = searchParams.get('tab')
    if (tabParam === 'number') {
      setTab('number')
    } else if (tabParam === 'letter') {
      setTab('letter')
      setLetterGroup('all')
    } else if (tabParam === 'word') {
      setTab('word')
      const topicParam = searchParams.get('topic')
      if (topicParam) {
        chooseTopic(topicParam)
      } else {
        setWordTopic('all')
        setWordSubtopic('all')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReferencesLoading, searchParams, tab])

  const targets = useMemo(
    () =>
      currentItem
        ? references.filter((r) => r.category === currentItem.category && r.label === currentItem.label)
        : [],
    [references, currentItem],
  )
  const { score, isMatch, hasHand } = useSignMatch(landmarks, targets)

  const hasReference = targets.length > 0
  const isWordTab = tab === 'word'
  // Prefer whichever sibling entry (across signer chunks) actually has real
  // motion — a word can have several REAL01/REAL02/... entries sharing a
  // label, and blindly taking the first one risks picking a near-static
  // reference when a healthy sibling exists. See build-word-references.mjs's
  // `motion` field.
  const nonMirrorWordTargets = targets.filter((t) => !t.id.endsWith('-mirror'))
  const animationSignId =
    isWordTab && hasReference
      ? nonMirrorWordTargets.reduce(
          (best, t) => ((t.motion ?? 0) > (best.motion ?? 0) ? t : best),
          nonMirrorWordTargets[0] ?? targets[0],
        )?.id
      : undefined

  // Words carry real motion, so a single averaged pose can't verify them —
  // record a short attempt and compare its whole path via DTW instead.
  const scoringReferences = useWordScoringReferences(isWordTab ? pickScoringReferenceIds(targets) : [])
  const motion = useMotionRecorder(landmarks, videoRef)
  const [attempt, setAttempt] = useState<{ score: number; isMatch: boolean } | null>(null)
  // Distinct from `attempt`: this fires when scoring couldn't happen at all
  // (recording too short, or — the case that actually bites in practice —
  // this word's reference motion data itself is too short/broken, see the
  // AIHub annotation-quality gap noted elsewhere). Without this, stopping
  // the recording just silently did nothing and the learner had no idea why.
  const [attemptError, setAttemptError] = useState<string | null>(null)

  useEffect(() => {
    setAttempt(null)
    setAttemptError(null)
    motion.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentItem?.id])

  const toggleRecording = () => {
    if (motion.isRecording) {
      motion.stop()
      if (motion.sequence.length < 5) {
        setAttemptError('녹화 시간이 너무 짧아요. 동작을 하면서 좀 더 길게 녹화해보세요.')
      } else if (scoringReferences === null) {
        setAttemptError('채점용 동작 데이터를 불러오는 중이에요. 잠시 후 다시 시도해보세요.')
      } else if (scoringReferences.length === 0) {
        setAttemptError('이 단어는 채점용 동작 데이터가 부족해요. 다른 단어로 시도해보세요.')
      } else {
        // Trims the button-press dead frames and keeps the best score across
        // all signers' references — see scoreAgainstReferences in dtw.ts.
        const s = scoreAgainstReferences(motion.sequence, scoringReferences)
        const matched = s >= WORD_MATCH_THRESHOLD
        setAttempt({ score: s, isMatch: matched })
        setAttemptError(null)
        if (matched && currentItem) markMastered(currentItem.category, currentItem.label)
      }
    } else {
      setAttempt(null)
      setAttemptError(null)
      motion.start()
    }
  }

  const staticStatus = !hasHand || !hasReference ? 'idle' : isMatch ? 'correct' : 'incorrect'
  const wordStatus = attempt ? (attempt.isMatch ? 'correct' : 'incorrect') : 'idle'
  const status = isWordTab ? wordStatus : staticStatus

  // Static (지숫자/지문자) matching runs every frame — mark mastered once per
  // item the first time it goes correct, instead of spamming localStorage.
  const masteredRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (isWordTab || !currentItem || !isMatch) return
    const key = `${currentItem.category}:${currentItem.label}`
    if (masteredRef.current.has(key)) return
    masteredRef.current.add(key)
    markMastered(currentItem.category, currentItem.label)
  }, [isWordTab, currentItem, isMatch])

  const [inWordList, setInWordList] = useState(false)
  useEffect(() => {
    setInWordList(isWordTab && !!currentItem ? isInWordList(currentItem.label) : false)
  }, [isWordTab, currentItem])

  const handleToggleWordList = () => {
    if (!currentItem) return
    const { added } = toggleWordListEntry(currentItem.label)
    setInWordList(added)
  }

  const goPrev = () => setIndex((i) => (i - 1 + curriculum.length) % Math.max(curriculum.length, 1))
  const goNext = () => setIndex((i) => (i + 1) % Math.max(curriculum.length, 1))

  if (tab === null) {
    const mastery = introMastery()
    return (
      <>
        <IntroHead>
          <IntroTitle>무엇을 배워볼까요?</IntroTitle>
          <IntroSubtitle>배우고 싶은 종류를 골라 주세요.</IntroSubtitle>
        </IntroHead>
        <IntroGrid>
          {LEARN_TABS.map((t) => (
            <IntroCard key={t.key} onClick={() => switchTab(t.key)}>
              <IntroIcon>
                <PixelGlyph kind={topicGlyphKind(`intro:${t.key}`)} />
              </IntroIcon>
              <IntroLabel>{t.label}</IntroLabel>
              <IntroProgress>{mastery[t.key]} 완료</IntroProgress>
            </IntroCard>
          ))}
        </IntroGrid>
      </>
    )
  }

  return (
    <>
      <TabBar>
        <BackButton onClick={backToStart}>← 처음으로</BackButton>
        {LEARN_TABS.map((t) => (
          <TabButton key={t.key} $active={tab === t.key} aria-pressed={tab === t.key} onClick={() => switchTab(t.key)}>
            {t.label}
          </TabButton>
        ))}
      </TabBar>

      {tab === 'word' && referencesFailed ? (
        <LoadFailed onRetry={retryReferences} />
      ) : showingWordPicker ? (
        <TopicGrid>
          <TopicCard onClick={() => chooseTopic('all')}>
            <TopicIcon>
              <PixelGlyph kind={topicGlyphKind('전체')} />
            </TopicIcon>
            <div>
              <TopicName>전체 단어</TopicName>
            </div>
          </TopicCard>
          {wordTopics.map((t) => (
            <TopicCard key={t.topic} onClick={() => chooseTopic(t.topic)}>
              <TopicIcon>
                <PixelGlyph kind={topicGlyphKind(t.topic)} />
              </TopicIcon>
              <div>
                <TopicName>{t.topic}</TopicName>
              </div>
            </TopicCard>
          ))}
        </TopicGrid>
      ) : showingSubtopicPicker ? (
        <>
          <BackRow onClick={backToTopics}>
            ← 대분류 변경
            <CurrentTopicLabel>{wordTopic}</CurrentTopicLabel>
          </BackRow>
          <TopicGrid>
            <TopicCard onClick={() => chooseSubtopic('all')}>
              <TopicIcon>
                <PixelGlyph kind={topicGlyphKind(wordTopic ?? '')} />
              </TopicIcon>
              <div>
                <TopicName>전체 {wordTopic}</TopicName>
              </div>
            </TopicCard>
            {wordTopics
              .find((t) => t.topic === wordTopic)
              ?.subtopics.map((s) => (
                <TopicCard key={s.subtopic} onClick={() => chooseSubtopic(s.subtopic)}>
                  <TopicIcon>
                    <PixelGlyph kind={TOPIC_ICON_KIND[s.subtopic] ?? topicGlyphKind(wordTopic ?? '')} />
                  </TopicIcon>
                  <div>
                    <TopicName>{s.subtopic}</TopicName>
                  </div>
                </TopicCard>
              ))}
          </TopicGrid>
        </>
      ) : showingLetterGroupPicker ? (
        <TopicGrid>
          <TopicCard onClick={() => chooseLetterGroup('consonant')}>
            <TopicIcon>
              <PixelGlyph kind="handFist" />
            </TopicIcon>
            <div>
              <TopicName>자음</TopicName>
            </div>
          </TopicCard>
          <TopicCard onClick={() => chooseLetterGroup('vowel')}>
            <TopicIcon>
              <PixelGlyph kind="handOpen" />
            </TopicIcon>
            <div>
              <TopicName>모음</TopicName>
            </div>
          </TopicCard>
        </TopicGrid>
      ) : showingItemListPicker ? (
        <>
          {tab === 'letter' && (
            <BackRow onClick={backToLetterGroups}>
              ← 자음/모음 변경
              <CurrentTopicLabel>{letterGroup === 'consonant' ? '자음' : '모음'}</CurrentTopicLabel>
            </BackRow>
          )}
          <WordListGrid>
            {(tab === 'number' ? NUMBER_CURRICULUM : letterCurriculum).map((item) => (
              <WordListChip key={item.id} onClick={() => chooseItem(item.label)}>
                {item.label}
              </WordListChip>
            ))}
          </WordListGrid>
        </>
      ) : showingWordListPicker ? (
        <>
          <BackRow
            onClick={
              wordTopic !== 'all' && (wordTopics.find((t) => t.topic === wordTopic)?.subtopics.length ?? 0) > 1
                ? backToSubtopics
                : backToTopics
            }
          >
            ← 카테고리 변경
            <CurrentTopicLabel>
              {wordTopic === 'all'
                ? '전체 단어'
                : wordSubtopic && wordSubtopic !== 'all' && wordSubtopic !== wordTopic
                  ? `${wordTopic} > ${wordSubtopic}`
                  : wordTopic}
            </CurrentTopicLabel>
          </BackRow>
          <WordListPicker
            key={`${wordTopic}|${wordSubtopic}`}
            items={wordCurriculum}
            onPick={chooseWord}
          />
        </>
      ) : (
        <PracticeScreenWrap ref={stageWrapRef} $height={stageHeight}>
          {tab === 'word' ? (
            <BackRow onClick={backToWordList}>
              ← 단어 목록으로
              <CurrentTopicLabel>
                {wordTopic === 'all'
                  ? '전체 단어'
                  : wordSubtopic && wordSubtopic !== 'all' && wordSubtopic !== wordTopic
                    ? `${wordTopic} > ${wordSubtopic}`
                    : wordTopic}
              </CurrentTopicLabel>
            </BackRow>
          ) : (
            <BackRow onClick={backToItemList}>← 목록으로</BackRow>
          )}

          <WordHeader>
            <WordTitle>"{currentItem?.label ?? '...'}"</WordTitle>
          </WordHeader>
          <HeaderProgressTrack>
            <HeaderProgressFill $pct={curriculum.length > 0 ? ((index + 1) / curriculum.length) * 100 : 0} />
          </HeaderProgressTrack>

          <StagePop>
          <PracticeStage
            equalWidth
            cameraLabel="내 카메라"
            guideLabel="가이드 영상"
            camera={
              <CameraBox $status={isActive ? status : 'idle'}>
                {isActive && <LiveBadge>● LIVE</LiveBadge>}
                {isActive && (
                  <ModelBadge>
                    {isModelLoading
                      ? '모델 로딩 중...'
                      : modelError
                        ? modelError
                        : landmarks.length > 0
                          ? `손 ${landmarks.length}개 인식됨 (${handedness.join(', ')})`
                          : '손을 카메라에 보여주세요'}
                  </ModelBadge>
                )}
                {isActive && !isModelLoading && isWordTab && attempt?.isMatch && (
                  <MatchCelebration score={attempt.score} />
                )}
                {isActive && !isModelLoading && isWordTab && attempt && !attempt.isMatch && (
                  <MatchMiss score={attempt.score} />
                )}
                {isActive && !isModelLoading && !(isWordTab && attempt) && (
                  <ScoreBadge $status={status}>
                    {isWordTab
                      ? !hasReference
                        ? '레퍼런스 없음'
                        : motion.isRecording
                          ? `녹화 중... (${motion.sequence.length}프레임)`
                          : attemptError
                            ? attemptError
                            : '녹화 버튼을 눌러 시작'
                      : !hasReference
                        ? '레퍼런스 없음'
                        : !hasHand
                          ? '대기 중'
                          : `일치도 ${score}%`}
                  </ScoreBadge>
                )}
                <Video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ display: isActive ? 'block' : 'none' }}
                />
                <LandmarkCanvas ref={canvasRef} />
                {!isActive && <Placeholder>{error ?? '카메라를 시작해 학습을 시작하세요'}</Placeholder>}
              </CameraBox>
            }
            guide={
              animationSignId ? (
                <SignAnimationPlayer signId={animationSignId} label={currentItem?.label ?? ''} />
              ) : hasReference && targets[0] ? (
                <StaticHandGuide vector={targets[0].vector} label={currentItem?.label ?? ''} />
              ) : (
                <Card>
                  <p style={{ color: '#6B7290', fontSize: 13 }}>
                    {isReferencesLoading
                      ? '수어 레퍼런스 데이터를 불러오는 중입니다...'
                      : currentItem
                        ? `"${currentItem.label}" 레퍼런스가 아직 없습니다. /dev/capture 에서 ID "${curriculumId(currentItem.category, currentItem.label)}"로 녹화해 추가하세요.`
                        : ''}
                  </p>
                </Card>
              )
            }
          />
          </StagePop>

          <ActionArea>
            <HintList>
              <li>손이 카메라 중앙에 오도록 위치를 맞추세요</li>
              {isWordTab ? (
                <>
                  <li>가이드 영상으로 동작을 먼저 확인하세요</li>
                  <li>"동작 녹화 시작"을 누르고 그 동작을 그대로 따라 한 뒤 다시 눌러 채점하세요</li>
                </>
              ) : (
                <li>가이드를 천천히 따라 하며 일치도를 확인하세요</li>
              )}
            </HintList>
            <NavRow>
              <Button onClick={start} disabled={isActive} style={{ flex: 1 }}>
                {isActive ? '학습 중...' : '시작하기'}
              </Button>
              {isWordTab && isActive && (
                <Button
                  $variant={motion.isRecording ? 'accent' : 'secondary'}
                  onClick={toggleRecording}
                  disabled={!hasReference}
                  style={{ flex: 1 }}
                >
                  {motion.isRecording ? `녹화 중지 & 채점 (${motion.sequence.length})` : '동작 녹화 시작'}
                </Button>
              )}
            </NavRow>
            {isWordTab && currentItem && (
              <NavRow>
                <Button $variant={inWordList ? 'accent' : 'secondary'} style={{ flex: 1 }} onClick={handleToggleWordList}>
                  {inWordList ? '★ 내 단어장에 있음' : '☆ 내 단어장에 추가'}
                </Button>
              </NavRow>
            )}
            <NavRow style={{ marginBottom: 0 }}>
              <Button $variant="secondary" style={{ flex: 1 }} onClick={goPrev}>
                ← 이전
              </Button>
              <Button style={{ flex: 2 }} onClick={goNext}>
                넘어가기 →
              </Button>
            </NavRow>
          </ActionArea>
        </PracticeScreenWrap>
      )}
    </>
  )
}
