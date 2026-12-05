import { useEffect, useState } from 'react'
import { Decide } from './components/Decide'
import { GreeksBench } from './components/GreeksBench'
import { Home } from './components/Home'
import { Lab } from './components/Lab'
import { Learn } from './components/Learn'
import { Quiz } from './components/Quiz'
import { Shell } from './components/Shell'
import { ProgressProvider } from './state/progress'

function parse(hash: string) {
  const parts = (hash.replace(/^#/, '') || '/').split('/').filter(Boolean)
  if (!parts.length) return { name: 'home', id: undefined as string | undefined }
  return { name: parts[0], id: parts[1] }
}

function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash || '#/')
  useEffect(() => {
    const onChange = () => setHash(window.location.hash || '#/')
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return parse(hash)
}

const TITLES: Record<string, string> = {
  home: '期权图解',
  learn: '课程',
  lab: '实验台',
  greeks: '希腊字母',
  decide: '选策略',
  quiz: '测验',
}

export function App() {
  const route = useRoute()
  useEffect(() => {
    document.title = route.name === 'home' ? '期权图解 · 面向股民的期权入门手册' : `${TITLES[route.name] ?? '期权图解'} · 期权图解`
    window.scrollTo(0, 0)
  }, [route.name, route.id])

  let body = <Home />
  if (route.name === 'learn') body = <Learn lessonId={route.id} />
  else if (route.name === 'lab') body = <Lab routePreset={route.id || 'covered-call'} />
  else if (route.name === 'greeks') body = <GreeksBench />
  else if (route.name === 'decide') body = <Decide />
  else if (route.name === 'quiz') body = <Quiz />
  else if (route.name !== 'home') body = <Home />

  return (
    <ProgressProvider>
      <Shell route={route.name}>{body}</Shell>
    </ProgressProvider>
  )
}
