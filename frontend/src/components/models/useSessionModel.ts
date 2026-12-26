import { useEffect, useState } from 'react'
import { modelError, modelsApi } from '../../services/models'
import { useModelCatalog } from './useModelCatalog'

export function useSessionModel(active: boolean, conversationId: number | null, kind: 'text' | 'image') {
  const { catalog, refresh, error } = useModelCatalog(active, conversationId)
  const [pending, setPending] = useState({ text: '', image: '' })
  const [switching, setSwitching] = useState(false)
  const [failure, setFailure] = useState('')

  useEffect(() => {
    setPending({ text: '', image: '' })
  }, [conversationId])
  useEffect(() => { setFailure('') }, [conversationId, kind])

  const value = conversationId == null ? pending[kind] : catalog?.selected[kind] || ''
  const fallback = catalog?.models.find(item => item.id === catalog.defaults[kind])
  const selected = value ? catalog?.models.find(item => item.id === value) : fallback
  const unavailable = !!catalog && !selected?.enabled

  async function choose(modelId: string) {
    setFailure('')
    if (conversationId === null) {
      setPending(prev => ({ ...prev, [kind]: modelId }))
      return
    }
    setSwitching(true)
    try {
      await modelsApi.switchSession(conversationId, kind, modelId || null)
      refresh()
    } catch (err) {
      setFailure(modelError(err, '切换失败，仍保留原模型。'))
    } finally {
      setSwitching(false)
    }
  }

  return {
    catalog, value, choose, refresh, error, failure, unavailable, switching,
    resetLabel: (conversationId === null ? '默认 · ' : '跟随账号默认 · ') + (fallback?.name || '未配置'),
    modelId: conversationId === null && value ? value : undefined,
  }
}