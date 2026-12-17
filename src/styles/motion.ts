import { css, keyframes } from 'styled-components'

// Shared motion vocabulary, so every screen enters/reacts the same way
// instead of each page inventing its own timing.

export const fadeIn = keyframes`
  from { opacity: 0; }
`

// `from` only (no `to`): once it ends the element returns to its natural
// styles, so no lingering transform turns it into a containing block for
// fixed-position descendants or skews measured layout.
export const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(14px); }
`

export const popIn = keyframes`
  0% { opacity: 0; transform: scale(0.88); }
  60% { transform: scale(1.04); }
  100% { opacity: 1; transform: scale(1); }
`

export const shake = keyframes`
  0%, 100% { transform: translateX(0); }
  18% { transform: translateX(-7px); }
  36% { transform: translateX(6px); }
  54% { transform: translateX(-4px); }
  72% { transform: translateX(3px); }
`

export const bump = keyframes`
  0% { transform: scale(1); }
  40% { transform: scale(1.07); }
  100% { transform: scale(1); }
`

/** Staggered fade-up entrance: item `i` starts `i * step` seconds after the first. */
export const enterUp = (i = 0, step = 0.06) => css`
  animation: ${fadeUp} 0.45s cubic-bezier(0.2, 0.8, 0.3, 1) ${i * step}s backwards;
`

export const enterPop = (i = 0, step = 0.05) => css`
  animation: ${popIn} 0.4s cubic-bezier(0.2, 0.8, 0.3, 1.1) ${i * step}s backwards;
`
