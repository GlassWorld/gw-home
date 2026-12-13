import type { Credential, CredentialCategory } from '~/types/vault'

export type TagMatch = 'all' | 'some'
export type CopyField = 'login' | 'password'
export type CountedTag = CredentialCategory & { count: number }

export function tagLabel(name: string) {
  return name.trim().replace(/^#+/, '') || name
}

const tones = ['#91bcff', '#72d5cb', '#c0a4fe', '#ffa77f', '#b9c6db', '#f495ca']

// 관리자 지정 색상은 어두운 배경에서 읽기 쉽게 보정한다.
export function tagTone({ color, name }: CredentialCategory): string {
  if (color && /^#[0-9a-f]{6}$/i.test(color)) return 'color-mix(in srgb, ' + color + ' 64%, white)'
  const hash = Array.from(name).reduce((value, letter) => value + letter.charCodeAt(0), 0)
  return tones[hash % tones.length]
}

const normalize = (value: string) => value.normalize('NFC').toLowerCase()

// 필터로 결과가 줄어도 태그 옆에는 전체 보유 건수를 유지한다.
export function countTags(categories: CredentialCategory[], credentials: Credential[]): CountedTag[] {
  const tags = new Map<string, CountedTag>()
  for (const category of categories) tags.set(category.categoryUuid, { ...category, count: 0 })
  for (const credential of credentials) {
    for (const category of credential.categories) {
      const tag = tags.get(category.categoryUuid)
      if (tag) tag.count++
      else tags.set(category.categoryUuid, { ...category, count: 1 })
    }
  }
  return [...tags.values()].sort((a, b) => b.count - a.count)
}

// 일반 단어는 모두 일치해야 한다. #접두어와 선택한 태그에는 같은 일치 조건을 적용한다.
export function matchCredentials(credentials: Credential[], keyword: string, picked: string[], mode: TagMatch) {
  const tokens = normalize(keyword).split(/\s+/).filter(Boolean)
  const words = tokens.filter(token => !token.startsWith('#'))
  const prefixes = tokens.filter(token => token.startsWith('#')).map(token => token.slice(1))
  return credentials.filter(credential => {
    const tags = credential.categories.map(tag => normalize(tagLabel(tag.name)))
    const values = [normalize(credential.title), normalize(credential.loginId ?? ''), normalize(credential.memo ?? ''), ...tags]
    if (!words.every(word => values.some(value => value.includes(word)))) return false
    if (!picked.length && !prefixes.length) return true
    const assigned = (uuid: string) => credential.categories.some(tag => tag.categoryUuid === uuid)
    const matchesPrefix = (prefix: string) => tags.some(name => name.startsWith(prefix))
    return mode === 'all'
      ? picked.every(assigned) && prefixes.every(matchesPrefix)
      : picked.some(assigned) || prefixes.some(matchesPrefix)
  })
}
