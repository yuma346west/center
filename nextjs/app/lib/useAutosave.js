import { useCallback, useEffect, useRef, useState } from 'react'

const RETRY_MS = 5000

// Saves `value` shortly after it stops changing. Pending changes are flushed when the app is
// backgrounded (common on mobile), on unmount, and retried after network failures.
// status: 'saved' | 'dirty' | 'saving' | 'error'
export function useAutosave(value, save, { delay = 1200 } = {}) {
  const key = JSON.stringify(value)
  const [status, setStatus] = useState('saved')
  const latest = useRef(key)
  const valueRef = useRef(value)
  const saved = useRef(key)
  const saveRef = useRef(save)
  const timer = useRef(null)
  const retryTimer = useRef(null)
  const mounted = useRef(true)
  const chain = useRef(Promise.resolve())

  latest.current = key
  valueRef.current = value
  saveRef.current = save

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    clearTimeout(retryTimer.current)
    if (latest.current === saved.current) return chain.current
    const snapshotKey = latest.current
    const snapshot = valueRef.current
    setStatus('saving')
    chain.current = chain.current.then(async () => {
      try {
        await saveRef.current(snapshot)
        saved.current = snapshotKey
        setStatus(latest.current === saved.current ? 'saved' : 'dirty')
      } catch (error) {
        console.error(error)
        setStatus('error')
        if (error && error.network && mounted.current) {
          retryTimer.current = setTimeout(flush, RETRY_MS)
        }
      }
    })
    return chain.current
  }, [])

  useEffect(() => {
    if (key === saved.current) return undefined
    setStatus((current) => (current === 'saving' ? current : 'dirty'))
    timer.current = setTimeout(flush, delay)
    return () => clearTimeout(timer.current)
  }, [key, delay, flush])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(retryTimer.current)
      flush()
    }
  }, [flush])

  useEffect(() => {
    const onBeforeUnload = (event) => {
      if (latest.current !== saved.current) {
        flush()
        event.preventDefault()
        event.returnValue = ''
      }
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    const onOnline = () => flush()
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('pagehide', flush)
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [flush])

  return { status, flush }
}
