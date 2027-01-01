import { shiftDate, indicators, searchKey, weights, type Indicator, type Measurement, type Session, type Exercise, type SetEntry, type Stats } from './workout'

export const metrics = {
  attendance: '운동일', sets: '근력 세트', part: '부위별 구성', exercise: '종목별 성장',
  volume: '총 중량', running: '러닝', cardio: '유산소 시간', distance: '유산소 거리', body: '인바디'
}
export type Metric = keyof typeof metrics
export interface Point { date: string, value: number, label: string, uuid?: string, note?: string }
export const conditions = { BEFORE:'운동 전', AFTER:'운동 후', UNKNOWN:'측정 조건 미상' }

export function measurementLabel(row: Measurement) {
  const time = row.measured_at ? new Date(row.measured_at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}) : ''
  return [time, conditions[row.condition], row.device_name].filter(Boolean).join(' · ')
}

export function difference(key: Indicator, current: number, previous: number) {
  const change = Number((current - previous).toFixed(3))
  return (change > 0 ? '+' : '') + change + (key === 'body_fat_percent' ? '%p' : ' ' + indicators[key][1])
}

export function monday(date: string) {
  return shiftDate(date, -((new Date(date + 'T12:00:00').getDay() + 6) % 7))
}

export function matchingExercise(left: Exercise, right: Exercise) {
  return left.kind === right.kind && searchKey(left.name) === searchKey(right.name)
    && searchKey(left.equipment || '') === searchKey(right.equipment || '')
}

export function strengthHistory(sessions: Session[]) {
  const history = new Map<string, { title: string, exercise: Exercise, type: SetEntry['weight_type'], days: Map<string,SetEntry[]> }>()
  for (const session of sessions) for (const exercise of session.exercises) for (const set of exercise.sets) {
    const type = set.weight_type
    const key = JSON.stringify([searchKey(exercise.name),searchKey(exercise.equipment || ''),type])
    const title = [exercise.name,exercise.equipment,weights[type]].filter(Boolean).join(' · ')
    if (!history.has(key)) history.set(key,{title,exercise,type,days:new Map()})
    const days = history.get(key)!.days
    if (!days.has(session.date)) days.set(session.date,[])
    days.get(session.date)!.push(set)
  }
  return history
}

export function strengthPoints(days: Map<string, SetEntry[]>) {
  const points: Point[] = []
  let previous: SetEntry | undefined
  for (const [date, sets] of [...days].sort(([left],[right])=>left.localeCompare(right))) {
    const body = sets[0]!.weight_type === 'BODY'
    const assist = sets[0]!.weight_type === 'ASSIST'
    // 보조 운동은 가장 적은 보조 중량을 대표값으로 사용한다.
    const best = sets.filter(set=>body ? set.reps != null : set.weight_kg != null)
      .sort((left,right)=> (assist ? -1 : 1) * ((right.weight_kg ?? 0) - (left.weight_kg ?? 0))
        || (right.reps ?? 0) - (left.reps ?? 0))[0]
    if (!best) continue
    const label = body ? best.reps + '회' : (assist ? '보조 ' : '') + best.weight_kg + ' kg' + (best.reps ? ' × ' + best.reps + '회' : '')
    const delta = previous?.weight_kg === best.weight_kg && previous?.reps && best.reps ? best.reps - previous.reps : 0
    const note = delta ? (body ? '' : '같은 중량에서 ') + Math.abs(delta) + '회 ' + (delta > 0 ? '증가' : '감소') : ''
    points.push({ date, value:(body ? best.reps : best.weight_kg)!, label, note })
    previous = best
  }
  return points
}

export function summarize(series: Stats['series'], start: string, end: string) {
  const rows = series.filter(row => row.date >= start && row.date <= end)
  return {
    days: rows.length, sessions: rows.reduce((sum,row)=>sum + row.totals.sessions,0),
    sets: rows.reduce((sum,row)=>sum + row.totals.sets,0),
    volume: rows.reduce((sum,row)=>sum + row.totals.volume_kg,0),
    excluded: rows.reduce((sum,row)=>sum + row.totals.excluded_count,0),
    cardio: rows.reduce((sum,row)=>sum + row.totals.cardio_seconds,0) / 60
  }
}

export function periods(start: string, end: string, monthly: boolean) {
  const result = []
  for (let date = start; date <= end;) {
    const next = monthly ? shiftDate(date.slice(0,7)+'-01',32).slice(0,7)+'-01' : shiftDate(monday(date),7)
    const last = shiftDate(next,-1)
    result.push({date, end:last > end ? end : last})
    date = next
  }
  return result
}
