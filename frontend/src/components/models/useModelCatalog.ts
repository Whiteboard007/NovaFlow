import { useCallback, useEffect, useState } from 'react'
import { modelsApi, modelError, type ModelCatalog } from '../../services/models'

/** 按会话读取实际选择。切换时不把上一个会话的配置带到新页面。 */
export function useModelCatalog(active: boolean, conversationId: number | null = null) {
  const [state, setState] = useState<{
    id: number | null
    data?: ModelCatalog
    error?: string
  }>()
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => {
    setState(undefined)
    setRevision(v => v + 1)
  }, [])

  useEffect(() => {
    if (!active) return
    let disposed = false
    modelsApi.list(conversationId).then(({ data }) => {
      if (!Array.isArray(data?.models) || !data.defaults || !data.selected) {
        throw new Error('模型列表格式异常')
      }
      if (!disposed) setState({ id: conversationId, data })
    }).catch(error => {
      if (!disposed) setState({ id: conversationId, error: modelError(error, '无法读取模型列表。') })
    })
    return () => { disposed = true }
  }, [active, conversationId, revision])

  const current = active && state?.id === conversationId ? state : undefined
  return { catalog: current?.data, error: current?.error, refresh }
}