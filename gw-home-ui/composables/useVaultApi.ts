import type { ApiResponse } from '~/types/api/common'
import type { Credential, CredentialCategory, CredentialListParams, SaveCredentialPayload } from '~/types/vault'

interface CredentialCategoryApi extends Partial<CredentialCategory> {
  category_uuid?: string
}

export function useVaultApi() {
  const { authorizedFetch } = useAuth()

  function normalizeKeyword(keyword?: string): string | undefined {
    const normalizedKeyword = keyword?.trim().replace(/\s+/g, ' ')
    return normalizedKeyword ? normalizedKeyword : undefined
  }

  function toCredential(credential: Partial<Credential> & {
    credential_uuid?: string
    categories?: CredentialCategoryApi[]
    login_id?: string | null
    created_at?: string
  }): Credential {
    const categories = (credential.categories ?? []).map((category: CredentialCategoryApi) => ({
      categoryUuid: category.categoryUuid ?? category.category_uuid ?? '',
      name: category.name ?? '',
      color: category.color ?? null
    }))

    return {
      credentialUuid: credential.credentialUuid ?? credential.credential_uuid ?? '',
      title: credential.title ?? '',
      categories,
      loginId: credential.loginId ?? credential.login_id ?? null,
      memo: credential.memo ?? null,
      createdAt: credential.createdAt ?? credential.created_at ?? ''
    }
  }

  function toRequestBody(payload: SaveCredentialPayload): Record<string, string | string[] | undefined> {
    return {
      title: payload.title,
      category_uuids: payload.categoryUuids,
      login_id: payload.loginId,
      password: payload.password,
      memo: payload.memo
    }
  }

  async function fetchCredentialList(params: CredentialListParams = {}): Promise<Credential[]> {
    const response = await authorizedFetch<ApiResponse<Credential[]>>('/api/v1/vault/credentials', {
      method: 'GET',
      query: {
        keyword: normalizeKeyword(params.keyword),
        categoryUuids: params.categoryUuids?.length ? params.categoryUuids.join(',') : undefined
      }
    })

    return response.data.map(toCredential)
  }

  async function fetchCredential(credentialUuid: string): Promise<Credential> {
    const response = await authorizedFetch<ApiResponse<Credential>>(`/api/v1/vault/credentials/${credentialUuid}`)
    return toCredential(response.data)
  }

  // 복사·표시 요청 한 번에 자격증명 한 건만 복호화한다.
  async function fetchCredentialPassword(credentialUuid: string): Promise<string> {
    const response = await authorizedFetch<ApiResponse<{ password: string }>>(
      `/api/v1/vault/credentials/${credentialUuid}/password`,
      { method: 'POST' }
    )
    if (typeof response.data?.password !== 'string') {
      throw new Error('비밀번호를 확인할 수 없습니다.')
    }
    return response.data.password
  }

  async function copyCredentialPassword(credentialUuid: string) {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const content = fetchCredentialPassword(credentialUuid).then(value => new Blob([value], { type: 'text/plain' }))
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': content })])
      return
    }
    await navigator.clipboard.writeText(await fetchCredentialPassword(credentialUuid))
  }

  async function createCredential(payload: SaveCredentialPayload): Promise<Credential> {
    const response = await authorizedFetch<ApiResponse<Credential>>('/api/v1/vault/credentials', {
      method: 'POST',
      body: toRequestBody(payload)
    })

    return toCredential(response.data)
  }

  async function updateCredential(credentialUuid: string, payload: SaveCredentialPayload): Promise<Credential> {
    const response = await authorizedFetch<ApiResponse<Credential>>(`/api/v1/vault/credentials/${credentialUuid}`, {
      method: 'PUT',
      body: toRequestBody(payload)
    })

    return toCredential(response.data)
  }

  async function removeCredential(credentialUuid: string): Promise<void> {
    await authorizedFetch<ApiResponse<null>>(`/api/v1/vault/credentials/${credentialUuid}`, {
      method: 'DELETE'
    })
  }

  return {
    fetchCredentialList,
    fetchCredential,
    fetchCredentialPassword,
    copyCredentialPassword,
    createCredential,
    updateCredential,
    removeCredential
  }
}
