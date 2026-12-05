import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

type Progress = {
  done: string[]
  mark: (id: string) => void
  quizBest: number
  setQuizBest: (n: number) => void
  reset: () => void
}

const Ctx = createContext<Progress | null>(null)

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [done, setDone] = useState<string[]>([])
  const [quizBest, setQuizBestState] = useState(0)

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('od-done') || '[]')
      if (Array.isArray(saved)) setDone(saved.filter((item) => typeof item === 'string'))
      setQuizBestState(Number(localStorage.getItem('od-quiz') || '0') || 0)
    } catch {
      /* ignore broken local storage */
    }
  }, [])

  const api: Progress = {
    done,
    mark(id) {
      setDone((prev) => {
        if (prev.includes(id)) return prev
        const next = [...prev, id]
        localStorage.setItem('od-done', JSON.stringify(next))
        return next
      })
    },
    quizBest,
    setQuizBest(n) {
      setQuizBestState((prev) => {
        const next = Math.max(prev, n)
        localStorage.setItem('od-quiz', String(next))
        return next
      })
    },
    reset() {
      localStorage.removeItem('od-done')
      localStorage.removeItem('od-quiz')
      setDone([])
      setQuizBestState(0)
    },
  }

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useProgress() {
  const value = useContext(Ctx)
  if (!value) throw new Error('progress missing')
  return value
}
