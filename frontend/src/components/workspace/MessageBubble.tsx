import { useEffect, useRef } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import mediumZoom from 'medium-zoom'
import type { Message } from '../../store/chat'
import { useChat } from '../../store/chat'

interface Props {
  message: Message
}

/** 检测是否为图片 URL */
function isImageUrl(text: string): boolean {
  if (!text) return false
  const trimmed = text.trim()
  // 匹配图片扩展名
  if (/\.(png|jpg|jpeg|gif|webp|svg|bmp)(\?.*)?$/i.test(trimmed)) return true
  // 匹配 Markdown 图片语法
  if (/^!\[.*\]\(https?:\/\/.+\)/i.test(trimmed)) return true
  // 匹配包含常见图片服务关键词的 URL
  if (/https?:\/\/.+\.(png|jpg|jpeg|gif|webp|svg|bmp)/i.test(trimmed.split('\n')[0])) return true
  return false
}

/** 提取图片 URL（支持纯 URL 和 Markdown 格式） */
function extractImageUrl(text: string): string {
  const trimmed = text.trim()
  // 如果是 Markdown 格式 ![](url)，提取 url
  const mdMatch = trimmed.match(/!\[.*\]\((https?:\/\/[^)]+)\)/)
  if (mdMatch) return mdMatch[1]
  // 否则返回纯 URL
  return trimmed.split('\n')[0].trim()
}

export default function MessageBubble({ message }: Props) {
  const isUser = message.role === 'user'
  const content = message.content || ''
  const containerRef = useRef<HTMLDivElement>(null)
  const { isLoading, messages } = useChat()

  // 判断是否为最后一条助手消息且正在加载（流式传输中）
  const isLastAssistantMessage = !isUser && messages.length > 0 && messages[messages.length - 1].id === message.id
  const isStreaming = isLoading && isLastAssistantMessage && !isUser

  // 判断是否需要作为图片渲染
  const shouldRenderAsImage = !isUser && !content.startsWith('⚠️') && (isImageUrl(content) ||
    (message.mode === 'image' && /^(https?:\/\/|\/|data:image\/)/i.test(content)))

  // 为 Markdown 渲染的图片添加缩放功能
  useEffect(() => {
    if (containerRef.current) {
      const images = containerRef.current.querySelectorAll<HTMLImageElement>('img:not(.no-zoom)')
      if (images.length > 0) {
        const zoom = mediumZoom(images, {
          background: 'rgba(0, 0, 0, 0.8)',
          margin: 24,
          scrollOffset: 40,
        })
        return () => zoom.detach()
      }
    }
  }, [content])

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`min-w-0 max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-aurora text-white shadow-md shadow-purple-500/15'
            : 'border border-slate-200 bg-white/80 text-slate-800 shadow-sm backdrop-blur-sm'
        }`}
      >
        {/* 附件标记 */}
        {message.attachment && (
          <div
            className={`mb-2 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] ${
              isUser ? 'bg-white/20 text-white/80' : 'bg-slate-100 text-slate-500'
            }`}
          >
            附件 · {message.attachment}
          </div>
        )}

        {/* 内容渲染 */}
        {shouldRenderAsImage ? (
          <div ref={containerRef}>
            <img
              src={extractImageUrl(content)}
              alt="AI 生成图片"
              className="max-w-full rounded-xl shadow-md cursor-zoom-in"
              style={{ maxHeight: '400px', objectFit: 'contain' }}
              onError={(e) => {
                // 图片加载失败时回退到 Markdown 渲染
                const target = e.currentTarget as HTMLImageElement
                target.style.display = 'none'
                const fallback = target.nextElementSibling as HTMLElement
                if (fallback) fallback.style.display = 'block'
              }}
            />
            <div style={{ display: 'none' }} className="prose prose-sm max-w-none break-words">
              <Markdown remarkPlugins={[remarkGfm]}>{content}</Markdown>
            </div>
          </div>
        ) : (
          <div
            ref={containerRef}
            className={`prose prose-sm max-w-none wrap-anywhere
              prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0
              prose-pre:rounded-lg prose-pre:bg-slate-900 prose-pre:p-3
              prose-img:rounded-xl prose-img:shadow-md prose-img:cursor-zoom-in
              prose-headings:font-semibold
              ${isUser
                ? 'prose-invert prose-headings:text-white prose-p:text-white prose-a:text-white/90 prose-strong:text-white prose-code:text-white/80 prose-pre:bg-black/20'
                : 'prose-slate'
              }`}
          >
            <Markdown remarkPlugins={[remarkGfm]}>{content}</Markdown>
            {/* 流式传输光标 */}
            {isStreaming && (
              <span className="inline-block w-0.5 h-4 bg-current animate-pulse ml-0.5 align-text-bottom" />
            )}
          </div>
        )}

        {/* 时间戳 */}
        <p className={`mt-1.5 text-[10px] ${isUser ? 'text-white/50' : 'text-slate-400'}`}>
          {new Date(message.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  )
}