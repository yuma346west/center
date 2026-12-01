import { useCallback, useEffect, useRef, useState } from 'react'

const isMobile = () => window.matchMedia('(max-width: 720px)').matches

// List -> detail navigation for narrow screens. Opening the detail pushes a history entry so the
// system back gesture returns to the list instead of leaving the screen.
export function useDetailNav() {
  const [detail, setDetail] = useState(false)
  const pushed = useRef(false)

  useEffect(() => {
    const onPop = () => {
      if (pushed.current) {
        pushed.current = false
        setDetail(false)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const open = useCallback(() => {
    setDetail(true)
    if (isMobile() && !pushed.current) {
      window.history.pushState({ detail: true }, '')
      pushed.current = true
    }
  }, [])

  const close = useCallback(() => {
    setDetail(false)
    if (pushed.current) {
      pushed.current = false
      window.history.back()
    }
  }, [])

  return { detail, open, close }
}
