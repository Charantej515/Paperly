import { fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query/react'

const TOKEN_KEY = 'paperly_access'
const REFRESH_KEY = 'paperly_refresh'

export const tokenStore = {
  getAccess(): string | null {
    return localStorage.getItem(TOKEN_KEY)
  },
  setAccess(token: string) {
    localStorage.setItem(TOKEN_KEY, token)
  },
  getRefresh(): string | null {
    return localStorage.getItem(REFRESH_KEY)
  },
  setTokens(access: string, refresh: string) {
    localStorage.setItem(TOKEN_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}

const API_BASE =
  typeof window !== 'undefined'
    ? `${window.location.origin}/api`
    : '/api'

export const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE,
  prepareHeaders: (headers) => {
    const token = tokenStore.getAccess()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    return headers
  },
})

let isRefreshing = false
let refreshSubscribers: ((token: string) => void)[] = []

function onRefreshed(token: string) {
  refreshSubscribers.forEach((cb) => cb(token))
  refreshSubscribers = []
}

export const baseQueryWithRefresh: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions)

  if (result.error && result.error.status === 401) {
    const refresh = tokenStore.getRefresh()
    if (refresh) {
      const tryRefresh = async (): Promise<boolean> => {
        if (!isRefreshing) {
          isRefreshing = true
          try {
            const res = await fetch('/api/auth/refresh/', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh }),
            })
            const data = await res.json()
            if (res.ok && data.access) {
              tokenStore.setAccess(data.access)
              onRefreshed(data.access)
              return true
            }
            tokenStore.clear()
            return false
          } finally {
            isRefreshing = false
          }
        } else {
          return new Promise<boolean>((resolve) => {
            refreshSubscribers.push(() => resolve(true))
          })
        }
      }

      const refreshed = await tryRefresh()
      if (refreshed) {
        result = await rawBaseQuery(args, api, extraOptions)
      } else {
        tokenStore.clear()
        window.dispatchEvent(new Event('auth:logout'))
      }
    } else {
      tokenStore.clear()
      window.dispatchEvent(new Event('auth:logout'))
    }
  }

  return result
}
