import { useEffect, useMemo, useState } from 'react'
import styled from 'styled-components'
import { useSearchParams } from 'react-router-dom'
import { Card } from '../components/ui/Card'
import { SignAnimationPlayer } from '../components/learn/SignAnimationPlayer'
import { useSignReferences } from '../hooks/useSignReferences'
import { PixelGlyph, topicGlyphKind } from '../components/brand/PixelTopicIcon'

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
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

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

export default function Dictionary() {
  const { references, isLoading } = useSignReferences()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '')
  const [topic, setTopic] = useState('all')
  const [selected, setSelected] = useState<string | null>(null)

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
    const counts = new Map<string, number>()
    for (const t of labelTopic.values()) counts.set(t, (counts.get(t) ?? 0) + 1)
    return Array.from(counts.entries())
      .map(([t, count]) => ({ topic: t, count }))
      .sort((a, b) => b.count - a.count)
  }, [labelTopic])

  const allLabels = useMemo(
    () => Array.from(labelTopic.keys()).sort((a, b) => a.localeCompare(b, 'ko')),
    [labelTopic],
  )

  const filtered = useMemo(() => {
    const q = query.trim()
    return allLabels.filter((label) => {
      if (topic !== 'all' && labelTopic.get(label) !== topic) return false
      if (q && !label.includes(q)) return false
      return true
    })
  }, [allLabels, labelTopic, topic, query])

  const visible = filtered.slice(0, MAX_RESULTS)

  const selectedTargets = useMemo(
    () => (selected ? wordRefs.filter((r) => r.label === selected) : []),
    [wordRefs, selected],
  )
  const selectedSignId =
    selectedTargets.find((t) => !t.id.endsWith('-mirror'))?.id ?? selectedTargets[0]?.id

  return (
    <>
      <Title>수어 사전</Title>
      <Subtitle>로그인 없이도 궁금한 단어를 검색해서 수어 동작을 바로 확인할 수 있어요.</Subtitle>

      <SearchInput
        type="text"
        placeholder="단어를 입력하세요 (예: 가족, 감사)"
        value={query}
        onChange={(e) => handleQueryChange(e.target.value)}
        autoFocus={!!searchParams.get('q')}
      />

      <ChipRow>
        <Chip $active={topic === 'all'} onClick={() => setTopic('all')}>
          <ChipIcon>
            <PixelGlyph kind={topicGlyphKind('전체')} />
          </ChipIcon>
          전체
        </Chip>
        {topics.map((t) => (
          <Chip key={t.topic} $active={topic === t.topic} onClick={() => setTopic(t.topic)}>
            <ChipIcon>
              <PixelGlyph kind={topicGlyphKind(t.topic)} />
            </ChipIcon>
            {t.topic} {t.count}
          </Chip>
        ))}
      </ChipRow>

      {isLoading ? (
        <Placeholder>단어 데이터를 불러오는 중...</Placeholder>
      ) : filtered.length === 0 ? (
        <Placeholder>&ldquo;{query}&rdquo;에 해당하는 단어를 찾지 못했어요.</Placeholder>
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

      {selected && selectedSignId && (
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
    </>
  )
}
