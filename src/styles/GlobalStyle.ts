import { createGlobalStyle } from 'styled-components'

export const GlobalStyle = createGlobalStyle`
  * {
    box-sizing: border-box;
  }

  html, body, #root {
    height: 100%;
  }

  body {
    margin: 0;
    font-family: ${({ theme }) => theme.fonts.body};
    background-color: ${({ theme }) => theme.colors.bg};
    color: ${({ theme }) => theme.colors.text};
    // Korean line-breaking defaults to breaking between any two syllable
    // blocks (mid-word), unlike Latin text which breaks at spaces — reads
    // as broken UI copy at narrow widths. keep-all restricts breaks to the
    // natural spacing units (eojeol), same fix applied piecemeal on Login's
    // subtitle before this was pulled up to apply everywhere.
    word-break: keep-all;
    // Jua (headings) has only a regular weight; without this the browser
    // fakes bold for every font-weight: 700+ and smears the rounded strokes.
    font-synthesis: none;
  }

  h1, h2, h3 {
    font-family: ${({ theme }) => theme.fonts.heading};
    letter-spacing: -0.3px;
    line-height: 1.35;
  }

  button {
    font-family: inherit;
    cursor: pointer;
  }

  a {
    color: inherit;
    text-decoration: none;
  }

  // Pointer-device hover affordance for every button, so cards/chips/CTAs
  // visibly respond before the click. Gated on (hover: hover) so touch
  // screens don't get a sticky hover state after a tap.
  @media (hover: hover) {
    button:not(:disabled):hover {
      filter: brightness(0.96);
    }
  }

  // Keyboard-only focus ring. Almost every control here is a borderless,
  // shadow-only pill/card, so the browser default (a thin auto outline) is
  // nearly invisible against tinted backgrounds. Mouse clicks don't trigger
  // :focus-visible, so this doesn't add rings on tap/click.
  a:focus-visible,
  button:focus-visible,
  select:focus-visible,
  textarea:focus-visible,
  input:focus-visible,
  [tabindex]:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.primaryDark};
    outline-offset: 2px;
  }

  // The press feedback is our own (scale + sound), so the browser's grey
  // flash on tap would just double up on it.
  button, a, [role="button"] {
    -webkit-tap-highlight-color: transparent;
  }

  // Honor the OS "reduce motion" setting: entrances, celebrations and
  // transitions collapse to instant state changes.
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      animation-delay: 0s !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }

  ::selection {
    background: ${({ theme }) => theme.colors.goldSoft};
    color: ${({ theme }) => theme.colors.text};
  }
`
