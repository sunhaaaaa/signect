import { useEffect, useMemo, useRef, useState } from 'react'
import styled from 'styled-components'
import { useSearchParams } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { LoadFailed } from '../components/ui/LoadFailed'
import { SignAnimationPlayer } from '../components/learn/SignAnimationPlayer'
import { useSignReferences } from '../hooks/useSignReferences'
import { searchLabels } from '../lib/search'
import { PixelGlyph, topicGlyphKind } from '../components/brand/PixelTopicIcon'
import { koCollator } from '../lib/collator'

const MAX_RESULTS = 60

const Title = styled.h1`
  font-size: ${({ theme }) => theme.fontSize.title};
  margin: 0 0 ${({ theme }) => theme.space.xs};
  color: ${({ theme }) => theme.colors.primaryDark};
`

const Subtitle = styled.p`
  margin: 0 0 ${({ theme }) => theme.space.lg};
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
`

const SearchInput = styled.input`
  width: 100%;
  padding: ${({ theme }) => theme.space.md} ${({ theme }) => theme.space.lg};
  margin-bottom: ${({ theme }) => theme.space.md};
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition: box-shadow 0.2s ease;

  &::placeholder {
    color: ${({ theme }) => theme.colors.textMuted};
  }

  &:focus {
    outline: none;
    box-shadow: ${({ theme }) => theme.shadow.glowPrimary};
  }
`

const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space.sm};
  margin-bottom: ${({ theme }) => theme.space.lg};

  /* 19 topic chips wrapped to 7 rows and pushed the results off the first
     screen; on phones they become one swipeable row instead. */
  @media (max-width: 480px) {
    flex-wrap: nowrap;
    overflow-x: auto;
    margin-left: -${({ theme }) => theme.space.md};
    margin-right: -${({ theme }) => theme.space.md};
    padding: 6px ${({ theme }) => theme.space.md} 8px;
    margin-bottom: ${({ theme }) => theme.space.sm};
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
`

const Chip = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.xs};
  padding: ${({ theme }) => theme.space.sm} ${({ theme }) => theme.space.md};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.caption};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme, $active }) => ($active ? theme.colors.gold : theme.colors.surface)};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  white-space: nowrap;
  flex-shrink: 0;
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  @media (max-width: 480px) {
    min-height: 44px;
  }

  &:active {
    transform: scale(0.94);
  }
`

const ChipIcon = styled.span`
  display: inline-flex;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
`

const ResultsMeta = styled.p`
  font-size: ${({ theme }) => theme.fontSize.label};
  color: ${({ theme }) => theme.colors.textMuted};
  margin: 0 0 ${({ theme }) => theme.space.sm};
`

const ResultsGrid = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space.sm};
  margin-bottom: ${({ theme }) => theme.space.xl};
`

const WordChip = styled.button<{ $active: boolean }>`
  padding: ${({ theme }) => theme.space.sm} ${({ theme }) => theme.space.md};
  font-family: ${({ theme }) => theme.fonts.body};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.body};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme, $active }) => ($active ? theme.colors.primary : theme.colors.surface)};
  color: ${({ theme, $active }) => ($active ? '#fff' : theme.colors.text)};
  box-shadow: ${({ theme, $active }) => ($active ? theme.shadow.glowPrimary : theme.shadow.cardSm)};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease;

  @media (max-width: 480px) {
    min-height: 44px;
  }

  &:active {
    transform: scale(0.94);
  }
`

const PreviewHead = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${({ theme }) => theme.space.sm};
  margin-bottom: 4px;
`

const PreviewWord = styled.h2`
  font-size: ${({ theme }) => theme.fontSize.title};
  margin: 0;
  color: ${({ theme }) => theme.colors.primaryDark};
`

const PreviewTopic = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: ${({ theme }) => theme.fontSize.label};
  color: ${({ theme }) => theme.colors.textMuted};
`

const Placeholder = styled.p`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSize.body};
  text-align: center;
  padding: ${({ theme }) => theme.space.lg} 0;
`

const EmptyState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.space.xs};
  padding: ${({ theme }) => theme.space.xl} ${({ theme }) => theme.space.md};
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  text-align: center;
`

const EmptyTitle = styled.p`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
  font-weight: 800;
  color: ${({ theme }) => theme.colors.text};
  overflow-wrap: anywhere;
`

const EmptyHint = styled.p`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.textMuted};
`

const EmptyReset = styled.button`
  margin-top: ${({ theme }) => theme.space.sm};
  min-height: 44px;
  padding: 0 ${({ theme }) => theme.space.lg};
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.label};
  font-weight: 800;
  background: ${({ theme }) => theme.colors.gold};
  color: ${({ theme }) => theme.colors.text};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.94);
  }
`

// "차라락" split: browsing content narrows into a left column and the sign
// preview slides in from the right, driven by animating grid-template-columns
// itself (not a transform overlay) so the search bar/chips/results actually
// reflow narrower as they slide — a snappy spring easing, not a linear fade.
// Falls back to plain stacking below a width where two columns would cramp.
const SplitLayout = styled.div<{ $split: boolean }>`
  display: grid;
  grid-template-columns: ${({ $split }) => ($split ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr) 0fr')};
  gap: ${({ $split, theme }) => ($split ? theme.space.xl : '0px')};
  align-items: start;
  transition: grid-template-columns 0.45s cubic-bezier(0.22, 1, 0.36, 1), gap 0.45s cubic-bezier(0.22, 1, 0.36, 1);

  @media (max-width: 860px) {
    display: block;
  }
`

const BrowsePane = styled.div`
  min-width: 0;
`

const PreviewPane = styled.div<{ $split: boolean }>`
  min-width: 0;
  overflow: hidden;
  opacity: ${({ $split }) => ($split ? 1 : 0)};
  transform: translateX(${({ $split }) => ($split ? '0' : '28px')});
  transition:
    opacity 0.35s ease ${({ $split }) => ($split ? '0.12s' : '0s')},
    transform 0.4s cubic-bezier(0.22, 1, 0.36, 1) ${({ $split }) => ($split ? '0.12s' : '0s')};

  @media (max-width: 860px) {
    opacity: 1;
    transform: none;
    margin-top: ${({ theme }) => theme.space.lg};
    scroll-margin-top: ${({ theme }) => theme.space.md};
  }
`

export default function Dictionary() {
  const { references, isLoading, failed, retry } = useSignReferences()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '')
  const [topic, setTopic] = useState('all')
  const [selected, setSelected] = useState<string | null>(null)
  const previewRef = useRef<HTMLDivElement | null>(null)

  // Below the split-view breakpoint the preview renders stacked under the
  // full (up to MAX_RESULTS) word grid — picking a word near the top of a
  // long list leaves the preview off-screen below the fold with no visual
  // cue it appeared at all. `block: 'nearest'` makes this a no-op on the
  // side-by-side desktop layout, where the preview is already in view.
  useEffect(() => {
    if (!selected) return
    // Stacked layout: 'nearest' ran before the sign canvas had its height,
    // saw the (still short) pane as fully visible and never scrolled, leaving
    // the new preview cut off at the fold. Align its top instead.
    const stacked = window.matchMedia('(max-width: 860px)').matches
    previewRef.current?.scrollIntoView({ behavior: 'smooth', block: stacked ? 'start' : 'nearest' })
  }, [selected])

  // Re-sync from the URL when it changes without a matching local keystroke —
  // e.g. a link elsewhere in the app (MyPage's review-word chips, a future
  // "search this word" action) navigates to /dictionary?q=X while this page
  // is already mounted. React Router doesn't remount on a same-route query
  // change, so without this the search box would silently keep showing
  // whatever was typed before, ignoring the new q. A no-op while the user is
  // just typing, since handleQueryChange keeps searchParams in lockstep.
  useEffect(() => {
    const q = searchParams.get('q') ?? ''
    setQuery((prev) => (prev === q ? prev : q))
  }, [searchParams])

  const handleQueryChange = (value: string) => {
    setQuery(value)
    setSearchParams(value ? { q: value } : {}, { replace: true })
  }

  const wordRefs = useMemo(() => references.filter((r) => r.category === 'word'), [references])

  const labelTopic = useMemo(() => {
    const map = new Map<string, string>()
    for (const r of wordRefs) {
      if (!map.has(r.label)) map.set(r.label, r.topic ?? '기타')
    }
    return map
  }, [wordRefs])

  const topics = useMemo(() => {
    // Count is still the sort key (busiest topics first) even though the
    // chip itself no longer displays the number.
    const counts = new Map<string, number>()
    for (const t of labelTopic.values()) counts.set(t, (counts.get(t) ?? 0) + 1)
    return Array.from(counts.keys()).sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
  }, [labelTopic])

  const allLabels = useMemo(
    () => Array.from(labelTopic.keys()).sort(koCollator.compare),
    [labelTopic],
  )

  const filtered = useMemo(() => {
    const inTopic = topic === 'all' ? allLabels : allLabels.filter((label) => labelTopic.get(label) === topic)
    // Exact and prefix matches first, and a consonant-only query ("ㄱㅈ") matches by 초성.
    return searchLabels(inTopic, query)
  }, [allLabels, labelTopic, topic, query])

  const visible = filtered.slice(0, MAX_RESULTS)

  const selectedTargets = useMemo(
    () => (selected ? wordRefs.filter((r) => r.label === selected) : []),
    [wordRefs, selected],
  )
  const selectedSignId =
    selectedTargets.find((t) => !t.id.endsWith('-mirror'))?.id ?? selectedTargets[0]?.id

  const isSplit = !!(selected && selectedSignId)

  return (
    <>
      <Title>수어 사전</Title>
      <Subtitle>로그인 없이도 궁금한 단어를 검색해서 수어 동작을 바로 확인할 수 있어요.</Subtitle>

      <SplitLayout $split={isSplit}>
        <BrowsePane>
          <SearchInput
            type="search"
            aria-label="수어 단어 검색"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="단어나 초성을 입력하세요 (예: 가족, ㄱㅈ)"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            autoFocus={!!searchParams.get('q')}
          />

          <ChipRow>
            <Chip $active={topic === 'all'} aria-pressed={topic === 'all'} onClick={() => setTopic('all')}>
              <ChipIcon>
                <PixelGlyph kind={topicGlyphKind('전체')} />
              </ChipIcon>
              전체
            </Chip>
            {topics.map((t) => (
              <Chip key={t} $active={topic === t} aria-pressed={topic === t} onClick={() => setTopic(t)}>
                <ChipIcon>
                  <PixelGlyph kind={topicGlyphKind(t)} />
                </ChipIcon>
                {t}
              </Chip>
            ))}
          </ChipRow>

          {isLoading ? (
            <Placeholder>단어 데이터를 불러오는 중...</Placeholder>
          ) : failed ? (
            <LoadFailed onRetry={retry} />
          ) : filtered.length === 0 ? (
            <EmptyState role="status">
              <EmptyTitle>
                {query.trim() ? <>&ldquo;{query.trim()}&rdquo;에 해당하는 단어를 찾지 못했어요</> : '이 주제에는 아직 단어가 없어요'}
              </EmptyTitle>
              <EmptyHint>철자를 확인하거나 다른 주제를 골라 보세요.</EmptyHint>
              <EmptyReset
                type="button"
                onClick={() => {
                  handleQueryChange('')
                  setTopic('all')
                }}
              >
                검색 초기화
              </EmptyReset>
            </EmptyState>
          ) : (
            <>
              <ResultsMeta>
                {filtered.length}개 검색됨
                {filtered.length > MAX_RESULTS ? ` (상위 ${MAX_RESULTS}개 표시, 검색어를 좁혀보세요)` : ''}
              </ResultsMeta>
              <ResultsGrid>
                {visible.map((label) => (
                  <WordChip key={label} $active={selected === label} onClick={() => setSelected(label)}>
                    {label}
                  </WordChip>
                ))}
              </ResultsGrid>
            </>
          )}
        </BrowsePane>

        <PreviewPane ref={previewRef} $split={isSplit}>
          {isSplit && (
            <Card>
              <PreviewHead>
                <PreviewWord>{selected}</PreviewWord>
                <PreviewTopic>
                  <ChipIcon>
                    <PixelGlyph kind={topicGlyphKind(labelTopic.get(selected) ?? '기타')} />
                  </ChipIcon>
                  {labelTopic.get(selected)}
                </PreviewTopic>
              </PreviewHead>
              <SignAnimationPlayer signId={selectedSignId} label={selected} />
            </Card>
          )}
        </PreviewPane>
      </SplitLayout>
    </>
  )
}
