import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useChat } from '../../store/chat'
import Icon from './Icon'
import MessageBubble from './MessageBubble'

interface Props {
  onAppend: (text: string, image: boolean) => void
}

function CopyAnswer({ text }: { text: string }) {
  const [label, setLabel] = useState('复制')
  useEffect(() => {
    if (label === '复制') return
    const timer = window.setTimeout(() => setLabel('复制'), 2400)
    return () => window.clearTimeout(timer)
  }, [label])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setLabel('已复制')
    } catch {
      setLabel('复制失败，请手动选择')
    }
  }

  return <button type="button" onClick={copy}><Icon name="copy" /><span role="status">{label}</span></button>
}

export default function MessageThread({ onAppend }: Props) {
  const { messages, isLoading, draft } = useChat()
  const list = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  const last = messages.at(-1)

  // 新问题主动发出后跟到底部。流式更新、图片加载和编辑区变高时尊重阅读位置。
  useLayoutEffect(() => {
    setPaused(false)
  }, [last?.id])
  useLayoutEffect(() => {
    const el = list.current
    if (paused || !el || !content.current) return
    const follow = () => { el.scrollTop = el.scrollHeight }
    follow()
    const observer = new ResizeObserver(follow)
    observer.observe(el)
    observer.observe(content.current)
    return () => observer.disconnect()
  }, [paused])

  return (
    <div className="message-thread">
      <div ref={list} className="h-full overflow-y-auto px-1" tabIndex={0} aria-label="对话内容"
        onScroll={({ currentTarget: el }) => setPaused(el.scrollHeight - el.scrollTop - el.clientHeight > 32)}>
        <div ref={content} className="py-3">
          {messages.map(msg => (
            <div key={msg.id}>
              {(msg.content || msg.attachment) && <MessageBubble message={msg} />}
              {msg.role === 'assistant' && msg.content && !msg.content.startsWith('⚠️') && msg.mode !== 'image'
                && !(isLoading && msg.id === last?.id) && (
                <div className="answer-tools subtle">
                  <CopyAnswer text={msg.content} />
                  <button type="button" onClick={() => onAppend(msg.content, false)}><Icon name="quote" />引用</button>
                  <button type="button" onClick={() => onAppend(msg.content, true)}>
                    <Icon name="image" />{draft ? '追加到生图描述' : '用这段话生图'}
                  </button>
                </div>
              )}
            </div>
          ))}
          {isLoading && (
            <p className="flow-status" role="status">
              {last?.mode === 'image' ? '正在生成图片…' : last?.content ? '正在回复…' : '正在等待回复…'}
            </p>
          )}
        </div>
      </div>
      {paused && <button type="button" className="jump-latest" onClick={() => {
        list.current?.focus({ preventScroll: true })
        setPaused(false)
      }}>
        <Icon name="down" />{isLoading ? '查看正在生成的回复' : '回到最新'}
      </button>}
    </div>
  )
}
