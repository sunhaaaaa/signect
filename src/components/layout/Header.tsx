import { useEffect, useMemo, useState } from 'react'
import styled from 'styled-components'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { Logo as BrandLogo } from '../brand/Logo'
import { useSignReferences } from '../../hooks/useSignReferences'
import { loadProgress, type ProgressData } from '../../lib/progressStore'
import { buildLevelPath } from '../../lib/levelPath'
import { resolveEquippedItems } from '../../lib/mascotItems'

const Bar = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space.md};
  padding: 14px ${({ theme }) => theme.space.xl};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: 0 2px 12px rgba(22, 22, 29, 0.05);
  position: relative;
  z-index: 5;

  @media (max-width: 480px) {
    padding: 10px ${({ theme }) => theme.space.md};
  }
`

const BackNavButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  font-size: ${({ theme }) => theme.fontSize.title};
  font-weight: 900;
  border: none;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.bg};
  color: ${({ theme }) => theme.colors.text};
  transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);

  &:active {
    transform: scale(0.9);
  }

  @media (max-width: 480px) {
    width: 44px;
    height: 44px;
  }
`

const LogoLink = styled(NavLink)`
  display: flex;
  align-items: center;
`

const Nav = styled.nav`
  display: flex;
  gap: 4px;

  @media (max-width: 480px) {
    gap: 2px;
  }
`

const NavItem = styled(NavLink)`
  padding: 9px 14px;
  border-radius: ${({ theme }) => theme.radius.pill};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSize.label};
  font-weight: 700;
  white-space: nowrap;
  color: ${({ theme }) => theme.colors.textMuted};
  transition: background 0.15s ease, color 0.15s ease;

  &.active {
    color: #fff;
    background: ${({ theme }) => theme.colors.primary};
  }

  &:hover:not(.active) {
    background: ${({ theme }) => theme.colors.bg};
  }

  display: inline-flex;
  align-items: center;

  @media (max-width: 480px) {
    min-height: 44px;
    min-width: 44px;
    justify-content: center;
    padding: 0 8px;
    font-size: ${({ theme }) => theme.fontSize.caption};
  }

  /* Back button + 5 links filled 390px exactly; 360px phones need slack. */
  @media (max-width: 380px) {
    padding: 0 5px;
  }
`

export function Header() {
  const { references } = useSignReferences()
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    setProgress(loadProgress())
  }, [])

  const level = useMemo(
    () => (progress ? buildLevelPath(references, progress).level : 0),
    [references, progress],
  )
  const equippedColor = resolveEquippedItems(progress?.equippedMascotItems, level).palette.value

  return (
    <Bar>
      {location.pathname === '/' ? (
        <LogoLink to="/" aria-label="Signect">
          <BrandLogo iconSize={30} fontSize={18} handColor={equippedColor} hideWordmarkOnMobile />
        </LogoLink>
      ) : (
        <BackNavButton
          aria-label="뒤로가기"
          onClick={() =>
            // location.key is 'default' only for the entry the router mounted
            // with — a fresh load/reload or a direct link, where there's no
            // in-app history to go back to. navigate(-1) there would leave
            // the site entirely (or land on a dead entry) instead of doing
            // what a "back" button visually promises.
            location.key === 'default' ? navigate('/') : navigate(-1)
          }
        >
          ←
        </BackNavButton>
      )}
      <Nav>
        <NavItem to="/" end>
          홈
        </NavItem>
        <NavItem to="/dictionary">수어사전</NavItem>
        <NavItem to="/learn">학습하기</NavItem>
        <NavItem to="/games">게임</NavItem>
        <NavItem to="/mypage">마이페이지</NavItem>
      </Nav>
    </Bar>
  )
}
