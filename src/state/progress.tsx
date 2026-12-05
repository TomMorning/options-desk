import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { LESSONS, resolveLessonId } from '../data/lessons'

type Progress = {
  done: string[]
  mark: (id: string) => void
  quizBest: number
  setQuizBest: (n: number) => void
  reset: () => void
}

const Ctx = createContext<Progress | null>(null)
const VALID_IDS = new Set(LESSONS.map((lesson) => lesson.id))

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [done, setDone] = useState<string[]>([])
  const [quizBest, setQuizBestState] = useState(0)

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('od-done') || '[]')
      if (Array.isArray(saved)) {
        const mapped = new Set<string>()
        for (const item of saved) {
          if (typeof item !== 'string') continue
          const id = resolveLessonId(item)
          if (id && VALID_IDS.has(id)) mapped.add(id)
        }
        setDone([...mapped])
      }
      setQuizBestState(Number(localStorage.getItem('od-quiz') || '0') || 0)
    } catch {
      /* ignore broken local storage */
    }
  }, [])

  const api: Progress = {
    done,
    mark(id) {
      if (!VALID_IDS.has(id)) return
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
