"""Convert uploaded files (.txt/.md/.docx) into TipTap JSON documents."""
import io
import re

from rest_framework.exceptions import ValidationError


def _text_node(text, marks=None):
    node = {'type': 'text', 'text': text}
    if marks:
        node['marks'] = marks
    return node


def _paragraph(content, marks=None):
    if isinstance(content, str):
        content = [_text_node(content, marks)]
    return {'type': 'paragraph', 'content': content}


def _heading(level, content):
    return {
        'type': 'heading',
        'attrs': {'level': level},
        'content': content,
    }


def _bullet_list(items):
    return {
        'type': 'bulletList',
        'content': [
            {'type': 'listItem', 'content': [_paragraph(i)]}
            for i in items if i
        ],
    }


def _ordered_list(items):
    return {
        'type': 'orderedList',
        'content': [
            {'type': 'listItem', 'content': [_paragraph(i)]}
            for i in items if i
        ],
    }


def _doc(content):
    return {'type': 'doc', 'content': content}


def _parse_inline(text):
    """Parse inline markdown marks (**bold**, *italic*, __underline__)
    into TipTap content nodes."""
    nodes = []
    pattern = re.compile(
        r'(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|__[^_]+__|_[^_\s][^_]*_)'
    )
    pos = 0
    for m in pattern.finditer(text):
        if m.start() > pos:
            nodes.append(_text_node(text[pos:m.start()]))
        token = m.group(0)
        if token.startswith('**'):
            nodes.append(_text_node(token[2:-2], [{'type': 'bold'}]))
        elif token.startswith('*'):
            nodes.append(_text_node(token[1:-1], [{'type': 'italic'}]))
        elif token.startswith('__') and token.endswith('__'):
            nodes.append(_text_node(token[2:-2], [{'type': 'underline'}]))
        else:
            nodes.append(_text_node(token[1:-1], [{'type': 'underline'}]))
        pos = m.end()
    if pos < len(text):
        nodes.append(_text_node(text[pos:]))
    if not nodes:
        nodes = [_text_node('')]
    return nodes


def parse_txt(text):
    """Split text into paragraphs, preserving blank lines as separators."""
    content = []
    for raw in text.split('\n'):
        line = raw.strip()
        if line:
            content.append(_paragraph(line))
    if not content:
        content = [_paragraph('')]
    return _doc(content)


def parse_markdown(text):
    """Parse markdown to TipTap JSON with a lightweight hand-written parser.

    Supports: h1-h3, bold, italic, underline, bullet & numbered lists,
    blockquotes, and paragraphs. Simpler and more reliable than an
    HTML round-trip for our supported subset.
    """
    content = []
    lines = text.split('\n')
    i = 0
    while i < len(lines):
        line = lines[i]

        # Headings
        m = re.match(r'^(#{1,3})\s+(.*)', line)
        if m:
            level = len(m.group(1))
            content.append(_heading(level, _parse_inline(m.group(2).strip())))
            i += 1
            continue

        # Blank line
        if not line.strip():
            i += 1
            continue

        # Bullet list (consecutive - / * lines)
        if re.match(r'^[*-]\s+', line):
            items = []
            while i < len(lines) and re.match(r'^[*-]\s+', lines[i]):
                items.append(re.sub(r'^[*-]\s+', '', lines[i]).strip())
                i += 1
            content.append(_bullet_list(items))
            continue

        # Numbered list (consecutive "1." / "1. " lines)
        if re.match(r'^\d+[.)]\s+', line):
            items = []
            while i < len(lines) and re.match(r'^\d+[.)]\s+', lines[i]):
                items.append(re.sub(r'^\d+[.)]\s+', '', lines[i]).strip())
                i += 1
            content.append(_ordered_list(items))
            continue

        # Blockquote
        if line.lstrip().startswith('>'):
            quote = line.lstrip()[1:].strip()
            content.append(_paragraph(_parse_inline(quote)))
            i += 1
            continue

        # Regular paragraph
        content.append(_paragraph(_parse_inline(line.strip())))
        i += 1

    if not content:
        content = [_paragraph('')]
    return _doc(content)


def parse_docx(file):
    """Convert a .docx file to TipTap JSON."""
    import docx

    doc = docx.Document(io.BytesIO(file.read()))
    content = []

    for para in doc.paragraphs:
        style_name = (para.style.name or '').lower()
        text = para.text.strip()

        heading_level = None
        if style_name.startswith('heading') or style_name.startswith('title'):
            try:
                heading_level = int(style_name.split()[-1])
            except (ValueError, IndexError):
                heading_level = 1

        if not text and not heading_level:
            continue

        if heading_level and heading_level <= 3:
            content.append(_heading(heading_level, _parse_inline(text)))
        elif text:
            marks = []
            for run in para.runs:
                if run.bold and 'bold' not in [m.get('type') for m in marks]:
                    marks.append({'type': 'bold'})
                if run.italic and 'italic' not in [m.get('type') for m in marks]:
                    marks.append({'type': 'italic'})
                if run.underline and 'underline' not in [m.get('type') for m in marks]:
                    marks.append({'type': 'underline'})
            content.append(_paragraph(text, marks or None))

    if not content:
        content = [_paragraph('')]
    return _doc(content)


def parse_upload(file):
    """Dispatch to the correct parser based on file extension."""
    name = getattr(file, 'name', '') or ''
    ext = name.lower().rsplit('.', 1)[-1] if '.' in name else ''

    if ext == 'txt':
        try:
            text = file.read().decode('utf-8')
        except UnicodeDecodeError:
            text = file.read().decode('latin-1')
        return parse_txt(text)
    if ext in ('md', 'markdown'):
        try:
            text = file.read().decode('utf-8')
        except UnicodeDecodeError:
            text = file.read().decode('latin-1')
        return parse_markdown(text)
    if ext == 'docx':
        return parse_docx(file)
    raise ValidationError(
        'Unsupported file type. Please upload a .txt, .md, or .docx file.'
    )
