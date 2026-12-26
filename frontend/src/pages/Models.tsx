import { useState } from 'react'
import Header from '../components/workspace/Header'
import Icon from '../components/workspace/Icon'
import ModelEditor from '../components/models/ModelEditor'
import ModelSelect from '../components/models/ModelSelect'
import { useModelCatalog } from '../components/models/useModelCatalog'
import { kinds, modelsApi, protocols, modelError, type ModelItem, type ModelUse } from '../services/models'
import './models.css'

const purposes: [ModelUse, string][] = [
  ['text', '对话与查资料'], ['image', '图像生成'], ['video', '视频生成'], ['memory', '长期记忆摘要'],
]
const filters = { all: '全部', mine: '我添加的', ...kinds }

export default function Models() {
  const { catalog, error, refresh } = useModelCatalog(true)
  const [filter, setFilter] = useState<keyof typeof filters>('all')
  const [editor, setEditor] = useState<{ item?: ModelItem } | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [failure, setFailure] = useState('')
  const [testing, setTesting] = useState('')
  const [result, setResult] = useState<{ id: string; text: string; failed: boolean }>()
  const models = catalog?.models
    .filter(item => filter === 'mine' ? !item.builtin : filter === 'all' || item.kind === filter)
    .sort((a, b) => Number(a.builtin) - Number(b.builtin)) || []

  async function setDefault(kind: ModelUse, id: string) {
    setSaving(true)
    setFailure('')
    setMessage('')
    try {
      await modelsApi.setDefault(kind, id || null)
      setMessage(id ? '已更新账号默认模型。' : '已恢复系统默认模型。')
      refresh()
    } catch (err) {
      setFailure(modelError(err, '默认模型未更新，请重试。'))
    } finally {
      setSaving(false)
    }
  }

  async function test(item: ModelItem) {
    setTesting(item.id)
    setResult(undefined)
    try {
      const { data } = await modelsApi.test(item.id)
      const text = !data.connected ? '连接失败' : data.available === true
        ? '连接成功，目录中包含该模型。'
        : data.available === false ? '地址可达，目录中未找到这个 ID。' : data.message || '地址可达，未能确认模型可用性。'
      setResult({ id: item.id, text, failed: !data.connected || data.available === false })
    } catch (err) {
      setResult({ id: item.id, text: modelError(err, '连接失败，请检查地址和密钥。'), failed: true })
    } finally {
      setTesting('')
    }
  }

  return (
    <>
      <Header active="/models" />
      <main className="models-page">
        <div className="models-title">
          <div>
            <h1>模型中心</h1>
            <p>设置账号默认模型，不影响单独选过模型的对话。</p>
          </div>
          <button className="primary" onClick={() => setEditor({})}><Icon name="plus" />添加模型</button>
        </div>
        {error ? (
          <p role="alert">{error} <button onClick={refresh} className="underline">重新加载</button></p>
        ) : !catalog ? <p role="status">正在读取模型…</p> : (
          <>
            <section aria-label="账号默认模型" className="default-models">
              {purposes.map(([kind, label]) => {
                const current = catalog.models.find(item => item.id === catalog.defaults[kind])
                return (
                  <label key={kind}>
                    <span>{label}</span>
                    <ModelSelect catalog={catalog} purpose={kind} value={catalog.defaults[kind]}
                      label={label + '默认模型'} disabled={saving} resetLabel="恢复系统默认"
                      onSelect={id => setDefault(kind, id)} />
                    {!current?.enabled && <small className="model-error">请另选可用模型</small>}
                  </label>
                )
              })}
            </section>
            {failure && <p className="model-error" role="alert">{failure}</p>}
            {message && <p className="model-success" role="status">{message}</p>}
            <section aria-label="模型列表">
              <div className="model-filters">
                {Object.entries(filters).map(([key, label]) => (
                  <button key={key} aria-pressed={key === filter} onClick={() => setFilter(key as keyof typeof filters)}>{label}</button>
                ))}
              </div>
              {models.length === 0 && <p className="py-8 subtle">这里还没有模型，可以从右上角添加。</p>}
              {models.map(item => (
                <article className="model-row" key={item.id}>
                  <div className="model-mark" aria-hidden="true">
                    <Icon name={item.kind === 'text' ? 'chat' : item.kind} />
                  </div>
                  <div className="model-info">
                    <h2>{item.name}
                      <small>{item.builtin ? '内置' : '个人'}</small>
                      {!item.enabled && <small className="model-error">{item.builtin ? '未配置' : '已停用'}</small>}
                    </h2>
                    <p>{item.provider} · {kinds[item.kind]}
                      {item.provider !== protocols[item.protocol] && ' · ' + protocols[item.protocol]}
                      {item.model && item.name !== item.model && <> · {item.model}</>}
                    </p>
                    {result?.id === item.id && (
                      <div role="status" className={result.failed ? 'model-error' : 'model-success'}>{result.text}</div>
                    )}
                  </div>
                  <div className="model-actions">
                    {item.enabled && (
                      <button disabled={!!testing} onClick={() => test(item)} title="只查询服务商目录，不发起生成">
                        {testing === item.id ? '测试中…' : '测试连接'}
                      </button>
                    )}
                    {!item.builtin && <button disabled={testing === item.id} onClick={() => setEditor({ item })}>编辑</button>}
                  </div>
                </article>
              ))}
              <p className="subtle mt-6">内置模型由服务端配置。测试连接只查询目录，不发起生成。</p>
            </section>
          </>
        )}
        {editor && (
          <ModelEditor models={catalog?.models || []} initialKind={filter === 'all' || filter === 'mine' ? 'text' : filter} item={editor.item}
            onClose={() => setEditor(null)} onSaved={notice => {
              setEditor(null)
              setFailure('')
              setResult(undefined)
              setMessage(notice)
              setFilter('all')
              refresh()
            }} />
        )}
      </main>
    </>
  )
}