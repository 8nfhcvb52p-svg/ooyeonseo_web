const ENGLISH = ['rain', 'cloud', 'breeze', 'leaf', 'moon', 'star', 'dream', 'smile', 'ocean', 'light', 'forest', 'flower', 'apple', 'happy', 'little', 'music', 'green', 'hello', 'spring', 'sunny', 'dance', 'river', 'peace', 'magic']
const KOREAN = ['하늘', '구름', '바람', '나무', '별빛', '달빛', '소나기', '무지개', '미소', '바다', '산책', '꽃잎', '사과', '행복', '노래', '초록', '안녕', '봄날', '햇살', '춤', '강물', '마음', '고양이', '꿈']
const INITIALS = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const VOWELS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']
const COMPOUNDS: Record<string, string> = {
  'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ',
  'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ',
  'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ',
}
const expand = (value: string) => [...(COMPOUNDS[value] ?? value)]

export function randomWord(previous = '') {
  const pool = (Math.random() < 0.5 ? ENGLISH : KOREAN).filter(word => word !== previous)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function describeCharacter(value: string): { units: string[]; masks: string[] } {
  const code = value.codePointAt(0)!
  if (code < 0xac00 || code > 0xd7a3) {
    const jamo = code >= 0x1100 && code <= 0x1112 ? INITIALS[code - 0x1100]
      : code >= 0x1161 && code <= 0x1175 ? VOWELS[code - 0x1161]
      : code >= 0x11a8 && code <= 0x11c2 ? FINALS[code - 0x11a7] : value.toLowerCase()
    const units = expand(jamo)
    return { units, masks: units.map(() => 'inset(0)') }
  }
  const index = code - 0xac00
  const initial = INITIALS[Math.floor(index / 588)]
  const vowel = VOWELS[Math.floor(index / 28) % 21]
  const final = FINALS[index % 28]
  const body = final ? 72 : 100
  const vowels = expand(vowel)
  const finals = expand(final)
  const horizontal = 'ㅗㅛㅜㅠㅡ'.includes(vowel)
  const compound = vowels.length > 1
  // Clip the actual syllable glyph into its consonant and vowel regions.
  // Compound vowels and final consonants get a separate region per keystroke.
  const initialMask = horizontal ? `inset(0 0 ${100 - body * 0.54}% 0)`
    : compound ? `inset(0 40% ${100 - body * 0.54}% 0)` : `inset(0 40% ${100 - body}% 0)`
  const vowelMasks = horizontal || compound
    ? [`inset(${body * 0.54}% 0 ${100 - body}% 0)`, ...(compound ? [`inset(0 0 ${100 - body * 0.54}% 60%)`] : [])]
    : [`inset(0 0 ${100 - body}% 60%)`]
  const finalMasks = finals.map((_, i) => `inset(${body}% ${100 - (i + 1) * 100 / finals.length}% 0 ${i * 100 / finals.length}%)`)
  return { units: [initial, ...vowels, ...finals], masks: [initialMask, ...vowelMasks, ...finalMasks] }
}

export function typingUnits(value: string) {
  return [...value.normalize('NFC')].flatMap(character => describeCharacter(character).units)
}
