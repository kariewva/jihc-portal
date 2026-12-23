import { useEffect, useState } from 'react'

const key = 'jihc:life:reactions:v1'
type Reactions = Record<string, string[]>

function read(): Reactions {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
    return Object.fromEntries(Object.entries(data).filter(([, ids]) => Array.isArray(ids) && ids.every(id => typeof id === 'string')))
  } catch { return {} }
}

/** The demo counts only locally recorded reactions, never invented popularity. */
export function usePostReactions(userId: string | undefined) {
  const [reactions, setReactions] = useState(read)
  useEffect(() => {
    const sync = (e: StorageEvent) => { if (!e.key || e.key === key) setReactions(read()) }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const liked = (id: string) => !!userId && (reactions[id] ?? []).includes(userId)
  function setLiked(id: string, value: boolean) {
    if (!userId) return
    const current = read()
    const ids = new Set(current[id] ?? [])
    if (value) ids.add(userId)
    else ids.delete(userId)
    const next = { ...current, [id]: [...ids] }
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* local interaction remains responsive */ }
    setReactions(next)
  }
  return { liked, count: (id: string) => new Set(reactions[id] ?? []).size, setLiked }
}
