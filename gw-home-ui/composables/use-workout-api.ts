import type { ApiResponse } from '~/types/api/common'
import type { CatalogItem, Entry, Measurement, Session, Stats } from '~/features/workout/types/workout'

interface Page<T> { content: T[], total_pages: number }
type Collection = 'sessions' | 'inbody'

export function useWorkoutApi() {
  const { authorizedFetch } = useAuth()
  const base = '/api/v1/workouts/'
  async function request<T>(path: string, options: Parameters<typeof authorizedFetch>[1]) {
    const response = await authorizedFetch<ApiResponse<T>>(base + path, options)
    if (!response.success) throw new Error(response.message || '기록 요청에 실패했습니다.')
    return response.data
  }

  async function list<T extends Entry>(kind: Collection, from: string, to: string) {
    const records: T[] = []
    for (let page = 1; ; page++) {
      const result = await request<Page<T>>(kind, { query: { from, to, page, size: 100 } })
      records.push(...result.content)
      if (page >= result.total_pages || !result.content.length) return records
    }
  }

  return {
    catalog: () => request<CatalogItem[]>('catalog', { method: 'GET' }),
    sessions: (from: string, to: string) => list<Session>('sessions', from, to),
    measurements: (from: string, to: string) => list<Measurement>('inbody', from, to),
    stats: (from: string, to: string) => request<Stats>('stats', { query: { from, to } }),
    save: (kind: Collection, entry: Session | Measurement) => request<Entry>(
      entry.updated_at ? kind + '/' + entry.uuid : kind,
      { method: entry.updated_at ? 'PUT' : 'POST', body: entry }
    ),
    remove: (kind: Collection, entry: Entry) => request<null>(kind + '/' + entry.uuid,
      { method: 'DELETE', query: { version: entry.updated_at } })
  }
}
