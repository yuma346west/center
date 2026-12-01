const LABELS = {
  saved: '保存済み',
  dirty: '未保存…',
  saving: '保存中…',
  error: '保存に失敗しました',
}

export default function SaveStatus({ status, onRetry }) {
  return (
    <span className={`save-status save-${status}`} role="status">
      {LABELS[status]}
      {status === 'error' && onRetry && (
        <button type="button" className="link-button" onClick={onRetry}>
          再試行
        </button>
      )}
    </span>
  )
}
