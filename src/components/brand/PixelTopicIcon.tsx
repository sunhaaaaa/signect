// Line-icon set for Learn/Dictionary topic badges. Each glyph is a small set
// of stroke-based SVG paths on a 24x24 grid (round caps/joins, 1.8 stroke),
// matching the app's flat/modern visual system — replaces the earlier
// blocky rect-grid "pixel art" glyphs entirely (not just softened corners).

export type PixelGlyphKind =
  | 'handOpen'
  | 'handFist'
  | 'book'
  | 'building'
  | 'people'
  | 'person'
  | 'bowl'
  | 'leaf'
  | 'palette'
  | 'heart'
  | 'clock'
  | 'scale'
  | 'basket'
  | 'run'
  | 'hash'
  | 'hand'
  | 'cross'
  | 'ball'
  | 'folder'
  | 'helpingHand'
  | 'graduationCap'

const GLYPHS: Record<PixelGlyphKind, React.ReactNode> = {
  handOpen: (
    <path d="M8 21v-7.2M8 13.8V7a1.6 1.6 0 0 1 3.2 0v5.4M11.2 12.4V5.6a1.6 1.6 0 0 1 3.2 0v6.8M14.4 12.4V6.6a1.6 1.6 0 0 1 3.2 0v9.4M17.6 16V9.8a1.6 1.6 0 0 1 3.2 0V16a6.4 6.4 0 0 1-6.4 6.4h-2A6.8 6.8 0 0 1 5.6 17l-1.9-3.6c-.4-.8-.1-1.7.7-2.1.7-.4 1.6-.1 2 .6L8 13.8" />
  ),
  handFist: (
    <>
      <path d="M6.5 20v-6.2a4.7 4.7 0 0 1 4.7-4.7h1.6a4.7 4.7 0 0 1 4.7 4.7V20" />
      <path d="M6.5 20h10.5" />
      <path d="M9.3 12.6V10.2M12.3 12.1V9.5M15.3 12.6V10.2" />
      <path d="M6.5 15.2c-1.5 0-2.6 1-2.6 2.3 0 1.3 1.1 2.2 2.6 2.1" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5c-1.6-1.3-3.6-2-6.5-2-.6 0-1 .4-1 1V17c0 .6.4 1 1 1 2.6 0 4.6.6 6 1.8V6.5Z" />
      <path d="M12 6.5c1.6-1.3 3.6-2 6.5-2 .6 0 1 .4 1 1V17c0 .6-.4 1-1 1-2.6 0-4.6.6-6 1.8V6.5Z" />
    </>
  ),
  building: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="1.5" />
      <path d="M9 21v-4h6v4" />
      <path d="M8.5 8h1.2M14.3 8h1.2M8.5 11.5h1.2M14.3 11.5h1.2" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="2.6" />
      <circle cx="16" cy="9.5" r="2.2" />
      <path d="M4 20c0-3.3 2.2-5.3 5-5.3s5 2 5 5.3" />
      <path d="M14.5 20c0-2.6 1.5-4.4 3.7-4.6" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5.5 20c0-4 2.9-6.5 6.5-6.5s6.5 2.5 6.5 6.5" />
    </>
  ),
  bowl: (
    <>
      <path d="M4 12h16a8 8 0 0 1-8 8 8 8 0 0 1-8-8Z" />
      <path d="M10 9c-.6-1-.4-2 .5-2.8M14 8.6c.5-1 .3-2-.5-2.8M17 10c.4-1 .1-2.1-.7-2.7" />
    </>
  ),
  leaf: (
    <>
      <path d="M19 5c.6 6.2-1 10.7-4.3 13.6-3 2.6-7.5 2.4-9.7.3 1-3.2 3.7-5.4 7-6.7C15.5 10.7 18 8.3 19 5Z" />
      <path d="M6 19c2.6-3.4 5.6-6 9.3-7.7" />
    </>
  ),
  palette: (
    <>
      <path d="M12 4a8 8 0 1 0 3.2 15.3c1-.4 1.1-1.7.3-2.4l-.3-.3c-.7-.6-.6-1.7.2-2.2.6-.4 1.4-.3 2 .1.9.6 2.1.2 2.4-.9.1-.5.2-1.1.2-1.6A8 8 0 0 0 12 4Z" />
      <circle cx="9" cy="10" r=".9" fill="currentColor" stroke="none" />
      <circle cx="13" cy="8.2" r=".9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="11" r=".9" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="14" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  heart: (
    <path d="M12 20.2s-7.5-4.4-9.4-9C1 7.8 2.7 4.6 6 4.1c2-.3 3.8.6 6 2.9 2.2-2.3 4-3.2 6-2.9 3.3.5 5 3.7 3.4 7.1-1.9 4.6-9.4 9-9.4 9Z" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.5V12l3.2 2" />
    </>
  ),
  scale: (
    <>
      <path d="M12 3v18M8 21h8" />
      <path d="M4 7h7M13 7h7" />
      <path d="M4 7l-2.4 5A2.6 2.6 0 0 0 4 15a2.6 2.6 0 0 0 2.4-3L4 7Z" />
      <path d="M20 7l-2.4 5a2.6 2.6 0 0 0 2.4 3 2.6 2.6 0 0 0 2.4-3L20 7Z" />
    </>
  ),
  basket: (
    <>
      <path d="M5 10h14l-1.4 9.1a2 2 0 0 1-2 1.7H8.4a2 2 0 0 1-2-1.7L5 10Z" />
      <path d="M8.5 10 9.8 5.5a2.5 2.5 0 0 1 4.4 0L15.5 10" />
      <path d="M9.5 13.5v3.8M12 13.5v3.8M14.5 13.5v3.8" />
    </>
  ),
  run: (
    <>
      <circle cx="15.2" cy="4.8" r="1.7" />
      <path d="M9 21l2-5.2-2.6-2.3.9-4.6 3.6 1.6 2 3.2 3.4.9" />
      <path d="M11.3 15.8l-3.6 1.4-3 3.4" />
    </>
  ),
  hash: <path d="M9.5 3.5 7 20.5M17 3.5l-2.5 17M3.5 8.5h17M2.5 15.5h17" />,
  // Deliberately NOT another "head circle + limbs" figure — 신체 sat right
  // next to person/people (사람·직업/가족·관계), both already that same
  // silhouette, so this one reads as a third near-duplicate at a glance.
  // A spread-arms pose keeps the body subject but is actually distinct.
  hand: (
    <>
      <circle cx="12" cy="4.6" r="2.1" />
      <path d="M4.5 9.6h15M12 6.9v8.4M8 21l4-5.7 4 5.7" />
    </>
  ),
  cross: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 3.6c-3.2 3-3.2 14.8 0 16.8" strokeWidth={1.6} />
      <path d="M3.6 12h16.8" strokeWidth={1.6} />
      <path d="M5 6.3c3.6 2.6 10.4 2.6 14 0M5 17.7c3.6-2.6 10.4-2.6 14 0" strokeWidth={1.6} />
    </>
  ),
  folder: <path d="M3.5 7c0-.8.7-1.5 1.5-1.5h4.6l1.8 2H19c.8 0 1.5.7 1.5 1.5v8.5c0 .8-.7 1.5-1.5 1.5H5c-.8 0-1.5-.7-1.5-1.5V7Z" />,
  // Was a heart balanced on a little stand — read as a trophy, not "helping
  // hand". A wheelchair pictogram is the standard icon for 복지·장애
  // (welfare/accessibility) and is unambiguous even at badge size.
  helpingHand: (
    <>
      <circle cx="16.2" cy="5.2" r="1.8" />
      <path d="M16.2 7.3v2.6l-3.4 1.4" />
      <path d="M13.8 10.1h5.4l2.3 6.5" />
      <path d="M9.8 10.4v4.8" />
      <circle cx="9.8" cy="16" r="5.6" />
      <path d="M9.8 16 13.8 10.9" />
    </>
  ),
  graduationCap: (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5L12 14 2.5 9.5Z" />
      <path d="M6.5 11.5v4.3c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.3" />
      <path d="M21.5 9.5v5.2" />
    </>
  ),
}

/** Maps a Learn/Dictionary topic label (or 'intro:*' for the tab picker) to a glyph. */
export const TOPIC_ICON_KIND: Record<string, PixelGlyphKind> = {
  'intro:number': 'handOpen',
  'intro:letter': 'handFist',
  'intro:word': 'book',
  전체: 'book',
  '기관·장소': 'building',
  '가족·관계': 'people',
  '사람·직업': 'person',
  음식: 'bowl',
  '동물·자연': 'leaf',
  '색깔·외형': 'palette',
  '감정·상태': 'heart',
  '시간·날짜': 'clock',
  '학교·교육': 'graduationCap',
  '복지·장애': 'helpingHand',
  '사회·법률·행정': 'scale',
  '사물·생활': 'basket',
  '동작·묘사': 'run',
  '숫자·수량': 'hash',
  신체: 'hand',
  '건강·의료': 'cross',
  '스포츠·운동': 'ball',
  기타: 'folder',
}

export function PixelGlyph({ kind, color = 'currentColor' }: { kind: PixelGlyphKind; color?: string }) {
  return (
    <svg
      width="60%"
      height="60%"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {GLYPHS[kind]}
    </svg>
  )
}

/** Looks up the glyph for a topic label, falling back to the 'folder' (기타) glyph. */
export function topicGlyphKind(label: string): PixelGlyphKind {
  return TOPIC_ICON_KIND[label] ?? 'folder'
}
