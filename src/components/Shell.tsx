import { useState, type ReactNode } from 'react'
import { GlossaryDrawer } from './GlossaryDrawer'

const LINKS = [
  { href: '#/learn', id: 'learn', label: '课程' },
  { href: '#/lab/covered-call', id: 'lab', label: '实验台' },
  { href: '#/greeks', id: 'greeks', label: '希腊字母' },
  { href: '#/decide', id: 'decide', label: '选策略' },
  { href: '#/quiz', id: 'quiz', label: '测验' },
]

export function Shell({ route, children }: { route: string; children: ReactNode }) {
  const [glossaryOpen, setGlossaryOpen] = useState(false)

  return (
    <div className="app">
      <a
        className="skip"
        href="#content"
        onClick={(event) => {
          event.preventDefault()
          const target = document.getElementById('content')
          target?.focus()
          target?.scrollIntoView()
        }}
      >
        跳到正文
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#/">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18">
                <path d="M4 17 H11 L20 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>
              <strong>期权图解</strong>
              <small>把盈亏与策略画清楚</small>
            </span>
          </a>
          <div className="topbar-right">
            <nav className="nav" aria-label="主导航">
              {LINKS.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  className={route === link.id ? 'is-on' : ''}
                  aria-current={route === link.id ? 'page' : undefined}
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <button
              type="button"
              className="glossary-trigger"
              onClick={() => setGlossaryOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={glossaryOpen}
            >
              术语表
            </button>
          </div>
        </div>
      </header>
      <main id="content" className="page" tabIndex={-1}>
        {children}
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <p>
            策略脉络参考 Lawrence G. McMillan《期权投资策略》。本站价格基于简化的欧式 Black-Scholes 模型估算，未计入交易佣金、保证金、买卖价差与提前行权。
          </p>
          <p>内容仅供学习与建立直觉使用，不构成任何投资或交易建议。</p>
          <p className="footer-credit">
            制作：不猜底的小T (
            <a href="https://x.com/semidata_tang" target="_blank" rel="noopener noreferrer">
              @semidata_tang
            </a>
            )
          </p>
        </div>
      </footer>
      <nav className="tabbar" aria-label="底部导航">
        {LINKS.map((link) => (
          <a
            key={link.id}
            href={link.href}
            className={route === link.id ? 'is-on' : ''}
            aria-current={route === link.id ? 'page' : undefined}
          >
            {link.label}
          </a>
        ))}
      </nav>
      <GlossaryDrawer open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />
    </div>
  )
}
