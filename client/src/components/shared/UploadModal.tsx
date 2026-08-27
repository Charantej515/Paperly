import { FileText, UploadCloud, X } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'

import { useUploadFileMutation } from '../../features/documents/documentsApi'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { useToast } from '../ui/Toast'

interface Props {
  open: boolean
  documentId: number
  onClose: () => void
}

const ACCEPTED = '.txt,.md,.markdown,.docx'
const MAX_SIZE = 5 * 1024 * 1024

export default function UploadModal({ open, documentId, onClose }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const [upload, { isLoading }] = useUploadFileMutation()
  const toast = useToast()

  const validate = (f: File): string | null => {
    const ext = f.name.split('.').pop()?.toLowerCase()
    if (!['txt', 'md', 'markdown', 'docx'].includes(ext ?? '')) {
      return 'Unsupported file type. Use .txt, .md, or .docx.'
    }
    if (f.size > MAX_SIZE) {
      return 'File is too large. Maximum size is 5MB.'
    }
    return null
  }

  const handleFile = (f: File) => {
    const error = validate(f)
    if (error) {
      toast.error(error)
      setFile(null)
      return
    }
    setFile(f)
  }

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const f = e.dataTransfer.files?.[0]
    if (f) handleFile(f)
  }

  const handleImport = async () => {
    if (!file) return
    try {
      await upload({ id: documentId, file }).unwrap()
      toast.success(`"${file.name}" imported`)
      setFile(null)
      onClose()
    } catch (err) {
      const detail = (err as { data?: { detail?: string } })?.data?.detail
      toast.error(detail || 'Import failed')
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Import file">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleFile(f)
          e.target.value = ''
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
          dragOver ? 'border-blue-400 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
        }`}
      >
        <UploadCloud
          className={dragOver ? 'text-blue-500' : 'text-gray-400'}
          size={32}
        />
        <p className="mt-2 text-sm font-medium text-gray-700">
          Drag & drop a file, or click to browse
        </p>
        <p className="mt-1 text-xs text-gray-400">
          Supports .txt, .md, or .docx · Max 5MB
        </p>
      </div>

      {file && (
        <div className="mt-3 flex items-center gap-3 rounded-lg bg-gray-50 p-3">
          <FileText className="text-blue-600" size={20} />
          <div className="flex-1">
            <p className="text-sm font-medium text-gray-900">{file.name}</p>
            <p className="text-xs text-gray-500">
              {(file.size / 1024).toFixed(0)} KB
            </p>
          </div>
          <button
            onClick={() => setFile(null)}
            className="rounded p-1 text-gray-400 hover:bg-gray-200"
            aria-label="Remove file"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleImport} disabled={!file || isLoading}>
          {isLoading ? 'Importing...' : 'Import & replace'}
        </Button>
      </div>
      <p className="mt-2 text-xs text-gray-400">
        Importing replaces the current document content with the parsed file.
      </p>
    </Modal>
  )
}
