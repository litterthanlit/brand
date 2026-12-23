import { useCallback, useReducer } from 'react'

const LIMIT = 80
const MERGE_MS = 900

interface History<T> {
  past: T[]
  now: T
  future: T[]
  /** The last gesture and when it happened, so one drag of a slider is one undo step. */
  gesture: string | null
  at: number
}

type Action<T> = { type: 'edit'; change: (now: T) => T; gesture: string | null; at: number } | { type: 'undo' } | { type: 'redo' }

function reduce<T>(h: History<T>, action: Action<T>): History<T> {
  switch (action.type) {
    case 'edit': {
      const now = action.change(h.now)
      if (now === h.now) return h
      const same = action.gesture !== null && action.gesture === h.gesture && action.at - h.at < MERGE_MS
      return { past: same ? h.past : [...h.past, h.now].slice(-LIMIT), now, future: [], gesture: action.gesture, at: action.at }
    }
    case 'undo':
      if (!h.past.length) return h
      return { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future], gesture: null, at: 0 }
    case 'redo':
      if (!h.future.length) return h
      return { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1), gesture: null, at: 0 }
  }
}

/** Undo and redo for a document. Edits that share a gesture name and follow closely become one step. */
export function useHistory<T>(initial: () => { now: T; past?: T[] }) {
  const [h, dispatch] = useReducer(reduce<T>, null, () => ({ past: [], ...initial(), future: [], gesture: null, at: 0 }))
  const edit = useCallback((change: (now: T) => T, gesture: string | null = null) => dispatch({ type: 'edit', change, gesture, at: performance.now() }), [])
  const undo = useCallback(() => dispatch({ type: 'undo' }), [])
  const redo = useCallback(() => dispatch({ type: 'redo' }), [])
  return { now: h.now, edit, undo, redo, canUndo: h.past.length > 0, canRedo: h.future.length > 0 }
}
