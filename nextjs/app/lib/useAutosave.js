import { useCallback, useEffect, useRef, useState } from 'react'

// Saves `value` shortly after it stops changing. Pending changes are flushed on unmount.
// status: 'saved' | 'dirty' | 'saving' | 'error'
export function useAutosave(value, save, { delay = 1200 } = {}) {
  const key = JSON.stringify(value)
  const [status, setStatus] = useState('saved')
  const latest = useRef(key)
  const valueRef = useRef(value)
  const saved = useRef(key)
  const saveRef = useRef(save)
  const timer = useRef(null)
  const chain = useRef(Promise.resolve())

  latest.current = key
  valueRef.current = value
  saveRef.current = save

  const flush = useCallback(() => {
    clearTimeout(timer.current)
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

  useEffect(() => () => void flush(), [flush])

  useEffect(() => {
    const onBeforeUnload = (event) => {
      if (latest.current !== saved.current) {
        flush()
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [flush])

  return { status, flush }
}
