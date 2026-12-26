import { useRef, type KeyboardEvent, type RefObject } from 'react'
import Icon from './Icon'

interface Props {
  editor: RefObject<HTMLTextAreaElement | null>
  value: string
  placeholder: string
  onChange: (text: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void
}

// 两个视图共用当前草稿，展开时回车只换行。切换视图同时带回光标和选区。
function moveFocus(from: HTMLTextAreaElement, to: HTMLTextAreaElement) {
  to.focus()
  to.setSelectionRange(from.selectionStart, from.selectionEnd, from.selectionDirection)
}

export default function DraftEditor({ editor, value, placeholder, onChange, onKeyDown }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const page = useRef<HTMLTextAreaElement>(null)

  function expand() {
    dialog.current?.showModal()
    if (editor.current && page.current) moveFocus(editor.current, page.current)
  }

  return (
    <div className="draft-editor">
      <textarea ref={editor} className="draft-input" aria-label="创作内容" value={value} placeholder={placeholder}
        onChange={event => onChange(event.target.value)} onKeyDown={onKeyDown} />
      <button type="button" className="expand-draft" aria-label="展开书写" title="展开书写"
        aria-haspopup="dialog" onClick={expand}><Icon name="expand" /></button>
      <dialog ref={dialog} className="writing-page" aria-labelledby="writing-title" onClose={() => {
        if (page.current && editor.current) moveFocus(page.current, editor.current)
      }}>
        <header>
          <h2 id="writing-title">专注书写</h2>
          <button type="button" className="primary" onClick={() => dialog.current?.close()}>收起</button>
        </header>
        <textarea ref={page} aria-label="展开的创作内容" placeholder={placeholder} value={value}
          onChange={event => onChange(event.target.value)} />
        <footer className="subtle">
          <span>回车换行，收起后再发送</span>
          <span>{Array.from(value.replace(/\s/g, '')).length} 字</span>
        </footer>
      </dialog>
    </div>
  )
}
