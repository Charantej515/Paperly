import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Underline,
  Undo2,
} from 'lucide-react'
import type { Editor } from '@tiptap/react'

interface Props {
  editor: Editor
  readOnly?: boolean
}

interface ToolButton {
  label: string
  icon: typeof Bold
  isActive: (editor: Editor) => boolean
  action: (editor: Editor) => void
}

const tools: ToolButton[] = [
  {
    label: 'Bold',
    icon: Bold,
    isActive: (e) => e.isActive('bold'),
    action: (e) => e.chain().focus().toggleBold().run(),
  },
  {
    label: 'Italic',
    icon: Italic,
    isActive: (e) => e.isActive('italic'),
    action: (e) => e.chain().focus().toggleItalic().run(),
  },
  {
    label: 'Underline',
    icon: Underline,
    isActive: (e) => e.isActive('underline'),
    action: (e) => e.chain().focus().toggleUnderline().run(),
  },
  {
    label: 'Heading 1',
    icon: Heading1,
    isActive: (e) => e.isActive('heading', { level: 1 }),
    action: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    label: 'Heading 2',
    icon: Heading2,
    isActive: (e) => e.isActive('heading', { level: 2 }),
    action: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    label: 'Heading 3',
    icon: Heading3,
    isActive: (e) => e.isActive('heading', { level: 3 }),
    action: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    label: 'Bullet list',
    icon: List,
    isActive: (e) => e.isActive('bulletList'),
    action: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    label: 'Numbered list',
    icon: ListOrdered,
    isActive: (e) => e.isActive('orderedList'),
    action: (e) => e.chain().focus().toggleOrderedList().run(),
  },
]

export default function Toolbar({ editor, readOnly = false }: Props) {
  if (readOnly) return null
  return (
    <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5">
      {tools.map((tool) => {
        const Icon = tool.icon
        const active = tool.isActive(editor)
        return (
          <button
            key={tool.label}
            title={tool.label}
            onClick={() => tool.action(editor)}
            className={`rounded p-1.5 transition-colors ${
              active
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-600 hover:bg-gray-200'
            }`}
            type="button"
          >
            <Icon size={17} />
          </button>
        )
      })}
      <span className="mx-1 h-5 w-px bg-gray-300" />
      <button
        title="Undo"
        onClick={() => editor.chain().focus().undo().run()}
        className="rounded p-1.5 text-gray-600 hover:bg-gray-200"
        type="button"
      >
        <Undo2 size={17} />
      </button>
      <button
        title="Redo"
        onClick={() => editor.chain().focus().redo().run()}
        className="rounded p-1.5 text-gray-600 hover:bg-gray-200"
        type="button"
      >
        <Redo2 size={17} />
      </button>
    </div>
  )
}
