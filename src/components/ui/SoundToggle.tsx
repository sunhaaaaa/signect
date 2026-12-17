import styled from 'styled-components'
import { useSoundEnabled } from '../../hooks/useSound'
import { playSfx } from '../../lib/sfx'
import { stopSpeaking } from '../../lib/tts'

const Fab = styled.button<{ $on: boolean }>`
  position: fixed;
  right: ${({ theme }) => theme.space.md};
  bottom: calc(${({ theme }) => theme.space.md} + env(safe-area-inset-bottom, 0px));
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme, $on }) => ($on ? theme.colors.primaryDark : theme.colors.textMuted)};
  box-shadow: ${({ theme }) => theme.shadow.card};
  opacity: 0.88;
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.2s ease;

  &:active {
    transform: scale(0.9);
  }

  @media (hover: hover) {
    &:hover {
      opacity: 1;
    }
  }
`

export function SoundToggle() {
  const [on, setOn] = useSoundEnabled()

  return (
    <Fab
      type="button"
      $on={on}
      data-sfx="off"
      aria-pressed={on}
      aria-label={on ? '소리 끄기' : '소리 켜기'}
      title={on ? '소리 끄기' : '소리 켜기'}
      onClick={() => {
        const next = !on
        if (!next) stopSpeaking()
        setOn(next)
        if (next) playSfx('pop')
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z" fill="currentColor" fillOpacity="0.15" />
        {on ? (
          <>
            <path d="M15.5 9a4 4 0 0 1 0 6" />
            <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
          </>
        ) : (
          <>
            <path d="m16 9.5 5 5" />
            <path d="m21 9.5-5 5" />
          </>
        )}
      </svg>
    </Fab>
  )
}
