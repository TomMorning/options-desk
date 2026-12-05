import { useEffect, useState } from 'react'
import { filterGlossary } from '../data/glossary'

export function GlossaryDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const items = filterGlossary(query)

  return (
    <div className="drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="期权白话术语表"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-head">
          <div>
            <p className="eyebrow">随时翻查</p>
            <h2>白话术语表</h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="关闭术语表">
            关闭
          </button>
        </div>
        <div className="drawer-search">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜中文或英文，比如：行权价、IV、Theta..."
            autoFocus
          />
        </div>
        <div className="drawer-body">
          {items.length === 0 ? (
            <p className="fine">没找到匹配的词条，换个关键词试试。</p>
          ) : (
            items.map((item) => (
              <article className="term-card" key={item.id}>
                <div className="term-top">
                  <strong>{item.term}</strong>
                  <span>{item.en}</span>
                </div>
                <p>{item.plain}</p>
                <p className="term-ex">例子：{item.example}</p>
              </article>
            ))
          )}
        </div>
      </aside>
    </div>
  )
}
