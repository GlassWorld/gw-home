import type { ApiResponse } from '~/types/api/common'
import type { Note, NoteFolder, NoteSummary, NoteCheck } from '~/features/note/types/note'

interface SummaryResponse extends Omit<NoteSummary, 'folderUuid' | 'workUnitUuid' | 'updatedAt'> {
  folder_uuid: string | null
  work_unit_uuid: string | null
  updated_at: string
}
interface WorkspaceResponse { notes: SummaryResponse[]; folders: NoteFolder[] }
interface DetailResponse { summary: SummaryResponse; body: string; code: string | null; checks: NoteCheck[] }

function summary({ folder_uuid, work_unit_uuid, updated_at, ...rest }: SummaryResponse): NoteSummary {
  return { ...rest, folderUuid: folder_uuid ?? null, workUnitUuid: work_unit_uuid ?? null, updatedAt: updated_at }
}

function detail({ summary: item, ...content }: DetailResponse): Note {
  return { ...summary(item), ...content, code: content.code ?? null }
}

export function useNoteApi() {
  const { authorizedFetch } = useAuth()
  const path = '/api/v1/notes'

  async function request<T>(endpoint: string, options: Parameters<typeof authorizedFetch>[1] = {}) {
    const result = await authorizedFetch<ApiResponse<T>>(path + endpoint, options)
    if (!result.success || result.data == null) throw new Error('메모 요청을 처리하지 못했습니다.')
    return result.data
  }

  async function list(keyword = '') {
    const data = await request<WorkspaceResponse>('', { query: { keyword: keyword || undefined } })
    return { folders: data.folders, notes: data.notes.map(summary) }
  }

  async function get(uuid: string) {
    return detail(await request<DetailResponse>('/' + uuid))
  }

  async function save(note: Note) {
    const { title, body, code, checks, tags, pinned, starred, version, folderUuid, workUnitUuid } = note
    return detail(await request<DetailResponse>(note.uuid ? '/' + note.uuid : '', {
      method: note.uuid ? 'PUT' : 'POST',
      body: { title, body, code, checks, tags, pinned, starred, version, folder_uuid: folderUuid, work_unit_uuid: workUnitUuid }
    }))
  }

  async function trash(note: Note) {
    return summary(await request<SummaryResponse>('/' + note.uuid + '/trash', {
      method: 'PUT', body: { version: note.version, trashed: !note.trashed }
    }))
  }

  function createFolder(name: string) {
    return request<NoteFolder>('/folders', { method: 'POST', body: { name } })
  }

  return { list, get, save, trash, createFolder }
}
