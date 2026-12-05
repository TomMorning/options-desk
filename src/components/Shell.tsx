import type { ReactNode } from 'react'

const LINKS = [
  { href: '#/learn', id: 'learn', label: '学习' },
  { href: '#/lab/covered-call', id: 'lab', label: '实验台' },
  { href: '#/greeks', id: 'greeks', label: '希腊字母' },
  { href: '#/decide', id: 'decide', label: '决策' },
  { href: '#/quiz', id: 'quiz', label: '测验' },
]

export function Shell({ route, children }: { route: string; children: ReactNode }) {
  return (
    <div className="app">
      <a className="skip" href="#content">
        跳到内容
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#/">
            <span className="brand-mark">期</span>
            <span>
              <strong>期权台</strong>
              <small>OPTIONS DESK</small>
            </span>
          </a>
          <nav className="nav" aria-label="主导航">
            {LINKS.map((link) => (
              <a key={link.id} href={link.href} className={route === link.id ? 'is-on' : ''} aria-current={route === link.id ? 'page' : undefined}>
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main id="content" className="page">
        {children}
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <p>
            学习路径的主题顺序参考 Lawrence G. McMillan《期权投资策略》（原书第 5 版）。页面文字、例题和计算是原创教学，不是原文摘录。
          </p>
          <p>
            价格来自简化的布莱克–斯科尔斯模型，不计保证金、税费、买卖价差和提前行权。教学模拟，不是投资建议。
          </p>
        </div>
      </footer>
      <nav className="tabbar" aria-label="移动导航">
        {LINKS.map((link) => (
          <a key={link.id} href={link.href} className={route === link.id ? 'is-on' : ''} aria-current={route === link.id ? 'page' : undefined}>
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  )
}
