import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Header from '../components/workspace/Header'
import Icon from '../components/workspace/Icon'
import { useChat } from '../store/chat'
import { useAuth } from '../store/auth'
import type { Conversation } from '../services/history'

const modes = { chat: '对话', image: '生图', knowledge: '知识库' }
const covers = { image: 'sea', chat: 'orange', knowledge: 'night' }

function dateLabel(item: Conversation) {
  const date = new Date(item.last_message_at || item.created_at)
  if (!Number.isFinite(date.getTime())) return { day: '日期未知', time: '' }
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  const day = date.toDateString() === today.toDateString() ? '今天'
    : date.toDateString() === yesterday.toDateString() ? '昨天'
    : date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })
  return { day, time: date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) }
}

function titleOf(item: Conversation) {
  return item.title || '会话 ' + item.id
}

function EntryTitle({ title, query }: { title: string, query: string }) {
  const start = title.toLowerCase().indexOf(query)
  if (!query || start < 0) return title
  const end = start + query.length
  return <>{title.slice(0, start)}<mark>{title.slice(start, end)}</mark>{title.slice(end)}</>
}

function Entries({ recent = false }: { recent?: boolean }) {
  const {
    historyStatus, loadConversations, conversations, loadConversation,
    updateConversationTitle, deleteConversation, isLoading, hasDraft,
  } = useChat()
  const navigate = useNavigate()
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [pending, setPending] = useState<number | null>(null)
  const busy = pending !== null
  const [error, setError] = useState('')
  function clearSearch() {
    setQuery('')
    search.current?.focus()
  }

  function finishEdit() {
    setEditing(null)
    setError('')
    document.getElementById('rename-' + editing)?.focus()
  }

  async function act(item: Conversation, action: 'open' | 'rename' | 'delete') {
    setError('')
    setPending(item.id)
    try {
      if (action === 'rename') {
        if (title.trim() !== item.title) await updateConversationTitle(item.id, title.trim())
        finishEdit()
      } else if (action === 'delete') {
        if (window.confirm('删除这段对话？此操作无法撤销，已整理的长期记忆可能仍会保留。')) await deleteConversation(item.id)
      } else {
        await loadConversation(item.id)
        navigate('/workspace')
      }
    } catch {
      setError('操作失败，请稍后再试。')
    } finally {
      setPending(null)
    }
  }
  const term = query.trim().toLowerCase()
  const list = recent ? conversations.slice(0, 3)
    : conversations.filter(item => titleOf(item).toLowerCase().includes(term))
  return (
    <>
      {!recent && (conversations.length > 0 || query) && <>
        <div className="history-search">
          <Icon name="search" />
          <input ref={search} aria-label="搜索对话标题" placeholder="搜索对话标题" value={query}
            readOnly={editing !== null} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape' && !event.nativeEvent.isComposing && editing === null) clearSearch()
            }} />
          {query && editing === null &&
            <button aria-label="清空搜索" onClick={clearSearch}><Icon name="close" /></button>}
        </div>
        {term && conversations.length > 0 && <p role="status" className="subtle mt-3">
          {list.length ? `找到 ${list.length} 段对话` : '没有匹配的标题，试试换个词。'}
        </p>}
      </>}
      {error && editing === null && <p role="alert">{error}</p>}
      {historyStatus === 'error' ? (
        <p role="alert" className="subtle mt-6">
          {conversations.length ? '未能刷新，仍显示上次读取的记录。' : '暂时无法读取对话记录。'}
          <button className="underline" onClick={loadConversations}>重试</button>
        </p>
      ) : !conversations.length && (
        <p className="subtle mt-6" role="status">{historyStatus === 'loading'
          ? '正在读取对话…'
          : recent ? '这里会留下你写过的文字、画过的图，还有没想完的问题。' : '还没有对话。可以从一个一直好奇的问题开始。'}</p>
      )}
      <div className={recent ? 'recent-list' : 'trail'}>
        {list.map((item, index) => {
          const mode = item.mode === 'image' || item.mode === 'knowledge' ? item.mode : 'chat'
          const { day, time } = dateLabel(item)
          const firstOfDay = index === 0 || dateLabel(list[index - 1]).day !== day
          return (
            <div key={item.id} className="min-w-0">
              {!recent && firstOfDay && <h2 className="trail-label">{day}</h2>}
              <div className={`flex items-center gap-3 py-4 ${recent ? '' : 'trail-row'}`}>
                <button className="entry" disabled={busy || isLoading || editing !== null} onClick={() => act(item, 'open')}>
                  <img src={`/${covers[mode]}.webp`} alt="" />
                  <span className="min-w-0">
                    <span className="block truncate" title={titleOf(item)}>
                      <EntryTitle title={titleOf(item)} query={term} />
                    </span>
                    <span className="subtle flex items-center gap-2 mt-2">
                      {pending === item.id ? <span role="status">正在处理…</span> : <>
                        <Icon name={mode} />{modes[mode]}{(recent ? day : time) && ' · ' + (recent ? day : time)}
                        {hasDraft(item.id) && <span className="draft-tag">草稿</span>}
                      </>}
                    </span>
                  </span>
                </button>
                {!recent && <>
                  <button className="subtle" id={'rename-' + item.id}
                    disabled={editing !== item.id && (busy || editing !== null)}
                    aria-expanded={editing === item.id} onClick={() => {
                      if (editing === item.id) {
                        if (!busy) finishEdit()
                        return
                      }
                      setError('')
                      setEditing(item.id)
                      setTitle(item.title || '')
                    }}>改名</button>
                  <button className="subtle" disabled={busy || isLoading || editing !== null} onClick={() => act(item, 'delete')}>删除</button>
                </>}
              </div>
              {editing === item.id && <form className="edit-title" onSubmit={event => {
                event.preventDefault()
                if (!busy && title.trim()) void act(item, 'rename')
              }} onKeyDown={event => {
                if (event.key === 'Escape' && !event.nativeEvent.isComposing && !busy) finishEdit()
              }}>
                <input autoFocus aria-label="新对话标题" value={title} readOnly={busy}
                  onFocus={event => event.target.select()} onChange={event => setTitle(event.target.value)} />
                <button type="submit" className="primary" disabled={busy || !title.trim()}>保存</button>
                <button type="button" className="subtle" disabled={busy} onClick={finishEdit}>取消</button>
                {error && <p role="alert">{error}</p>}
              </form>}
            </div>
          )
        })}
      </div>
    </>
  )
}

export function Recent() {
  const { isAuthenticated } = useAuth()
  return (
    <section className="recent">
      <div className="flex justify-between items-center">
        <h2>最近创作</h2>
        <Link className="subtle flex gap-2" to="/history">查看全部 <Icon name="right" /></Link>
      </div>
      {isAuthenticated ? <Entries recent /> : <Link className="mt-5 inline-block" to="/login">登录后，在这里找回你的对话 →</Link>}
      <footer className="site-note">
        <span>保持好奇，独立思考，自由创造。</span>
        <Link to="/about">关于星流 ↗</Link>
      </footer>
    </section>
  )
}

export default function History() {
  const { startNewConversation, isLoading, hasDraft } = useChat()
  const navigate = useNavigate()
  return (
    <>
      <Header active="/history" />
      <main className="max-w-4xl mx-auto px-5 my-10">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl">历史对话</h1>
          <button className="primary" disabled={isLoading} onClick={() => { startNewConversation(); navigate('/workspace') }}>{hasDraft(null) ? '继续草稿' : '新建对话'}</button>
        </div>
        <Entries />
      </main>
    </>
  )
}
