import { beforeEach, describe, expect, it, vi } from 'vitest'

function stubStorage(initial: Record<string, string> = {}) {
  const store = { ...initial }
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = v
    },
  })
  return store
}

describe('soundSettings', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('defaults to on when nothing is stored', async () => {
    stubStorage()
    const { isSoundOn } = await import('../soundSettings')
    expect(isSoundOn()).toBe(true)
  })

  it('restores an "off" choice and persists changes', async () => {
    const store = stubStorage({ 'signect:sound:v1': '0' })
    const { isSoundOn, setSoundOn } = await import('../soundSettings')
    expect(isSoundOn()).toBe(false)
    setSoundOn(true)
    expect(store['signect:sound:v1']).toBe('1')
  })

  it('notifies subscribers and stops after unsubscribe', async () => {
    stubStorage()
    const { setSoundOn, subscribeSound } = await import('../soundSettings')
    const listener = vi.fn()
    const unsubscribe = subscribeSound(listener)
    setSoundOn(false)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    setSoundOn(true)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('survives unavailable storage', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    const { isSoundOn, setSoundOn } = await import('../soundSettings')
    expect(isSoundOn()).toBe(true)
    expect(() => setSoundOn(false)).not.toThrow()
    expect(isSoundOn()).toBe(false)
  })
})

describe('tts helpers', () => {
  it('reads counts as native Korean numbers', async () => {
    const { nativeCount, resultLine } = await import('../tts')
    expect(nativeCount(3)).toBe('세')
    expect(nativeCount(5)).toBe('다섯')
    expect(resultLine(3, 5)).toBe('다섯 문제 중 세 문제를 맞혔어요!')
    expect(resultLine(5, 5)).toContain('모두 맞혔어요')
    expect(resultLine(0, 5)).toContain('다시')
  })

  it('cycles feedback lines deterministically, including negative seeds', async () => {
    const { correctLine, wrongLine } = await import('../tts')
    expect(correctLine(0)).toBe(correctLine(4))
    expect(correctLine(-1)).toBe(correctLine(1))
    expect(wrongLine(0)).toMatch(/오답|아쉬워요|틀렸어요/)
  })

  it('stays silent (no throw) when speechSynthesis is unavailable', async () => {
    stubStorage()
    const { speak, stopSpeaking } = await import('../tts')
    expect(() => speak('정답입니다!')).not.toThrow()
    expect(() => stopSpeaking()).not.toThrow()
  })
})
