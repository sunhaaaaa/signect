import { describe, expect, it } from 'vitest'
import { choseongOf, decomposeWord, isChoseongQuery } from '../hangul'

describe('choseongOf', () => {
  it('extracts the initial consonant of every syllable', () => {
    expect(choseongOf('가족')).toBe('ㄱㅈ')
    expect(choseongOf('수어통역센터')).toBe('ㅅㅇㅌㅇㅅㅌ')
    expect(choseongOf('깜짝')).toBe('ㄲㅉ')
  })

  it('passes digits and Latin letters through untouched', () => {
    expect(choseongOf('3.1절')).toBe('3.1ㅈ')
    expect(choseongOf('10번째')).toBe('10ㅂㅉ')
  })
})

describe('isChoseongQuery', () => {
  it('accepts consonant-only input', () => {
    expect(isChoseongQuery('ㄱㅈ')).toBe(true)
    expect(isChoseongQuery('ㄲ')).toBe(true)
  })

  it('rejects empty, vowel, mixed, or syllable input', () => {
    expect(isChoseongQuery('')).toBe(false)
    expect(isChoseongQuery('ㅏ')).toBe(false)
    expect(isChoseongQuery('ㄱ가')).toBe(false)
    expect(isChoseongQuery('가족')).toBe(false)
    expect(isChoseongQuery('ㄳ')).toBe(false)
  })
})

describe('decomposeWord', () => {
  it('spells a word as its basic 지문자 jamo, including the silent initial ㅇ', () => {
    expect(decomposeWord('가위')).toEqual(['ㄱ', 'ㅏ', 'ㅇ', 'ㅜ', 'ㅣ'])
  })

  it('splits final consonant clusters and doubled consonants', () => {
    expect(decomposeWord('값')).toEqual(['ㄱ', 'ㅏ', 'ㅂ', 'ㅅ'])
    expect(decomposeWord('깨')).toEqual(['ㄱ', 'ㄱ', 'ㅏ', 'ㅣ'])
    expect(decomposeWord('있')).toEqual(['ㅇ', 'ㅣ', 'ㅅ', 'ㅅ'])
  })

  it('splits compound vowels into basic vowels', () => {
    expect(decomposeWord('왜')).toEqual(['ㅇ', 'ㅗ', 'ㅏ', 'ㅣ'])
    expect(decomposeWord('의')).toEqual(['ㅇ', 'ㅡ', 'ㅣ'])
  })

  it('rejects anything that is not made only of Hangul syllables', () => {
    expect(decomposeWord('3.1절')).toBeNull()
    expect(decomposeWord('ㄱㅏ')).toBeNull()
    expect(decomposeWord('abc')).toBeNull()
  })
})
