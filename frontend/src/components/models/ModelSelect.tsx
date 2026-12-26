import type { ModelCatalog, ModelUse } from '../../services/models'

interface Props {
  catalog: ModelCatalog
  purpose: ModelUse
  value: string
  className?: string
  label: string
  resetLabel: string
  disabled: boolean
  onSelect: (value: string) => void
}

export default function ModelSelect({ catalog, purpose, value, className, label, resetLabel, disabled, onSelect }: Props) {
  const kind = purpose === 'memory' ? 'text' : purpose
  const items = catalog.models.filter(item => item.kind === kind)
  return (
    <select className={className} aria-label={label} value={value} disabled={disabled} onChange={event => onSelect(event.target.value)}>
      <option value="">{resetLabel}</option>
      {value && !items.some(item => item.id === value) && <option value={value} disabled>模型不可用</option>}
      {items.map(item => (
        <option key={item.id} disabled={!item.enabled} value={item.id}>
          {item.name}{items.some(other => other.id !== item.id && other.name === item.name) ? ' · ' + item.provider : ''}
          {!item.enabled && (item.builtin ? '（未配置）' : '（已停用）')}
        </option>
      ))}
    </select>
  )
}