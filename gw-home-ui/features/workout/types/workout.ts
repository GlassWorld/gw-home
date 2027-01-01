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
  calories_kcal?: number | null
  speed_kmh?: number | null
  heart_rate_bpm?: number | null
  sets: SetEntry[]
}

export interface WorkoutRulesDocument {
  content: string | null
  updated_at: string | null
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

// 종목 목록에 없는 기록은 이름과 운동 유형으로 그림만 보완한다.
const additionalIcons = {
  STRENGTH: new Map([
    ['경사복근크런치', 'decline-crunch'],
    ['덤벨런지', 'dumbbell-lunge'],
    ['덤벨레터럴레이즈', 'lateral-raise'],
    ['덤벨루마니안데드리프트', 'dumbbell-romanian-deadlift'],
    ['덤벨해머컬', 'hammer-curl'],
    ['데드리프트', 'deadlift'],
    ['라잉레그레이즈', 'leg-raise'],
    ['라잉레그컬', 'leg-curl'],
    ['로우머신', 'machine-row'],
    ['로터리토르소', 'standing-twister'],
    ['로프푸시다운', 'pushdown'],
    ['리버스바벨컬', 'reverse-curl'],
    ['리버스펙덱', 'reverse-pec-deck'],
    ['머신레터럴레이즈', 'machine-lateral-raise'],
    ['바벨데드리프트', 'deadlift'],
    ['바벨루마니안데드리프트', 'romanian-deadlift'],
    ['바벨컬', 'barbell-curl'],
    ['버티컬니레이즈', 'captains-chair-knee-raise'],
    ['스탠딩레터럴레이즈', 'lateral-raise'],
    ['스탠딩힙어브덕션', 'standing-hip-abduction'],
    ['시티드딥스', 'seated-dip-machine'],
    ['싯업', 'sit-up'],
    ['앱도미널크런치', 'machine-abdominal-crunch'],
    ['어시스트풀업', 'assisted-pull-up'],
    ['원암덤벨로우', 'dumbbell-row'],
    ['인클라인덤벨프레스', 'incline-dumbbell-press'],
    ['인클라인체스트프레스', 'plate-loaded-incline-chest-press'],
    ['케이블크런치', 'cable-crunch'],
    ['클로즈그립벤치프레스', 'close-grip-bench-press'],
    ['펙덱플라이', 'pec-deck'],
    ['프리처컬', 'preacher-curl'],
    ['힙어덕션', 'hip-adduction-machine'],
    ['힙어브덕션', 'hip-abduction-machine'],
  ]),
  CARDIO: new Map([
    ['러닝', 'run'],
    ['로잉', 'rowing-machine'],
    ['스텝밀', 'stairs'],
    ['실내자전거', 'cycle'],
    ['트레드밀', 'run'],
  ])
}

export function exerciseIconKey(items: CatalogItem[], exercise: Exercise) {
  return catalogEntry(items, exercise)?.icon_key ?? additionalIcons[exercise.kind].get(searchKey(exercise.name))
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

export interface Part {
  name: string
  days: number
  sets: number
  exercises: Record<string,number>
}

export interface Running {
  count: number
  seconds: number
  distance_km?: number | null
  timed_seconds: number
  calories_kcal?: number | null
  distances: number
  calories: number
  heart_rates: number[]
  average_speed_kmh?: number | null
  pace_seconds?: number | null
}

interface Summary {
  totals: Totals
  parts: Part[]
  running: Running
}

export interface Stats extends Summary {
  series: (Summary & { date: string })[]
}

export function duration(seconds: number) {
  return Math.floor(seconds/60)+'분 '+seconds%60+'초'
}

export function cardioLabel(ex: Exercise) {
  const seconds = ex.duration_seconds || 0
  const values = [duration(seconds)]
  if (ex.distance_km) values.push(ex.distance_km+' km')
  if (ex.calories_kcal != null) values.push(ex.calories_kcal+' kcal')
  if (ex.speed_kmh) values.push('기기 '+ex.speed_kmh+' km/h')
  if (ex.heart_rate_bpm) values.push(ex.heart_rate_bpm+' bpm')
  if (seconds && ex.distance_km) {
    values.push('평균 '+Number((ex.distance_km*3600/seconds).toFixed(2))+' km/h',duration(Math.round(seconds/ex.distance_km))+'/km')
  }
  return values.join(' · ')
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
