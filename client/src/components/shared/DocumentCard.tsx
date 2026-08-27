import { FileText, MoreVertical, PenLine, Share2, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import type { DocumentListItem, Permission } from '../../types'
import Avatar from '../ui/Avatar'
import Badge from '../ui/Badge'

interface Props {
  document: DocumentListItem
  onRename: () => void
  onShare: () => void
  onUpload: () => void
  onDelete: () => void
}

const permissionBadge: Record<Permission, { label: string; tone: 'blue' | 'green' | 'amber' | 'gray' }> = {
  creator: { label: 'Creator', tone: 'blue' },
  edit: { label: 'Can edit', tone: 'green' },
  view: { label: 'View only', tone: 'amber' },
}

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr)
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return date.toLocaleDateString()
}

export default function DocumentCard({
  document,
  onRename,
  onShare,
  onUpload,
  onDelete,
}: Props) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const badge = permissionBadge[document.permission]

  return (
    <div className="group relative flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3 transition hover:border-blue-300 hover:shadow-sm">
      <button
        onClick={() => navigate(`/editor/${document.id}`)}
        className="flex flex-1 items-center gap-3 text-left"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-50">
          <FileText className="text-blue-600" size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-gray-900">
            {document.title}
          </p>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-gray-500">
            <span>Updated {timeAgo(document.updated_at)}</span>
            <span className="flex items-center gap-1">
              <Avatar email={document.creator.email} size={16} />
              {document.creator.display_name}
            </span>
          </div>
        </div>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </button>

      <div className="relative">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          aria-label="Document options"
        >
          <MoreVertical size={18} />
        </button>
        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setMenuOpen(false)}
            />
            <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
              <MenuButton
                icon={<PenLine size={15} />}
                onClick={() => { setMenuOpen(false); onRename() }}
              >
                Rename
              </MenuButton>
              <MenuButton
                icon={<Share2 size={15} />}
                onClick={() => { setMenuOpen(false); onShare() }}
              >
                Share
              </MenuButton>
              <MenuButton
                icon={<Upload size={15} />}
                onClick={() => { setMenuOpen(false); onUpload() }}
              >
                Import file
              </MenuButton>
              <div className="my-1 border-t border-gray-100" />
              <MenuButton
                icon={<Trash2 size={15} />}
                danger
                onClick={() => { setMenuOpen(false); onDelete() }}
              >
                Delete
              </MenuButton>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function MenuButton({
  icon,
  children,
  onClick,
  danger = false,
}: {
  icon: React.ReactNode
  children: React.ReactNode
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-1.5 text-sm ${
        danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-700 hover:bg-gray-50'
      }`}
    >
      {icon}
      {children}
    </button>
  )
}
