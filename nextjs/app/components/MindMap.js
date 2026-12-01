import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, newClientId } from '../lib/client'
import { useAutosave } from '../lib/useAutosave'
import SaveStatus from './SaveStatus'

const GAP_X = 240
const GAP_Y = 64
const MIN_ZOOM = 0.3
const MAX_ZOOM = 2.5

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

function childrenIndex(nodes) {
  const map = new Map()
  for (const node of nodes) {
    const key = node.parentId || ''
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(node)
  }
  return map
}

function descendantIds(nodes, id) {
  const index = childrenIndex(nodes)
  const out = []
  const stack = [id]
  while (stack.length) {
    const current = stack.pop()
    out.push(current)
    for (const child of index.get(current) || []) stack.push(child.id)
  }
  return out
}

function depthOf(byId, node) {
  let depth = 0
  for (let cursor = node; cursor.parentId && byId.has(cursor.parentId) && depth < 50; depth++) {
    cursor = byId.get(cursor.parentId)
  }
  return depth
}

function tidyLayout(nodes) {
  const index = childrenIndex(nodes)
  const positions = new Map()
  let row = 0
  const place = (node, depth) => {
    const kids = index.get(node.id) || []
    if (!kids.length) {
      positions.set(node.id, { x: depth * GAP_X, y: row * GAP_Y })
      row += 1
      return
    }
    kids.forEach((kid) => place(kid, depth + 1))
    const ys = kids.map((kid) => positions.get(kid.id).y)
    positions.set(node.id, { x: depth * GAP_X, y: (Math.min(...ys) + Math.max(...ys)) / 2 })
  }
  const roots = index.get('') || []
  roots.forEach((root) => {
    place(root, 0)
    row += 1
  })
  const first = roots[0]
  const dx = first ? first.x - positions.get(first.id).x : 0
  const dy = first ? first.y - positions.get(first.id).y : 0
  return nodes.map((node) => {
    const p = positions.get(node.id)
    return p ? { ...node, x: p.x + dx, y: p.y + dy } : node
  })
}

export default function MindMap({ novelId, novelTitle, initialNodes, onNodesChange }) {
  const [nodes, setNodes] = useState(() =>
    initialNodes.length ? initialNodes : [{ id: 'root', parentId: null, text: novelTitle, x: 0, y: 0 }]
  )
  const [selectedId, setSelectedId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState('')
  const [view, setView] = useState({ x: 120, y: 240, z: 1 })
  const canvasRef = useRef(null)
  const viewRef = useRef(view)
  const dragRef = useRef(null)
  const editingRef = useRef(null)
  const pointersRef = useRef(new Map())
  const lastTapRef = useRef({ id: null, time: 0 })
  const pendingEditRef = useRef(null)
  viewRef.current = view

  const autosave = useAutosave({ nodes }, (value) => api('PUT', `/api/admin/novels/${novelId}/map`, value), {
    delay: 800,
  })

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])

  useEffect(() => {
    if (onNodesChange) onNodesChange(nodes)
  }, [nodes, onNodesChange])

  const fitView = useCallback((list) => {
    const el = canvasRef.current
    if (!el || !list.length) return
    const xs = list.map((n) => n.x)
    const ys = list.map((n) => n.y)
    const minX = Math.min(...xs) - 120
    const maxX = Math.max(...xs) + 120
    const minY = Math.min(...ys) - 50
    const maxY = Math.max(...ys) + 50
    const z = clamp(Math.min(el.clientWidth / (maxX - minX), el.clientHeight / (maxY - minY)), MIN_ZOOM, 1.2)
    setView({
      z,
      x: (el.clientWidth - (maxX - minX) * z) / 2 - minX * z,
      y: (el.clientHeight - (maxY - minY) * z) / 2 - minY * z,
    })
  }, [])

  useEffect(() => {
    fitView(nodes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const el = canvasRef.current
    const onWheel = (event) => {
      event.preventDefault()
      const rect = el.getBoundingClientRect()
      const mx = event.clientX - rect.left
      const my = event.clientY - rect.top
      const current = viewRef.current
      const z = clamp(current.z * Math.exp(-event.deltaY * 0.0015), MIN_ZOOM, MAX_ZOOM)
      const ratio = z / current.z
      setView({ z, x: mx - (mx - current.x) * ratio, y: my - (my - current.y) * ratio })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const focusCanvas = () => canvasRef.current && canvasRef.current.focus({ preventScroll: true })

  // On narrow screens the on-screen keyboard covers the lower half, so move the node near the top.
  const revealForKeyboard = (node) => {
    const el = canvasRef.current
    if (!el || !window.matchMedia('(max-width: 720px)').matches) return
    const z = viewRef.current.z
    setView((v) => ({ ...v, x: el.clientWidth / 2 - node.x * z, y: 90 - node.y * z }))
  }

  const startEditing = (id) => {
    const node = byId.get(id)
    if (!node) return
    setSelectedId(id)
    editingRef.current = id
    setEditingId(id)
    setDraft(node.text)
    revealForKeyboard(node)
  }

  const commitEdit = () => {
    const id = editingRef.current
    if (id === null) return
    editingRef.current = null
    setNodes((list) => list.map((n) => (n.id === id ? { ...n, text: draft.trim() } : n)))
    setEditingId(null)
    focusCanvas()
  }

  const cancelEdit = () => {
    const id = editingRef.current
    if (id === null) return
    editingRef.current = null
    const node = byId.get(id)
    setEditingId(null)
    if (node && !node.text && node.parentId) {
      const gone = new Set(descendantIds(nodes, id))
      setNodes((list) => list.filter((n) => !gone.has(n.id)))
      setSelectedId(node.parentId)
    }
    focusCanvas()
  }

  const addChild = (parentId) => {
    const parent = byId.get(parentId)
    if (!parent) return
    const siblings = nodes.filter((n) => n.parentId === parentId)
    const last = siblings.reduce((acc, n) => (acc === null || n.y > acc.y ? n : acc), null)
    const node = {
      id: newClientId(),
      parentId,
      text: '',
      x: parent.x + GAP_X,
      y: last ? last.y + GAP_Y : parent.y,
    }
    setNodes((list) => [...list, node])
    setSelectedId(node.id)
    editingRef.current = node.id
    setEditingId(node.id)
    setDraft('')
    revealForKeyboard(node)
  }

  const addSibling = (id) => {
    const node = byId.get(id)
    if (!node || !node.parentId) return addChild(id)
    return addChild(node.parentId)
  }

  const removeNode = (id) => {
    const node = byId.get(id)
    if (!node || !node.parentId) return
    const ids = descendantIds(nodes, id)
    if (ids.length > 1 && !confirm(`このノードと配下の ${ids.length - 1} 個のノードを削除します。よろしいですか？`)) return
    const remove = new Set(ids)
    setNodes((list) => list.filter((n) => !remove.has(n.id)))
    setSelectedId(node.parentId)
    focusCanvas()
  }

  const onKeyDown = (event) => {
    if (editingId !== null || !selectedId) return
    if (event.key === 'Tab') {
      event.preventDefault()
      addChild(selectedId)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      addSibling(selectedId)
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      removeNode(selectedId)
    } else if (event.key === 'F2') {
      event.preventDefault()
      startEditing(selectedId)
    }
  }

  const onNodePointerDown = (event, node) => {
    if (editingId === node.id || event.button !== 0 || pointersRef.current.size > 1) return
    event.stopPropagation()
    setSelectedId(node.id)
    const ids = event.altKey ? [node.id] : descendantIds(nodes, node.id)
    const origin = new Map(ids.map((id) => [id, { x: byId.get(id).x, y: byId.get(id).y }]))
    dragRef.current = { type: 'node', id: node.id, startX: event.clientX, startY: event.clientY, origin, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
    focusCanvas()
  }

  const onNodePointerMove = (event) => {
    const drag = dragRef.current
    if (!drag || drag.type !== 'node') return
    const dx = (event.clientX - drag.startX) / viewRef.current.z
    const dy = (event.clientY - drag.startY) / viewRef.current.z
    if (!drag.moved && Math.hypot(dx, dy) < 3 / viewRef.current.z) return
    drag.moved = true
    setNodes((list) =>
      list.map((n) => {
        const o = drag.origin.get(n.id)
        return o ? { ...n, x: Math.round(o.x + dx), y: Math.round(o.y + dy) } : n
      })
    )
  }

  const onNodePointerUp = (event, node) => {
    const drag = dragRef.current
    if (drag && drag.type === 'node' && !drag.moved && event.pointerType === 'touch') {
      const last = lastTapRef.current
      const now = Date.now()
      if (last.id === node.id && now - last.time < 350) {
        lastTapRef.current = { id: null, time: 0 }
        // Editing starts on the click that follows: the compatibility mouse events fired after
        // pointerup would otherwise move focus away from the freshly mounted textarea.
        pendingEditRef.current = node.id
      } else {
        lastTapRef.current = { id: node.id, time: now }
      }
    }
    onPointerUp(event)
  }

  const onPointerUp = (event) => {
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const onCanvasPointerDown = (event) => {
    if (event.button !== 0 || pointersRef.current.size > 1) return
    dragRef.current = {
      type: 'pan',
      startX: event.clientX,
      startY: event.clientY,
      origin: { x: viewRef.current.x, y: viewRef.current.y },
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    focusCanvas()
  }

  const onCanvasPointerMove = (event) => {
    const drag = dragRef.current
    if (!drag || drag.type !== 'pan') return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (Math.hypot(dx, dy) > 3) drag.moved = true
    setView((v) => ({ ...v, x: drag.origin.x + dx, y: drag.origin.y + dy }))
  }

  const onCanvasPointerUp = (event) => {
    const drag = dragRef.current
    if (drag && drag.type === 'pan' && !drag.moved) setSelectedId(null)
    onPointerUp(event)
  }

  const pinchGeometry = () => {
    const rect = canvasRef.current.getBoundingClientRect()
    const [a, b] = [...pointersRef.current.values()]
    return {
      dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      cx: (a.x + b.x) / 2 - rect.left,
      cy: (a.y + b.y) / 2 - rect.top,
    }
  }

  const onPointerDownCapture = (event) => {
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointersRef.current.size === 2) {
      dragRef.current = { type: 'pinch', start: pinchGeometry(), view: { ...viewRef.current } }
    }
  }

  const onPointerMoveCapture = (event) => {
    if (!pointersRef.current.has(event.pointerId)) return
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const drag = dragRef.current
    if (drag && drag.type === 'pinch' && pointersRef.current.size === 2) {
      const now = pinchGeometry()
      const z = clamp(drag.view.z * (now.dist / drag.start.dist), MIN_ZOOM, MAX_ZOOM)
      const ratio = z / drag.view.z
      setView({
        z,
        x: now.cx - (drag.start.cx - drag.view.x) * ratio,
        y: now.cy - (drag.start.cy - drag.view.y) * ratio,
      })
    }
  }

  const onPointerEndCapture = (event) => {
    pointersRef.current.delete(event.pointerId)
    if (dragRef.current && dragRef.current.type === 'pinch' && pointersRef.current.size < 2) {
      dragRef.current = null
    }
  }

  const zoomBy = (factor) => {
    const el = canvasRef.current
    const current = viewRef.current
    const mx = el.clientWidth / 2
    const my = el.clientHeight / 2
    const z = clamp(current.z * factor, MIN_ZOOM, MAX_ZOOM)
    const ratio = z / current.z
    setView({ z, x: mx - (mx - current.x) * ratio, y: my - (my - current.y) * ratio })
  }

  const tidy = () => {
    const next = tidyLayout(nodes)
    setNodes(next)
    fitView(next)
  }

  const selected = selectedId ? byId.get(selectedId) : null

  return (
    <div className="mindmap">
      <div className="mindmap-bar">
        <button type="button" className="btn btn-small" disabled={!selected} onClick={() => addChild(selectedId)}>
          子を追加<span className="kbd-hint"> (Tab)</span>
        </button>
        <button type="button" className="btn btn-small" disabled={!selected} onClick={() => addSibling(selectedId)}>
          兄弟を追加<span className="kbd-hint"> (Enter)</span>
        </button>
        <button type="button" className="btn btn-small" disabled={!selected} onClick={() => startEditing(selectedId)}>
          編集<span className="kbd-hint"> (F2 / ダブルクリック)</span>
        </button>
        <button
          type="button"
          className="btn btn-small btn-danger"
          disabled={!selected || !selected.parentId}
          onClick={() => removeNode(selectedId)}
        >
          削除<span className="kbd-hint"> (Del)</span>
        </button>
        <span className="mindmap-spacer" />
        <button type="button" className="btn btn-small" onClick={tidy}>
          自動整列
        </button>
        <button type="button" className="btn btn-small" onClick={() => fitView(nodes)}>
          全体表示
        </button>
        <button type="button" className="btn btn-small" aria-label="縮小" onClick={() => zoomBy(1 / 1.2)}>
          −
        </button>
        <button type="button" className="btn btn-small" aria-label="拡大" onClick={() => zoomBy(1.2)}>
          ＋
        </button>
        <SaveStatus status={autosave.status} onRetry={autosave.flush} />
      </div>
      <div
        ref={canvasRef}
        className="mindmap-canvas"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDownCapture={onPointerDownCapture}
        onPointerMoveCapture={onPointerMoveCapture}
        onPointerUpCapture={onPointerEndCapture}
        onPointerCancelCapture={onPointerEndCapture}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
      >
        <div
          className="mindmap-world"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
        >
          <svg className="mindmap-edges" width="1" height="1">
            {nodes.map((node) => {
              const parent = node.parentId && byId.get(node.parentId)
              if (!parent) return null
              const mid = (parent.x + node.x) / 2
              return (
                <path
                  key={node.id}
                  d={`M ${parent.x} ${parent.y} C ${mid} ${parent.y}, ${mid} ${node.y}, ${node.x} ${node.y}`}
                />
              )
            })}
          </svg>
          {nodes.map((node) => {
            const depth = Math.min(depthOf(byId, node), 3)
            const editing = editingId === node.id
            return (
              <div
                key={node.id}
                className={`mm-node mm-depth-${depth}${node.id === selectedId ? ' mm-selected' : ''}`}
                style={{ left: node.x, top: node.y }}
                onPointerDown={(e) => onNodePointerDown(e, node)}
                onPointerMove={onNodePointerMove}
                onPointerUp={(e) => onNodePointerUp(e, node)}
                onClick={() => {
                  if (pendingEditRef.current === node.id) {
                    pendingEditRef.current = null
                    startEditing(node.id)
                  }
                }}
                onDoubleClick={() => startEditing(node.id)}
              >
                {editing ? (
                  <textarea
                    autoFocus
                    className="mm-input"
                    rows={Math.max(1, draft.split('\n').length)}
                    value={draft}
                    placeholder="テキストを入力"
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={commitEdit}
                    onPointerDown={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        commitEdit()
                      } else if (e.key === 'Escape') {
                        e.preventDefault()
                        cancelEdit()
                      }
                      e.stopPropagation()
                    }}
                  />
                ) : (
                  <span className="mm-text">{node.text || '（空）'}</span>
                )}
              </div>
            )
          })}
        </div>
        <p className="mindmap-help desktop-only">
          ドラッグで移動（配下も一緒に動きます。Alt を押しながらで単独移動）／背景ドラッグで画面移動／ホイールで拡大縮小
        </p>
        <p className="mindmap-help mobile-only">タップで選択・ダブルタップで編集・ドラッグで移動・2本指で拡大縮小</p>
      </div>
    </div>
  )
}
