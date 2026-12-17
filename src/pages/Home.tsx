import { useMemo, useState, type FormEvent } from "react";
import styled, { keyframes } from "styled-components";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { PixelMascot } from "../components/brand/PixelMascot";
import { PixelGlyph, topicGlyphKind } from "../components/brand/PixelTopicIcon";
import { useSignReferences } from "../hooks/useSignReferences";
import { computeStreak } from "../lib/progressStore";
import { buildLevelPath } from "../lib/levelPath";
import { resolveEquippedItems } from "../lib/mascotItems";
import { useProgress } from "../hooks/useProgress";
import type { SignReference } from "../types/sign";

// Single breakpoint for the whole page's desktop-vs-mobile layout switch —
// Signect's primary users are laptop/desktop (mobile is secondary), so the
// unprefixed styles below are the desktop composition and this media query
// is what narrows it down for mobile, not the other way around.
const DESKTOP_BP = "900px";

const floaty = keyframes`
  0%, 100% { transform: translateY(0) rotate(0deg); }
  50% { transform: translateY(-10px) rotate(-3deg); }
`;

const shimmer = keyframes`
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.3); opacity: 0.7; }
`;

const drift = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-14px); }
`;

// Matches theme.shadow.glowPrimary's rgba values — keyframes don't receive
// styled-components props/theme the way a component's own css block does,
// so this stays a literal rather than a theme lookup.
const pulseGlow = keyframes`
  0%, 100% { box-shadow: 0 10px 24px rgba(46, 155, 255, 0.35), 0 0 0 0 rgba(46, 155, 255, 0.35); }
  50% { box-shadow: 0 10px 28px rgba(46, 155, 255, 0.45), 0 0 0 10px rgba(46, 155, 255, 0); }
`;

const popIn = keyframes`
  0% { opacity: 0; transform: translateY(18px) scale(0.97); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
`;

const HeroSection = styled.section`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  max-width: 1312px;
  margin: 0 auto;
  padding: 32px ${({ theme }) => theme.space.md} 0;

  @media (min-width: ${DESKTOP_BP}) {
    display: grid;
    grid-template-columns: 1.05fr 0.95fr;
    align-items: center;
    text-align: left;
    gap: 40px;
    padding: 44px 64px 0;
  }
`;

const HeroVisual = styled.div`
  order: -1;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 220px;
  animation: ${popIn} 0.6s cubic-bezier(0.2, 0.8, 0.3, 1.2) 0.05s both;

  @media (min-width: ${DESKTOP_BP}) {
    order: 0;
    height: 380px;
  }
`;

const DriftDot = styled.div<{
  $size: number;
  $color: string;
  $top?: string;
  $left?: string;
  $right?: string;
  $bottom?: string;
  $delay?: string;
}>`
  display: none;

  @media (min-width: ${DESKTOP_BP}) {
    display: block;
    position: absolute;
    width: ${({ $size }) => $size}px;
    height: ${({ $size }) => $size}px;
    border-radius: 50%;
    background: ${({ $color }) => $color};
    top: ${({ $top }) => $top ?? "auto"};
    left: ${({ $left }) => $left ?? "auto"};
    right: ${({ $right }) => $right ?? "auto"};
    bottom: ${({ $bottom }) => $bottom ?? "auto"};
    opacity: 0.7;
    animation: ${drift} 3.6s ease-in-out infinite;
    animation-delay: ${({ $delay }) => $delay ?? "0s"};
  }
`;

const MascotMark = styled.div`
  position: relative;
  width: 110px;
  animation: ${floaty} 3.4s ease-in-out infinite;

  /* PixelMascot renders its SVG at a fixed pixel size (the \`size\` prop),
     so without this it ignores this wrapper's width entirely and overflows
     off-center instead of shrinking to match it at the mobile breakpoint. */
  svg {
    display: block;
    width: 100%;
    height: auto;
  }

  @media (min-width: ${DESKTOP_BP}) {
    width: 220px;
    animation-duration: 3.6s;
  }
`;

const ShimmerAccent = styled.span<{
  $color: string;
  $size: number;
  $top?: string;
  $right?: string;
  $bottom?: string;
  $left?: string;
  $delay?: string;
}>`
  position: absolute;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  border-radius: 50%;
  background: ${({ $color }) => $color};
  top: ${({ $top }) => $top ?? "auto"};
  right: ${({ $right }) => $right ?? "auto"};
  bottom: ${({ $bottom }) => $bottom ?? "auto"};
  left: ${({ $left }) => $left ?? "auto"};
  animation: ${shimmer} 2.2s ease-in-out infinite;
  animation-delay: ${({ $delay }) => $delay ?? "0s"};
`;

const HeroText = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: ${popIn} 0.6s cubic-bezier(0.2, 0.8, 0.3, 1.2) 0.05s both;

  @media (min-width: ${DESKTOP_BP}) {
    align-items: flex-start;
  }
`;

const Headline = styled.h1`
  margin: 0;
  font-size: clamp(28px, 7vw, 52px);
  font-weight: 900;
  color: ${({ theme }) => theme.colors.text};
  line-height: 1.18;
  letter-spacing: -0.01em;
`;

const HeadlineAccent = styled.span`
  color: ${({ theme }) => theme.colors.primary};
`;

// Was desktop-only (mobile relied on the headline itself for the tagline).
// Now that the headline is just the brand name, this carries the tagline +
// description everywhere, so it needs to actually render on every width.
const Tagline = styled.p`
  margin: 14px 0 0;
  font-size: ${({ theme }) => theme.fontSize.title};
  font-weight: 800;
  color: ${({ theme }) => theme.colors.text};
`;

const Subcopy = styled.p`
  margin: 8px 0 0;
  max-width: 440px;
  font-size: ${({ theme }) => theme.fontSize.body};
  font-weight: 500;
  line-height: 1.6;
  color: ${({ theme }) => theme.colors.textMuted};

  @media (min-width: ${DESKTOP_BP}) {
    margin-top: 10px;
    font-size: ${({ theme }) => theme.fontSize.bodyLg};
  }
`;

const SearchForm = styled.form`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  max-width: 420px;
  margin-top: ${({ theme }) => theme.space.lg};
  padding: 6px 8px 6px 18px;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition: box-shadow 0.2s ease;

  /* The input itself drops its outline, so the whole pill shows focus. */
  &:focus-within {
    box-shadow: ${({ theme }) => theme.shadow.glowPrimary};
  }

  @media (min-width: ${DESKTOP_BP}) {
    margin-top: 30px;
    padding: 15px 22px;
  }
`;

const SearchIcon = styled.span`
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2.2px solid ${({ theme }) => theme.colors.textMuted};
  position: relative;

  &::after {
    content: "";
    position: absolute;
    width: 7px;
    height: 2.2px;
    background: ${({ theme }) => theme.colors.textMuted};
    border-radius: 2px;
    right: -6px;
    bottom: -1px;
    transform: rotate(45deg);
  }
`;

const SearchInput = styled.input`
  flex: 1;
  min-width: 0;
  min-height: 44px;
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
`;

const SearchButton = styled.button`
  flex-shrink: 0;
  min-height: 44px;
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
`;

const Actions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-width: 420px;
  margin-top: ${({ theme }) => theme.space.md};

  @media (min-width: ${DESKTOP_BP}) {
    flex-direction: row;
    width: auto;
    max-width: none;
    gap: 12px;
    margin-top: 18px;
  }
`;

const PrimaryCta = styled(Button)`
  animation: ${pulseGlow} 2.6s ease-in-out infinite;
`;

// Second layer of real page content below the hero — previously Home was a
// single vertically-centered splash block locked to the viewport with
// nowhere to go; this gives the page an actual next step beyond "type into
// the search box," landing straight in Learn via its existing ?tab= deep link.
const QuickStartSection = styled.section`
  max-width: 1312px;
  margin: 0 auto;
  padding: ${({ theme }) => theme.space.xl} ${({ theme }) => theme.space.md} 0;
  animation: ${popIn} 0.6s cubic-bezier(0.2, 0.8, 0.3, 1.2) 0.2s both;

  @media (min-width: ${DESKTOP_BP}) {
    padding: 56px 64px 0;
  }
`;

const QuickStartTitle = styled.h2`
  font-size: ${({ theme }) => theme.fontSize.title};
  margin: 0 0 ${({ theme }) => theme.space.md};
  color: ${({ theme }) => theme.colors.text};

  @media (min-width: ${DESKTOP_BP}) {
    font-size: 22px;
    font-weight: 800;
  }
`;

const QuickStartGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: ${({ theme }) => theme.space.md};

  @media (min-width: ${DESKTOP_BP}) {
    gap: 16px;
  }
`;

const QuickStartCard = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: ${({ theme }) => theme.space.sm};
  padding: ${({ theme }) => theme.space.lg} ${({ theme }) => theme.space.sm};
  border: none;
  border-radius: ${({ theme }) => theme.radius.lg};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadow.cardSm};
  transition:
    transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 0.2s ease;

  &:active {
    transform: scale(0.96);
    box-shadow: ${({ theme }) => theme.shadow.card};
  }

  @media (min-width: ${DESKTOP_BP}) {
    flex-direction: row;
    text-align: left;
    gap: 14px;
    padding: 20px 22px;
    border-radius: 22px;
    transition:
      transform 0.2s ease,
      box-shadow 0.2s ease;

    &:hover {
      transform: translateX(3px);
      box-shadow: 0 10px 22px rgba(22, 22, 29, 0.09);
    }

    &:active {
      transform: translateX(3px) scale(0.99);
    }
  }
`;

const QuickStartIcon = styled.span<{ $tone: "primary" | "accent" | "gold" }>`
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: ${({ theme }) => theme.radius.md};
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${({ theme, $tone }) =>
    $tone === "primary"
      ? theme.colors.primarySoft
      : $tone === "accent"
        ? theme.colors.accentSoft
        : theme.colors.goldSoft};
  color: ${({ theme, $tone }) =>
    $tone === "primary"
      ? theme.colors.primaryDark
      : $tone === "accent"
        ? theme.colors.accentDark
        : theme.colors.goldDark};

  @media (min-width: ${DESKTOP_BP}) {
    width: 46px;
    height: 46px;
    border-radius: 15px;
  }
`;

const QuickStartBody = styled.span`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;

  @media (min-width: ${DESKTOP_BP}) {
    align-items: flex-start;
    flex: 1;
    min-width: 0;
  }
`;

const QuickStartLabel = styled.span`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 700;
  font-size: ${({ theme }) => theme.fontSize.body};
  color: ${({ theme }) => theme.colors.text};

  @media (max-width: 480px) {
    font-size: ${({ theme }) => theme.fontSize.label};
  }

  @media (min-width: ${DESKTOP_BP}) {
    font-weight: 800;
    font-size: 16px;
  }
`;

const QuickStartCaption = styled.span`
  display: none;

  @media (min-width: ${DESKTOP_BP}) {
    display: block;
    font-size: 13px;
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

const QuickStartChevron = styled.span`
  display: none;

  @media (min-width: ${DESKTOP_BP}) {
    display: block;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 20px;
    font-weight: 700;
  }
`;

// A horizontal banner, not a small square card, so it uses the width at
// desktop instead of floating alone in it — and there's room for a real link
// into MyPage the phone layout doesn't have space for. Shown at every width
// (not hidden on mobile like the reference mockup) since it's a single text
// link that wraps fine, and skipping it there would be a static-mockup
// space constraint leaking into the real, responsive page for no reason.
const StreakSection = styled.section`
  max-width: 1312px;
  margin: ${({ theme }) => theme.space.lg} auto 0;
  padding: 0 ${({ theme }) => theme.space.md} ${({ theme }) => theme.space.xl};
  animation: ${popIn} 0.6s cubic-bezier(0.2, 0.8, 0.3, 1.2) 0.35s both;

  @media (min-width: ${DESKTOP_BP}) {
    padding: 0 64px ${({ theme }) => theme.space.xxl};
  }
`;

const StreakBanner = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  background: ${({ theme }) => theme.colors.dark};
  border-radius: 26px;
  padding: 18px 20px;
  box-shadow: ${({ theme }) => theme.shadow.dark};

  @media (min-width: ${DESKTOP_BP}) {
    padding: 22px 30px;
  }
`;

const StreakMain = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;

  @media (min-width: ${DESKTOP_BP}) {
    gap: 22px;
  }
`;

const StreakInfo = styled.div``;

const StreakLabel = styled.div`
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.3px;
  color: #9fb0ba;
`;

const StreakValueRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
`;

const StreakFlame = styled.span`
  display: inline-block;
  width: 11px;
  height: 15px;
  background: linear-gradient(180deg, #ffe08a, #ffc93c);
  border-radius: 50% 50% 50% 0;
  transform: rotate(45deg);
`;

const StreakValue = styled.span`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-weight: 900;
  font-size: 22px;
  color: #fff;

  @media (min-width: ${DESKTOP_BP}) {
    font-size: 24px;
  }
`;

// Illustrative, not a real per-day chart — real streak/mastery data isn't
// tracked at this granularity anywhere else in the app either, so this
// stays a decorative flourish (same spirit as the streak card in the
// original mockup) rather than a labeled visualization claiming precision
// the data doesn't have. The streak number itself above is real.
const StreakBars = styled.div`
  display: flex;
  gap: 6px;
  align-items: flex-end;
`;

const StreakBar = styled.div<{ $height: number; $color: string }>`
  width: 10px;
  height: ${({ $height }) => $height}px;
  border-radius: 6px;
  background: ${({ $color }) => $color};
`;

const StreakLink = styled.button`
  border: none;
  background: none;
  padding: 0;
  min-height: 44px;
  font-size: 14px;
  font-weight: 700;
  color: #bfd3dc;
  cursor: pointer;

  &:active {
    opacity: 0.7;
  }

  /* Default ring (primaryDark) is too dim on the dark banner. */
  &:focus-visible {
    outline-color: ${({ theme }) => theme.colors.gold};
  }
`;

function wordCaption(references: SignReference[]): string {
  const words = new Set<string>();
  const topics = new Set<string>();
  for (const r of references) {
    if (r.category !== "word") continue;
    words.add(r.label);
    if (r.topic) topics.add(r.topic);
  }
  // Until the word data has loaded there is nothing honest to count.
  return words.size === 0
    ? "주제별 수어 단어"
    : `${topics.size}개 주제 · ${words.size.toLocaleString()}개 단어`;
}

export default function Home() {
  const navigate = useNavigate();
  const { references } = useSignReferences();
  const quickStartItems = useMemo(
    () => [
      {
        tab: "number",
        label: "지숫자",
        caption: "0부터 9까지 10개",
        tone: "primary" as const,
      },
      {
        tab: "letter",
        label: "지문자",
        caption: "자음·모음 24개",
        tone: "accent" as const,
      },
      {
        tab: "word",
        label: "단어",
        caption: wordCaption(references),
        tone: "gold" as const,
      },
    ],
    [references],
  );
  const [progress] = useProgress();
  const [searchQuery, setSearchQuery] = useState("");

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/dictionary?q=${encodeURIComponent(q)}` : "/dictionary");
  };

  const level = useMemo(
    () => (progress ? buildLevelPath(references, progress).level : 0),
    [references, progress],
  );
  const handColor = resolveEquippedItems(progress?.equippedMascotItems, level)
    .palette.value;
  const streak = progress ? computeStreak(progress) : 0;

  return (
    <>
      <HeroSection>
        <HeroVisual>
          <DriftDot $size={26} $color="#BFE0FF" $top="20px" $left="30px" />
          <DriftDot
            $size={16}
            $color="#FFE9A8"
            $top="60px"
            $right="50px"
            $delay="0.5s"
          />
          <DriftDot
            $size={20}
            $color="#CDF2D8"
            $bottom="40px"
            $left="10px"
            $delay="1s"
          />
          <DriftDot
            $size={14}
            $color="#BFE0FF"
            $bottom="70px"
            $right="20px"
            $delay="1.4s"
          />
          <MascotMark>
            <PixelMascot size={220} handColor={handColor} waving />
            <ShimmerAccent
              $size={26}
              $color="#34C759"
              $top="-10px"
              $right="-16px"
            />
            <ShimmerAccent
              $size={16}
              $color="#2E9BFF"
              $bottom="2px"
              $left="-14px"
              $delay="0.7s"
            />
          </MascotMark>
        </HeroVisual>

        <HeroText>
          <Headline>
            <HeadlineAccent>Sign</HeadlineAccent>ect
          </Headline>
          <Tagline>쉽고 재미있게 배우는 수어</Tagline>
          <Subcopy>
            웹캠으로 손동작을 실시간으로 검증하는 수어 학습. <br /> 설치 없이
            링크 하나로 바로 시작하세요.
          </Subcopy>

          <SearchForm onSubmit={handleSearchSubmit}>
            <SearchIcon />
            <SearchInput
              type="search"
              aria-label="수어 단어 검색"
              enterKeyHint="search"
              autoComplete="off"
              placeholder="궁금한 단어를 검색하세요!"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <SearchButton type="submit">검색</SearchButton>
          </SearchForm>

          <Actions>
            <PrimaryCta onClick={() => navigate("/path")}>
              학습 시작하기 →
            </PrimaryCta>
            <Button $variant="secondary" onClick={() => navigate("/games")}>
              게임 둘러보기
            </Button>
          </Actions>
        </HeroText>
      </HeroSection>

      <QuickStartSection>
        <QuickStartTitle>바로 시작하기</QuickStartTitle>
        <QuickStartGrid>
          {quickStartItems.map((item) => (
            <QuickStartCard
              key={item.tab}
              onClick={() => navigate(`/learn?tab=${item.tab}`)}
            >
              <QuickStartIcon $tone={item.tone}>
                <PixelGlyph kind={topicGlyphKind(`intro:${item.tab}`)} />
              </QuickStartIcon>
              <QuickStartBody>
                <QuickStartLabel>{item.label}</QuickStartLabel>
                <QuickStartCaption>{item.caption}</QuickStartCaption>
              </QuickStartBody>
              <QuickStartChevron>›</QuickStartChevron>
            </QuickStartCard>
          ))}
        </QuickStartGrid>
      </QuickStartSection>

      <StreakSection>
        <StreakBanner>
          <StreakMain>
            <StreakInfo>
              <StreakLabel>연속 학습</StreakLabel>
              <StreakValueRow>
                <StreakFlame />
                <StreakValue>{streak}일째</StreakValue>
              </StreakValueRow>
            </StreakInfo>
            <StreakBars>
              <StreakBar $height={24} $color="#34C759" />
              <StreakBar $height={34} $color="#2E9BFF" />
              <StreakBar $height={18} $color="#34C759" />
              <StreakBar $height={30} $color="#34C759" />
              <StreakBar $height={14} $color="#22323C" />
            </StreakBars>
          </StreakMain>
          <StreakLink type="button" onClick={() => navigate("/mypage")}>
            마이페이지에서 더 보기 →
          </StreakLink>
        </StreakBanner>
      </StreakSection>
    </>
  );
}
