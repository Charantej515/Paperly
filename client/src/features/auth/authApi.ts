import { tokenStore } from '../../app/api'
import type { AuthTokens } from '../../types'

interface ApiError {
  detail?: string
  [key: string]: unknown
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(`/api${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) {
    const err = data as ApiError
    throw new Error(err.detail || 'Something went wrong')
  }
  return data as T
}

export async function login(
  email: string,
  password: string,
): Promise<AuthTokens> {
  const data = await postJson<{ access: string; refresh: string }>(
    '/auth/login/',
    { email, password },
  )
  const me = await fetch('/api/auth/me/', {
    headers: { Authorization: `Bearer ${data.access}` },
  })
  const user = await me.json()
  tokenStore.setTokens(data.access, data.refresh)
  return { ...data, user }
}

export async function requestOtp(email: string): Promise<{ demo_otp: string }> {
  return postJson<{ demo_otp: string }>('/auth/register/', { email })
}

export async function verifyOtp(
  email: string,
  code: string,
  first_name: string,
  last_name: string,
  password: string,
  confirm_password: string,
): Promise<AuthTokens> {
  const data = await postJson<{ access: string; refresh: string; user: AuthTokens['user'] }>(
    '/auth/verify-otp/',
    { email, code, first_name, last_name, password, confirm_password },
  )
  tokenStore.setTokens(data.access, data.refresh)
  return data
}

export function logout() {
  tokenStore.clear()
}
