import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { ChildSummary } from '@schoolconnect/shared'
import { api } from './api'
import { useAuth } from './auth'

const STORAGE_KEY = 'schoolconnect.child'

interface ChildValue {
  children: ChildSummary[]
  childId: string | null
  child: ChildSummary | null
  setChildId: (id: string) => void
  loading: boolean
}

const ChildContext = createContext<ChildValue | null>(null)

/** Parents may have several children; every page reads the selected one here. */
export function ChildProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [kids, setKids] = useState<ChildSummary[]>([])
  const [childId, setChildIdState] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user?.role !== 'parent') {
      setKids([])
      setChildIdState(null)
      return
    }
    setLoading(true)
    api<{ children: ChildSummary[] }>('/students/children')
      .then((data) => {
        setKids(data.children)
        const saved = localStorage.getItem(STORAGE_KEY)
        const valid = data.children.find((c) => c.id === saved) ?? data.children[0]
        setChildIdState(valid?.id ?? null)
      })
      .catch(() => setKids([]))
      .finally(() => setLoading(false))
  }, [user])

  const setChildId = useCallback((id: string) => {
    setChildIdState(id)
    localStorage.setItem(STORAGE_KEY, id)
  }, [])

  const child = kids.find((c) => c.id === childId) ?? null
  const value = useMemo(
    () => ({ children: kids, childId, child, setChildId, loading }),
    [kids, childId, child, setChildId, loading],
  )
  return <ChildContext.Provider value={value}>{children}</ChildContext.Provider>
}

export function useChild(): ChildValue {
  const value = useContext(ChildContext)
  if (!value) throw new Error('useChild must be used inside ChildProvider')
  return value
}
