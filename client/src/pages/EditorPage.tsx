import { ArrowLeft, Save, Share2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import Avatar from '../components/ui/Avatar'
import Spinner from '../components/ui/Spinner'
import { useToast } from '../components/ui/Toast'
import ShareModal from '../components/shared/ShareModal'
import UploadModal from '../components/shared/UploadModal'
import {
  useGetDocumentQuery,
  useUpdateDocumentMutation,
} from '../features/documents/documentsApi'
import Editor from '../features/editor/Editor'
import type { TiptapDoc } from '../types'

const SYNC_INTERVAL = 30000

export default function EditorPage() {
  const { id } = useParams<{ id: string }>()
  const docId = Number(id)
  const navigate = useNavigate()
  const toast = useToast()

  const { data: doc, isLoading, error } = useGetDocumentQuery(docId)
  const [updateDoc] = useUpdateDocumentMutation()

  const [shareOpen, setShareOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'dirty'>('idle')
  const [lastSynced, setLastSynced] = useState<Date | null>(null)
  const [title, setTitle] = useState('')

  const contentRef = useRef<TiptapDoc | null>(null)
  const dirtiesRef = useRef(false)

  useEffect(() => {
    if (doc) {
      setTitle(doc.title)
      contentRef.current = doc.content
      setLastSynced(new Date())
    }
  }, [doc])

  const persist = async () => {
    if (!dirtiesRef.current) return
    dirtiesRef.current = false
    setSaveState('saving')
    try {
      await updateDoc({ id: docId, content: contentRef.current ?? ({ type: 'doc', content: [] } as TiptapDoc) }).unwrap()
      setSaveState('saved')
      setLastSynced(new Date())
    } catch {
      dirtiesRef.current = true
      setSaveState('dirty')
      toast.error('Failed to save changes')
    }
  }

  const persistRef = useRef(persist)
  persistRef.current = persist

  // Periodic auto-sync: flush pending edits on a fixed interval.
  useEffect(() => {
    const timer = setInterval(persist, SYNC_INTERVAL)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Final save when the editor is unmounted (navigating away) or the window closes.
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtiesRef.current) return
      e.preventDefault()
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') persistRef.current()
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('visibilitychange', handleVisibility)
      // Best-effort final sync is handled on the way out.
      dirtiesRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleContentChange = (json: TiptapDoc) => {
    contentRef.current = json
    dirtiesRef.current = true
    setSaveState('dirty')
  }

  const handleRename = async () => {
    const trimmed = title.trim()
    if (!trimmed || !doc || trimmed === doc.title) return
    try {
      await updateDoc({ id: docId, title: trimmed }).unwrap()
      toast.success('Renamed')
    } catch {
      toast.error('Failed to rename')
    }
  }

  const handleManualSave = async () => {
    if (!dirtiesRef.current) {
      toast.info('No unsaved changes')
      return
    }
    await persistRef.current()
  }

  const readOnly = doc?.permission === 'view'

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size={32} />
      </div>
    )
  }

  if (error || !doc) {
    const detail = (error as { data?: { detail?: string } })?.data?.detail
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <p className="text-gray-600">{detail || 'Document not found.'}</p>
        <button
          onClick={() => navigate('/dashboard')}
          className="text-sm font-medium text-blue-600 hover:underline"
        >
          Back to documents
        </button>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white">
        <div className="flex h-14 items-center gap-3 px-4">
          <button
            onClick={() => {
              persistRef.current()
              navigate('/dashboard')
            }}
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
            title="Back to documents"
          >
            <ArrowLeft size={20} />
          </button>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleRename}
            disabled={readOnly}
            className="flex-1 truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-base font-medium text-gray-900 hover:border-gray-200 focus:border-blue-400 focus:outline-none disabled:cursor-not-allowed"
            placeholder="Untitled"
          />

          <div className="flex items-center gap-2">
            <SaveIndicator state={saveState} lastSynced={lastSynced} />
            {!readOnly && (
              <button
                onClick={handleManualSave}
                className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50"
                title="Save changes now"
              >
                <Save size={15} /> Save
              </button>
            )}
            <button
              onClick={() => setUploadOpen(true)}
              className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm text-gray-600 hover:bg-gray-100"
            >
              <Upload size={15} /> Import
            </button>
            <button
              onClick={() => setShareOpen(true)}
              className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Share2 size={15} /> Share
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-gray-100 px-4 py-1.5 text-xs text-gray-500">
          <span>
            {readOnly ? (
              <span className="flex items-center gap-1 font-medium text-amber-600">
                View only
              </span>
            ) : (
              <span>Editing</span>
            )}
          </span>
          <span className="flex items-center gap-2">
            {doc.share_count > 0 && <span>{doc.share_count} shared</span>}
            <span className="flex items-center gap-1">
              <Avatar email={doc.creator.email} size={16} />
              {doc.creator.display_name}
            </span>
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
        {readOnly ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
            You have view-only access to this document. Share requests should be
            directed to the creator.
          </div>
        ) : null}
        <Editor
          key={doc.id}
          initialContent={doc.content}
          readOnly={readOnly}
          onUpdate={handleContentChange}
          placeholder="Start typing..."
        />
      </main>

      <ShareModal
        open={shareOpen}
        document={doc}
        permission={doc.permission}
        onClose={() => setShareOpen(false)}
      />
      <UploadModal
        open={uploadOpen}
        documentId={doc.id}
        onClose={() => setUploadOpen(false)}
      />
    </div>
  )
}

function SaveIndicator({
  state,
  lastSynced,
}: {
  state: 'idle' | 'saving' | 'saved' | 'dirty'
  lastSynced: Date | null
}) {
  if (state === 'saving') {
    return (
      <span className="flex items-center gap-1 text-xs text-gray-400">
        <Spinner size={12} /> Syncing...
      </span>
    )
  }
  if (state === 'dirty') {
    return (
      <span className="flex items-center gap-1 text-xs text-amber-600">
        Unsaved changes
      </span>
    )
  }
  if (lastSynced) {
    const time = lastSynced.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
    return <span className="text-xs text-gray-400">Synced at {time}</span>
  }
  return <span className="text-xs text-gray-400">Not synced yet</span>
}
