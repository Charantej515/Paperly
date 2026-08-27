import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'

import { store } from '../../app/store'
import { tokenStore } from '../../app/api'
import { paperlyApi } from './documentsApi'

const mockDocs = [
  {
    id: 1,
    title: 'Welcome to Paperly',
    creator: {
      id: 1,
      email: 'owner@test.com',
      first_name: 'Denise',
      last_name: 'Owens',
      display_name: 'Denise Owens',
      date_joined: '2026-01-01T00:00:00Z',
    },
    permission: 'creator',
    share_count: 0,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

describe('documentsApi', () => {
  beforeEach(() => {
    tokenStore.setTokens('mock-access', 'mock-refresh')
    globalThis.fetch = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify(mockDocs), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    ) as unknown as typeof fetch
  })

  afterEach(() => {
    store.dispatch(paperlyApi.util.resetApiState())
    tokenStore.clear()
    vi.restoreAllMocks()
  })

  it('fetches the document list from the correct endpoint with auth', async () => {
    store.dispatch(paperlyApi.endpoints.getDocuments.initiate(undefined))

    const action = await vi.waitFor(() => {
      const state = store.getState()
      const result = paperlyApi.endpoints.getDocuments.select()(state)
      expect(result.status, JSON.stringify(result.error)).toBe('fulfilled')
      return result
    })

    // The query resolved with the mocked documents.
    expect(action.data).toEqual(mockDocs)

    // fetchBaseQuery passes a Request object to fetch; verify its URL and auth.
    const calls = vi.mocked(fetch).mock.calls
    const request = calls[0][0] as Request
    expect(request.url).toContain('/api/documents/')
    expect(request.headers.get('Authorization')).toBe('Bearer mock-access')
  })
})
