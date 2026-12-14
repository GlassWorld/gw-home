export interface Entry {
  uuid: string
  date: string
  updated_at?: string
  memo?: string | null
}

export const weights = {
  TOTAL: '전체 중량', BODY: '맨몸', PAIR: '양손 동시 · 한 손 기준', ASSIST: '보조 중량', PER_HAND: '한 손 · 방식 미상'
}

export interface SetEntry {
  weight_type: keyof typeof weights
  weight_kg: number | null
  reps: number | null
  set_count: number
}

export interface Exercise {
  name: string
  kind: 'STRENGTH' | 'CARDIO'
  equipment?: string | null
  body_part?: string | null
  distance_km?: number | null
  duration_seconds?: number | null
  sets: SetEntry[]
}

export interface CatalogItem {
  uuid: string
  name: string
  category: string
  category_name: string
  kind: Exercise['kind']
  icon_key: string
  weight_type: SetEntry['weight_type'] | null
}

// 기존 기록과 GPT 입력의 띄어쓰기 차이만 무시하고 원문은 보존한다.
export function searchKey(text: string) {
  return text.replace(/\s+/g, '').toLowerCase()
}

export function catalogEntry(items: CatalogItem[], exercise: Exercise) {
  const key = searchKey(exercise.name)
  return items.find(item => item.kind === exercise.kind && searchKey(item.name) === key)
}

export interface Session extends Entry {
  exercises: Exercise[]
  condition_memo?: string | null
  next_memo?: string | null
}

export const indicators = {
  weight_kg: ['체중', 'kg'], skeletal_muscle_kg: ['골격근량', 'kg'], body_fat_kg: ['체지방량', 'kg'],
  body_fat_percent: ['체지방률', '%'], bmi: ['BMI', 'kg/m²'], basal_metabolic_rate_kcal: ['기초대사량', 'kcal'],
  visceral_fat_level: ['내장지방', '레벨'], waist_hip_ratio: ['복부지방률', '비율'], score: ['인바디 점수', '점']
} as const
export type Indicator = keyof typeof indicators
export const indicatorKeys = Object.keys(indicators) as Indicator[]

export interface Measurement extends Entry, Partial<Record<Indicator, number | null>> {
  measured_at?: string | null
  device_name?: string | null
  condition: 'UNKNOWN' | 'BEFORE' | 'AFTER'
}

export interface Totals {
  days: number
  sessions: number
  sets: number
  reps: number
  volume_kg: number
  cardio_seconds: number
  excluded_count: number
}

export interface Stats {
  totals: Totals
  series: { date: string, totals: Totals }[]
}

export function localDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
}

export function shiftDate(day: string, offset: number) {
  const date = new Date(day + 'T12:00:00')
  date.setDate(date.getDate() + offset)
  return localDate(date)
}

export function groups(sets: SetEntry[]) {
  const result: SetEntry[] = []
  for (const item of sets) {
    const last = result.at(-1)
    if (last && last.weight_type === item.weight_type && last.weight_kg === item.weight_kg && last.reps === item.reps) {
      last.set_count += item.set_count
    } else result.push({ ...item })
  }
  return result
}
