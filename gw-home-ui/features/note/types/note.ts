export interface NoteFolder { uuid: string; name: string }
export interface NoteCheck { text: string; done: boolean }

export interface NoteSummary {
  uuid: string
  title: string
  preview: string
  folderUuid: string | null
  workUnitUuid: string | null
  tags: string[]
  pinned: boolean
  starred: boolean
  version: number
  updatedAt: string
  trashed: boolean
}

export interface Note extends NoteSummary {
  body: string
  code: string | null
  checks: NoteCheck[]
}

export interface NoteFilter {
  kind: 'all' | 'star' | 'work' | 'inbox' | 'folder' | 'tag' | 'trash'
  label: string
  value?: string
}

export type NoteOrder = 'recent' | 'oldest' | 'title'
