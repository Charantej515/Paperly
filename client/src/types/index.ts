export type Permission = 'creator' | 'edit' | 'view'

export interface User {
  id: number
  email: string
  first_name: string
  last_name: string
  display_name: string
  date_joined: string
}

export interface Share {
  id: number
  permission: 'view' | 'edit'
  user: User
  created_at: string
}

export interface TiptapMark {
  type: string
  [key: string]: unknown
}

export interface TiptapNode {
  type: string
  attrs?: Record<string, unknown>
  content?: TiptapNode[]
  text?: string
  marks?: TiptapMark[]
  [key: string]: unknown
}

export interface TiptapDoc {
  type: 'doc'
  content: TiptapNode[]
}

export interface DocumentListItem {
  id: number
  title: string
  creator: User
  permission: Permission
  share_count: number
  created_at: string
  updated_at: string
}

export interface DocumentDetail extends DocumentListItem {
  content: TiptapDoc | null
  shares: Share[]
}

export interface AuthTokens {
  access: string
  refresh: string
  user: User
}
