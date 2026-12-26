import { useEffect, useRef, useState, type FormEvent } from 'react'
import { kinds, modelError, modelsApi, protocols, type ModelInput, type ModelItem, type ModelKind, type Protocol } from '../../services/models'
import Icon from '../workspace/Icon'

interface Props {
  models: ModelItem[]
  item?: ModelItem
  initialKind: ModelKind
  onClose: () => void
  onSaved: (message: string) => void
}

function initialValues(kind: ModelKind, item?: ModelItem): ModelInput {
  // 后端拒绝多余字段，编辑时不提交 id、builtin、has_key 等只读属性。
  return {
    kind: item?.kind ?? kind,
    protocol: item?.protocol ?? (kind === 'video' ? 'ark' : 'openai'),
    provider: item?.provider ?? '',
    name: item?.name ?? '',
    base_url: item?.base_url ?? '',
    model: item?.model ?? '',
    temperature: item?.temperature ?? 0.7,
    max_tokens: item?.max_tokens ?? 4096,
    enabled: item?.enabled ?? true,
  }
}

function validProtocol(kind: ModelKind, protocol: Protocol) {
  if (kind === 'video') return protocol === 'ark'
  return protocol !== 'ollama' || kind === 'text'
}

export default function ModelEditor({ models, item, initialKind, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState(() => initialValues(initialKind, item))
  const [secret, setSecret] = useState('')
  const [directory, setDirectory] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const presets = models.filter((m, i) => m.builtin && m.kind === form.kind &&
    models.findIndex(other => other.builtin && other.kind === m.kind && other.base_url === m.base_url) === i)
  const local = form.protocol === 'ollama'
  const url = form.base_url.trim().replace(/\/+$/, '')
  const keepKey = !local && item?.has_key && item.base_url === url

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  useEffect(() => {
    if (error) dialog.current?.querySelector('[role="alert"]')?.scrollIntoView({ block: 'nearest' })
  }, [error])

  function change(patch: Partial<ModelInput>) {
    setError('')
    if (patch.kind || patch.protocol || patch.base_url !== undefined) {
      setDirectory([])
      setNote('')
      // 地址或协议改变后，不能把刚填写的凭据发给另一个服务。
      setSecret('')
    }
    setForm(prev => ({ ...prev, ...patch }))
  }

  function connection(discover: boolean) {
    let address: URL
    try {
      address = new URL(url)
    } catch {
      throw new Error('请填写完整的服务根地址。')
    }
    if (!['https:', 'http:'].includes(address.protocol) || (!local && address.protocol !== 'https:')) {
      throw new Error('云端服务请使用 HTTPS，本地 Ollama 请使用管理员指定的地址。')
    }
    if (address.username || address.password || /[?#]/.test(url)) {
      throw new Error('服务地址不能包含凭据、查询参数或片段。')
    }
    const key = local ? '' : secret.trim()
    if (!local && !key && (discover || !keepKey)) {
      throw new Error(discover && keepKey ? '读取目录需重新输入密钥，也可以直接填写模型 ID。' : '请填写 API Key。')
    }
    if (key && !/^[!-~]+$/.test(key)) throw new Error('密钥不能包含空格或非英文字符。')
    return { base_url: url, kind: form.kind, protocol: form.protocol, ...(key ? { api_key: key } : {}) }
  }

  async function perform(action: 'discover' | 'save' | 'delete') {
    if (busy) return
    setError('')
    setBusy(action)
    try {
      if (action === 'delete' && item) {
        await modelsApi.remove(item.id)
        onSaved('已删除模型及对应的默认和会话选择。')
        return
      }
      const endpoint = connection(action === 'discover')
      if (action === 'discover') {
        setDirectory([])
        setNote('')
        const { data } = await modelsApi.discover(endpoint)
        setDirectory(data.models)
        setNote(data.message || (data.models.length ? `读取到 ${data.models.length} 个模型，请选择对应类型的 ID。` : '目录为空，可手动填写模型 ID。'))
        return
      }
      const input = { ...form, ...endpoint, provider: form.provider.trim(), name: form.name.trim(), model: form.model.trim() }
      if (!input.name || !input.provider) throw new Error('请填写显示名称和服务商。')
      if (!/^[\p{L}\p{N}_./:@-]+$/u.test(input.model)) throw new Error('请填写有效的模型 ID，不要包含空格。')
      if (!Number.isFinite(input.temperature) || !Number.isInteger(input.max_tokens)) throw new Error('请检查生成参数。')
      if (item) await modelsApi.update(item.id, input)
      else await modelsApi.create(input)
      onSaved(item ? '模型配置已更新。' : '已添加模型，可在上方选择默认用途。')
    } catch (err) {
      setError(err instanceof Error && err.name === 'Error' ? err.message : modelError(err, '操作未完成，请重试。'))
    } finally {
      setBusy('')
    }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    void perform('save')
  }

  return (
    <dialog className="model-editor" ref={dialog} aria-labelledby="editor-title"
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
      <div className="editor-heading">
        <h2 id="editor-title">{confirmDelete ? '删除模型' : item ? '编辑模型' : '添加模型'}</h2>
        <button disabled={!!busy} aria-label="关闭" onClick={onClose}><Icon name="close" /></button>
      </div>
      {confirmDelete ? (
        <div className="editor-body">
          <p>删除「{item?.name}」后，对应的账号默认和会话选择也会清除。此操作无法撤销。</p>
          {error && <p className="model-error" role="alert">{error}</p>}
          <div className="editor-actions">
            <button disabled={!!busy} onClick={() => { setConfirmDelete(false); setError('') }}>取消</button>
            <button disabled={!!busy} className="delete-confirm" onClick={() => perform('delete')}>确认删除</button>
          </div>
        </div>
      ) : (
        <form onSubmit={save} autoComplete="off">
          <fieldset className="editor-body" disabled={!!busy}>
            <div className="field-pair">
              <label>模型类型
                <select value={form.kind} disabled={!!item} onChange={event => {
                  const kind = event.target.value as ModelKind
                  change({ kind, protocol: validProtocol(kind, form.protocol) ? form.protocol : kind === 'video' ? 'ark' : 'openai' })
                }}>
                  {Object.entries(kinds).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <label>接入协议
                <select value={form.protocol} onChange={event => change({ protocol: event.target.value as Protocol })}>
                  {Object.entries(protocols).map(([id, name]) => validProtocol(form.kind, id as Protocol) &&
                    <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            </div>
            {!item && !local && presets.length > 0 && (
              <div className="model-presets">
                <span>填入服务地址</span>
                {presets.map(m => (
                  <button type="button" key={m.id} onClick={() => change({
                    provider: m.provider, protocol: m.protocol, base_url: m.base_url,
                  })}>{m.provider}</button>
                ))}
              </div>
            )}
            <label>服务地址
              <input required type="url" maxLength={512} value={form.base_url} onChange={e => change({ base_url: e.target.value })}
                placeholder={local ? '管理员配置的本地地址' : form.protocol === 'ark' ? 'https://ark.cn-beijing.volces.com/api/v3' : 'https://api.example.com/v1'} />
            </label>
            {local ? <p className="subtle">仅支持管理员配置的本地文本服务，无需密钥。{item?.has_key && '保存后会清除原密钥。'}</p> : (
              <label>API Key
                <input type="password" autoComplete="new-password" required={!keepKey} maxLength={4096} value={secret}
                  placeholder={keepKey ? '已配置，留空保留原密钥' : '输入服务商提供的密钥'}
                  onChange={e => { setSecret(e.target.value); setDirectory([]); setNote(''); setError('') }} />
              </label>
            )}
            <div className="model-discovery">
              <label>模型 ID
                <input required value={form.model} maxLength={150} placeholder="输入或从目录选择" onChange={e => change({ model: e.target.value })} />
              </label>
              <button type="button" className="outline-action" onClick={() => perform('discover')}>{busy === 'discover' ? '读取中…' : '获取目录'}</button>
            </div>
            {directory.length > 0 && (
              <select aria-label="服务商模型目录" value={directory.includes(form.model) ? form.model : ''}
                onChange={e => change({ model: e.target.value, name: form.name && form.name !== form.model.slice(0, 80) ? form.name : e.target.value.slice(0, 80) })}>
                <option value="" disabled>从服务商目录选择模型</option>
                {directory.map(id => <option key={id} value={id}>{id}</option>)}
              </select>
            )}
            <p className="subtle" role="status">{note || '获取目录只查询可用 ID，不会保存配置或发起生成。'}</p>
            <div className="field-pair">
              <label>显示名称
                <input required maxLength={80} placeholder="例如，日常写作" value={form.name} onChange={e => change({ name: e.target.value })} />
              </label>
              <label>服务商
                <input required maxLength={60} placeholder={local ? 'Ollama' : '服务商名称'} value={form.provider} onChange={e => change({ provider: e.target.value })} />
              </label>
            </div>
            {form.kind === 'text' && (
              <details>
                <summary>生成参数</summary>
                <div className="field-pair mt-3">
                  <label>温度（0–2）
                    <input required type="number" min="0" max="2" step="any" defaultValue={form.temperature} onChange={e => change({ temperature: e.target.valueAsNumber })} />
                  </label>
                  <label>最大输出 Token
                    <input required type="number" min="1" max="131072" defaultValue={form.max_tokens} onChange={e => change({ max_tokens: e.target.valueAsNumber })} />
                  </label>
                </div>
              </details>
            )}
            <label className="enable-model">
              <input type="checkbox" checked={form.enabled} onChange={e => change({ enabled: e.target.checked })} />启用模型
            </label>
            {!form.enabled && <p className="subtle">停用后，已选用它的对话需要另选模型。</p>}
            {error && <p className="model-error" role="alert">{error}</p>}
            <div className="editor-actions">
              {item && <button type="button" className="model-error mr-auto" onClick={() => { setConfirmDelete(true); setError('') }}>删除模型</button>}
              <button type="button" onClick={onClose}>取消</button>
              <button type="submit" className="primary">{busy === 'save' ? '保存中…' : '保存模型'}</button>
            </div>
          </fieldset>
        </form>
      )}
    </dialog>
  )
}