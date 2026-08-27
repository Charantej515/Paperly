import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import { useEffect, useRef } from 'react'

import type { TiptapDoc } from '../../types'
import Toolbar from './Toolbar'

interface Props {
  initialContent: TiptapDoc | null
  readOnly?: boolean
  onUpdate?: (json: TiptapDoc) => void
  placeholder?: string
}

export default function Editor({
  initialContent,
  readOnly = false,
  onUpdate,
  placeholder,
}: Props) {
  const onUpdateRef = useRef(onUpdate)
  onUpdateRef.current = onUpdate
  const lastEmittedRef = useRef<string | null>(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
    ],
    content: initialContent ?? { type: 'doc', content: [] },
    editable: !readOnly,
    editorProps: {
      attributes: {
        class:
          'prose max-w-none focus:outline-none min-h-[55vh] text-gray-900 text-[15px]',
        ...(placeholder
          ? { 'data-placeholder': placeholder }
          : {}),
      },
    },
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON() as unknown as TiptapDoc
      lastEmittedRef.current = JSON.stringify(json)
      onUpdateRef.current?.(json)
    },
  })

  useEffect(() => {
    if (!editor) return
    const editable = !readOnly
    if (editor.isEditable !== editable) {
      editor.setEditable(editable)
    }
  }, [editor, readOnly])

  // Sync the editor when the document content changes on the server
  // (e.g. after a file import) without clobbering in-progress typing.
  useEffect(() => {
    if (!editor || !initialContent) return
    const incoming = JSON.stringify(initialContent)
    if (incoming === lastEmittedRef.current) return
    editor.commands.setContent(initialContent)
    lastEmittedRef.current = incoming
  }, [editor, initialContent])

  if (!editor) {
    return <div className="min-h-[55vh] animate-pulse bg-gray-50" />
  }

  return (
    <div className="flex flex-col gap-2">
      <Toolbar editor={editor} readOnly={readOnly} />
      <EditorContent editor={editor} />
    </div>
  )
}
