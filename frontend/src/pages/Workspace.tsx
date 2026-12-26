import Header from '../components/workspace/Header'
import ChatArea from '../components/workspace/ChatArea'
import KnowledgeContainer from '../components/Knowledge'
import { useChat } from '../store/chat'
import { Recent } from './History'

export function KnowledgePage() {
  return (
    <div className="flex h-dvh flex-col">
      <Header active="/knowledge" />
      <main className="mx-auto w-full max-w-5xl flex-1 overflow-hidden"><KnowledgeContainer /></main>
    </div>
  )
}

export default function Workspace() {
  const { messages } = useChat()
  const fresh = messages.length === 0
  return (
    <>
      <div className={fresh ? 'landscape hero' : 'flex h-dvh flex-col'}>
        <Header />
        <ChatArea />
      </div>
      {fresh && <Recent />}
    </>
  )
}