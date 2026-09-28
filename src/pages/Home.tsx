import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import styled, { keyframes } from 'styled-components'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { PixelMascot } from '../components/brand/PixelMascot'
import { Logo } from '../components/brand/Logo'
import { PixelGlyph, topicGlyphKind } from '../components/brand/PixelTopicIcon'
import { useSignReferences } from '../hooks/useSignReferences'
import { loadProgress, type ProgressData } from '../lib/progressStore'
import { buildLevelPath } from '../lib/levelPath'
import { resolveEquippedItems, resolvedToMascotProps } from '../lib/mascotItems'

const float = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-12px); }
`

const walkBob = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3px); }
`

const Screen = styled.section`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 72vh;
  padding: 48px ${({ theme }) => theme.space.xl} 60px;
  text-align: center;
  overflow: hidden;

  @media (max-width: 480px) {
    padding: 32px ${({ theme }) => theme.space.md} 48px;
  }
`

const Sky = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
`

const Dot = styled.div<{
  $size: number
  $color: string
  $top?: string
  $left?: string
  $right?: string
  $bottom?: string
  $delay?: string
}>`
  position: absolute;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  border-radius: 50%;
  background: ${({ $color }) => $color};
  top: ${({ $top }) => $top ?? 'auto'};
  left: ${({ $left }) => $left ?? 'auto'};
  right: ${({ $right }) => $right ?? 'auto'};
  bottom: ${({ $bottom }) => $bottom ?? 'auto'};
  animation: ${float} 3.6s ease-in-out infinite;
  animation-delay: ${({ $delay }) => $delay ?? '0s'};
  opacity: 0.55;

  @media (max-width: 640px) {
    display: none;
  }
`

const RoamLayer = styled.div`
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
`

const RoamWrap = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  will-change: transform;
`

const RoamBob = styled.div<{ $flip: boolean }>`
  animation: ${walkBob} 0.5s ease-in-out infinite;
  transform: ${({ $flip }) => ($flip ? 'scaleX(-1)' : 'none')};
`

const Content = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
`

const HeroLogo = styled.div`
  margin-bottom: 12px;

  @media (max-width: 480px) {
    transform: scale(0.82);
  }
`

const Tagline = styled.p`
  font-size: ${({ theme }) => theme.fontSize.bodyLg};
  font-weight: 700;
  color: ${({ theme }) => theme.colors.textMuted};
  margin: 0 0 32px;
`

const Actions = styled.div`
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
`

const SearchForm = styled.form`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  max-width: 420px;
  margin: 0 0 ${({ theme }) => theme.space.lg};
  padding: 6px 8px 6px 18px;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
`

const SearchIcon = styled.span`
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2.2px solid ${({ theme }) => theme.colors.textMuted};
  position: relative;

  &::after {
    content: '';
    position: absolute;
    width: 7px;
    height: 2.2px;
    background: ${({ theme }) => theme.colors.textMuted};
    border-radius: 2px;
    right: -6px;
    bottom: -1px;
    transform: rotate(45deg);
  }
`

const SearchInput = styled.input`
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  padding: 10px 0;
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.text};

  &::placeholder {
    color: ${({ theme }) => theme.colors.textMuted};
  }

  &:focus {
    outline: none;
  }
`

const SearchButton = styled.button`
  flex-shrink: 0;
  padding: 10px 18px;
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 800;
  font-size: ${({ theme }) => theme.fontSize.label};
  background: ${({ theme }) => theme.colors.gold};
  color: ${({ theme }) => theme.colors.text};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.94);
  }
`

// Second layer of real page content below the hero — previously Home was a
// single vertically-centered splash block locked to the viewport with
// nowhere to go; this gives the page an actual next step beyond "type into
// the search box," landing straight in Learn via its existing ?tab= deep link.
// Real top padding here (not just relying on Screen's own bottom padding)
// because the roaming mascot ignores that padding — it walks to RoamLayer's
// absolute bottom edge, which equals Screen's bottom edge, right where this
// section starts. Without its own gap, short viewports crowd the mascot
// against this title with no breathing room.
const QuickStartSection = styled.section`
  max-width: 1120px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.space.xl} ${({ theme }) => theme.space.xl} ${({ theme }) => theme.space.xxl};

  @media (max-width: 480px) {
    padding: ${({ theme }) => theme.space.lg} ${({ theme }) => theme.space.md} ${({ theme }) => theme.space.xl};
  }
`

const QuickStartTitle = styled.h2`
  font-size: ${({ theme }) => theme.fontSize.title};
  margin: 0 0 ${({ theme }) => theme.space.md};
  color: ${({ theme }) => theme.colors.text};
`

const QuickStartGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: ${({ theme }) => theme.space.md};
`

const QuickStartCard = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: ${({ theme }) => theme.space.sm};
  padding: ${({ theme }) => theme.space.lg} ${({ theme }) => theme.space.sm};
  border: none;
  border-radius: ${({ theme }) => theme.radius.lg};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease;

  &:active {
    transform: scale(0.96);
    box-shadow: ${({ theme }) => theme.shadow.card};
  }
`

const QuickStartIcon = styled.span<{ $tone: 'primary' | 'accent' | 'gold' }>`
  width: 48px;
  height: 48px;
  border-radius: ${({ theme }) => theme.radius.md};
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${({ theme, $tone }) =>
    $tone === 'primary' ? theme.colors.primarySoft : $tone === 'accent' ? theme.colors.accentSoft : theme.colors.goldSoft};
  color: ${({ theme, $tone }) =>
    $tone === 'primary' ? theme.colors.primaryDark : $tone === 'accent' ? theme.colors.accentDark : theme.colors.goldDark};
`

const QuickStartLabel = styled.span`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.text};

  @media (max-width: 480px) {
    font-size: ${({ theme }) => theme.fontSize.label};
  }
`

const QUICK_START_ITEMS = [
  { tab: 'number', label: '지숫자', tone: 'primary' as const },
  { tab: 'letter', label: '지문자', tone: 'accent' as const },
  { tab: 'word', label: '단어', tone: 'gold' as const },
]

const MASCOT_W = 70
const MASCOT_H = 160
const ROAM_SPEED = 55 // px/sec

export default function Home() {
  const navigate = useNavigate()
  const { references } = useSignReferences()
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [flip, setFlip] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const roamStageRef = useRef<HTMLDivElement>(null)
  const roamWrapRef = useRef<HTMLDivElement>(null)

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim()
    navigate(q ? `/dictionary?q=${encodeURIComponent(q)}` : '/dictionary')
  }

  useEffect(() => {
    setProgress(loadProgress())
  }, [])

  useEffect(() => {
    const stage = roamStageRef.current
    const wrap = roamWrapRef.current
    if (!stage || !wrap) return

    const bounds = () => {
      const w = stage.clientWidth
      const h = stage.clientHeight
      return {
        minX: 0,
        maxX: Math.max(0, w - MASCOT_W),
        groundY: Math.max(0, h - MASCOT_H - 6),
      }
    }

    const pickTarget = () => {
      const b = bounds()
      return {
        x: b.minX + Math.random() * (b.maxX - b.minX),
        y: b.groundY,
      }
    }

    const startBounds = bounds()
    const pos = { x: (startBounds.minX + startBounds.maxX) / 2, y: startBounds.groundY }
    let target = pickTarget()
    setFlip(target.x < pos.x)
    let last = performance.now()
    let raf = 0

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const dx = target.x - pos.x
      const dy = target.y - pos.y
      const dist = Math.hypot(dx, dy)
      if (dist < 4) {
        target = pickTarget()
        setFlip(target.x < pos.x)
      } else {
        const step = Math.min(dist, ROAM_SPEED * dt)
        pos.x += (dx / dist) * step
        pos.y += (dy / dist) * step
      }
      wrap.style.transform = `translate(${pos.x}px, ${pos.y}px)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const level = useMemo(
    () => (progress ? buildLevelPath(references, progress).level : 0),
    [references, progress],
  )
  const mascotProps = resolvedToMascotProps(resolveEquippedItems(progress?.equippedMascotItems, level))

  return (
    <>
      <Screen>
        <Sky>
          <Dot $size={22} $color="#BFE0FF" $top="6%" $left="8%" />
          <Dot $size={14} $color="#FFE9A8" $top="12%" $right="10%" $delay="0.5s" />
          <Dot $size={18} $color="#CDF2D8" $bottom="18%" $left="6%" $delay="1s" />
          <Dot $size={12} $color="#FFE9A8" $top="42%" $left="14%" $delay="1.4s" />
          <Dot $size={16} $color="#BFE0FF" $bottom="30%" $right="8%" $delay="0.8s" />
          <Dot $size={10} $color="#CDF2D8" $top="24%" $right="24%" $delay="1.8s" />
          <Dot $size={20} $color="#FFE9A8" $bottom="10%" $right="20%" $delay="0.3s" />
          <Dot $size={13} $color="#BFE0FF" $top="60%" $left="26%" $delay="1.1s" />
        </Sky>

        <RoamLayer ref={roamStageRef}>
          <RoamWrap ref={roamWrapRef}>
            <RoamBob $flip={flip}>
              <PixelMascot size={150} variant="full" {...mascotProps} />
            </RoamBob>
          </RoamWrap>
        </RoamLayer>

        <Content>
          <HeroLogo>
            <Logo iconSize={64} fontSize={46} />
          </HeroLogo>
          <Tagline>쉽고 재미있게 배우는 수어</Tagline>

          <SearchForm onSubmit={handleSearchSubmit}>
            <SearchIcon />
            <SearchInput
              type="text"
              placeholder="궁금한 단어를 검색해보세요 (예: 가족, 감사)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <SearchButton type="submit">검색</SearchButton>
          </SearchForm>

          <Actions>
            <Button onClick={() => navigate('/path')}>학습 시작하기 →</Button>
            <Button $variant="secondary" onClick={() => navigate('/games')}>
              게임 둘러보기
            </Button>
          </Actions>
        </Content>
      </Screen>

      <QuickStartSection>
        <QuickStartTitle>바로 시작하기</QuickStartTitle>
        <QuickStartGrid>
          {QUICK_START_ITEMS.map((item) => (
            <QuickStartCard key={item.tab} onClick={() => navigate(`/learn?tab=${item.tab}`)}>
              <QuickStartIcon $tone={item.tone}>
                <PixelGlyph kind={topicGlyphKind(`intro:${item.tab}`)} />
              </QuickStartIcon>
              <QuickStartLabel>{item.label}</QuickStartLabel>
            </QuickStartCard>
          ))}
        </QuickStartGrid>
      </QuickStartSection>
    </>
  )
}
