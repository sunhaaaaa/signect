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

  ::selection {
    background: ${({ theme }) => theme.colors.goldSoft};
    color: ${({ theme }) => theme.colors.text};
  }
`
