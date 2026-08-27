import { Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import Header from '../components/layout/Header'
import DocumentCard from '../components/shared/DocumentCard'
import ShareModal from '../components/shared/ShareModal'
import UploadModal from '../components/shared/UploadModal'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Spinner from '../components/ui/Spinner'
import { useToast } from '../components/ui/Toast'
import {
  useCreateDocumentMutation,
  useDeleteDocumentMutation,
  useGetDocumentQuery,
  useGetDocumentsQuery,
  useUpdateDocumentMutation,
} from '../features/documents/documentsApi'
import type { DocumentListItem } from '../types'

type Tab = 'owned' | 'shared'

export default function DashboardPage() {
  const { data: documents, isLoading, error } = useGetDocumentsQuery()
  const [createDoc] = useCreateDocumentMutation()
  const [deleteDoc] = useDeleteDocumentMutation()
  const [updateDoc] = useUpdateDocumentMutation()
  const navigate = useNavigate()
  const toast = useToast()

  const [tab, setTab] = useState<Tab>('owned')
  const [search, setSearch] = useState('')

  const [activeDoc, setActiveDoc] = useState<DocumentListItem | null>(null)
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [shareOpen, setShareOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const { data: activeDetail } = useGetDocumentQuery(activeDoc?.id ?? 0, {
    skip: !shareOpen || !activeDoc,
  })

  const filtered = (documents ?? []).filter((d) =>
    d.title.toLowerCase().includes(search.toLowerCase()),
  )
  const owned = filtered.filter((d) => d.permission === 'creator')
  const shared = filtered.filter((d) => d.permission !== 'creator')

  const handleCreate = async () => {
    try {
      const doc = await createDoc({ title: 'Untitled' }).unwrap()
      navigate(`/editor/${doc.id}`)
    } catch {
      toast.error('Failed to create document')
    }
  }

  const openRename = (doc: DocumentListItem) => {
    setActiveDoc(doc)
    setRenameValue(doc.title)
    setRenameOpen(true)
  }

  const handleRename = async () => {
    if (!activeDoc) return
    const title = renameValue.trim() || 'Untitled'
    try {
      await updateDoc({ id: activeDoc.id, title }).unwrap()
      setRenameOpen(false)
    } catch {
      toast.error('Failed to rename')
    }
  }

  const handleDelete = async () => {
    if (!activeDoc) return
    setDeleting(true)
    try {
      await deleteDoc(activeDoc.id).unwrap()
      toast.success('Document deleted')
      setDeleteOpen(false)
    } catch (err) {
      const detail = (err as { data?: { detail?: string } })?.data?.detail
      toast.error(detail || 'Failed to delete')
    } finally {
      setDeleting(false)
    }
  }

  if (error) {
    const msg = (error as { data?: { detail?: string } })?.data?.detail
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="mx-auto max-w-3xl px-4 py-10 text-center">
          <p className="text-sm text-red-600">
            {msg || 'Failed to load documents.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-gray-900">Documents</h1>
          <Button onClick={handleCreate}>
            <Plus size={16} /> New document
          </Button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex rounded-lg border border-gray-200 bg-white p-0.5">
            <TabButton
              active={tab === 'owned'}
              onClick={() => setTab('owned')}
              label="Owned"
              count={owned.length}
            />
            <TabButton
              active={tab === 'shared'}
              onClick={() => setTab('shared')}
              label="Shared with me"
              count={shared.length}
            />
          </div>
          <div className="relative w-56">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="w-full rounded-lg border border-gray-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Spinner />
            </div>
          )}

          {!isLoading && tab === 'owned' && owned.length === 0 && (
            <EmptyState
              onAction={handleCreate}
              text="No owned documents yet"
            />
          )}
          {!isLoading && tab === 'shared' && shared.length === 0 && (
            <div className="rounded-lg bg-white py-12 text-center text-sm text-gray-500">
              No documents shared with you.
            </div>
          )}

          {(tab === 'owned' ? owned : shared).map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              onRename={() => openRename(doc)}
              onShare={() => {
                setActiveDoc(doc)
                setShareOpen(true)
              }}
              onUpload={() => {
                setActiveDoc(doc)
                setUploadOpen(true)
              }}
              onDelete={() => {
                setActiveDoc(doc)
                setDeleteOpen(true)
              }}
            />
          ))}
        </div>
      </main>

      {/* Rename modal */}
      <Modal
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename document"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleRename()
          }}
          className="space-y-4"
        >
          <Input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            placeholder="Document title"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              type="button"
              onClick={() => setRenameOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>

      {/* Share modal */}
      <ShareModal
        open={shareOpen}
        document={activeDetail}
        permission={activeDoc?.permission ?? 'view'}
        onClose={() => setShareOpen(false)}
      />

      {/* Upload modal */}
      {activeDoc && (
        <UploadModal
          open={uploadOpen}
          documentId={activeDoc.id}
          onClose={() => setUploadOpen(false)}
        />
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteOpen}
        title="Delete document"
        message={`Delete "${activeDoc?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onClose={() => setDeleteOpen(false)}
        loading={deleting}
      />
    </div>
  )
}

function TabButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean
  onClick: () => void
  label: string
  count: number
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
        active ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'
      }`}
    >
      {label} <span className="text-xs opacity-70">({count})</span>
    </button>
  )
}

function EmptyState({ onAction, text }: { onAction: () => void; text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-gray-300 bg-white py-16 text-center">
      <p className="text-sm text-gray-500">{text}</p>
      <button
        onClick={onAction}
        className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline"
      >
        <Plus size={15} /> Create one now
      </button>
    </div>
  )
}
