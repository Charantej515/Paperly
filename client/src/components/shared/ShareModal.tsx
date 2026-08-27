import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'

import {
  useLazySearchUsersQuery,
  useRevokeShareMutation,
  useShareDocumentMutation,
} from '../../features/documents/documentsApi'
import type { DocumentDetail, Permission } from '../../types'
import Avatar from '../ui/Avatar'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { useToast } from '../ui/Toast'

interface Props {
  open: boolean
  document: DocumentDetail | undefined
  permission: Permission
  onClose: () => void
}

export default function ShareModal({ open, document, permission, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [email, setEmail] = useState('')
  const [perm, setPerm] = useState<'view' | 'edit'>('view')
  const [searchUsers, { data: results, isFetching }] = useLazySearchUsersQuery()
  const [share, { isLoading: sharing }] = useShareDocumentMutation()
  const [revoke, { isLoading: revoking }] = useRevokeShareMutation()
  const toast = useToast()

  useEffect(() => {
    if (!open) {
      setQuery('')
      setEmail('')
      return
    }
  }, [open])

  const canManage = permission === 'creator'

  const handleAdd = async () => {
    if (!document || !email) return
    try {
      await share({ id: document.id, email, permission: perm }).unwrap()
      toast.success('Access granted')
      setEmail('')
      setQuery('')
    } catch (err) {
      const detail = (err as { data?: { detail?: string } })?.data?.detail
      toast.error(detail || 'Failed to share')
    }
  }

  const handleRevoke = async (userId: number) => {
    if (!document) return
    try {
      await revoke({ id: document.id, user_id: userId }).unwrap()
      toast.success('Access revoked')
    } catch (err) {
      const detail = (err as { data?: { detail?: string } })?.data?.detail
      toast.error(detail || 'Failed to revoke')
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Share document">
      {!document ? (
        <p className="text-sm text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-4">
          {/* Creator */}
          <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-2.5">
            <Avatar email={document.creator.email} size={32} />
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">
                {document.creator.display_name}
              </p>
              <p className="text-xs text-gray-500">{document.creator.email}</p>
            </div>
            <Badge tone="blue">Creator</Badge>
          </div>

          {/* Existing shares */}
          {document.shares.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase text-gray-400">
                People with access
              </p>
              {document.shares.map((share) => (
                <div
                  key={share.id}
                  className="flex items-center gap-3 rounded-lg border border-gray-100 p-2.5"
                >
                  <Avatar email={share.user.email} size={32} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">
                      {share.user.display_name}
                    </p>
                    <p className="text-xs text-gray-500">{share.user.email}</p>
                  </div>
                  <Badge tone={share.permission === 'edit' ? 'green' : 'amber'}>
                    {share.permission === 'edit' ? 'Can edit' : 'View only'}
                  </Badge>
                  {canManage && (
                    <button
                      onClick={() => handleRevoke(share.user.id)}
                      disabled={revoking}
                      className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                      title="Revoke access"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {canManage ? (
            <div className="border-t border-gray-100 pt-3">
              <p className="text-xs font-medium uppercase text-gray-400">
                Add people
              </p>
              <div className="mt-2 flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    size={16}
                  />
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      if (e.target.value.trim()) {
                        searchUsers(e.target.value.trim())
                      }
                    }}
                    placeholder="Search users by email..."
                    className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <select
                  value={perm}
                  onChange={(e) => setPerm(e.target.value as 'view' | 'edit')}
                  className="rounded-lg border border-gray-300 px-2 py-2 text-sm"
                >
                  <option value="view">View</option>
                  <option value="edit">Edit</option>
                </select>
                <Button size="sm" onClick={handleAdd} disabled={sharing || !email}>
                  {sharing ? '...' : 'Add'}
                </Button>
              </div>

              {isFetching && (
                <p className="mt-2 text-xs text-gray-400">Searching...</p>
              )}

              {results && results.length > 0 && (
                <div className="mt-2 overflow-hidden rounded-lg border border-gray-200">
                  {results.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => {
                        setEmail(user.email)
                        setQuery(user.display_name || user.email)
                      }}
                      className="flex w-full items-center gap-2 border-b border-gray-100 bg-white px-3 py-2 text-left text-sm hover:bg-gray-50"
                    >
                      <Avatar email={user.email} size={24} />
                      <span className="text-gray-900">{user.display_name}</span>
                      <span className="text-xs text-gray-400">{user.email}</span>
                    </button>
                  ))}
                </div>
              )}

              {email && (
                <div className="mt-2 flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2">
                  <span className="text-sm text-blue-800">Invite: {email}</span>
                  <span className="text-xs font-medium text-blue-600">
                    as {perm === 'edit' ? 'editor' : 'viewer'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500">
              Only the creator can manage access to this document.
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}
