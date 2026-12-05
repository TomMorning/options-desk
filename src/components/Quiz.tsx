import { useState } from 'react'
import { QUIZ } from '../data/quiz'
import { useProgress } from '../state/progress'

export function Quiz() {
  const { quizBest, setQuizBest } = useProgress()
  const [index, setIndex] = useState(0)
  const [picks, setPicks] = useState<(number | null)[]>(() => QUIZ.map(() => null))
  const [finished, setFinished] = useState(false)
  const item = QUIZ[index]
  const picked = picks[index]

  function choose(choice: number) {
    if (picked !== null) return
    setPicks((prev) => prev.map((value, i) => (i === index ? choice : value)))
  }

  function finish(nextPicks: (number | null)[]) {
    const score = nextPicks.reduce<number>((sum, choice, i) => sum + (choice === QUIZ[i].answer ? 1 : 0), 0)
    setQuizBest(score)
    setFinished(true)
  }

  if (finished) {
    const score = picks.reduce<number>((sum, choice, i) => sum + (choice === QUIZ[i].answer ? 1 : 0), 0)
    const misses = QUIZ.filter((question, i) => picks[i] !== question.answer)
    return (
      <div className="quiz">
        <header className="page-intro">
          <p className="eyebrow">测验</p>
          <h1>
            {score} / {QUIZ.length}
          </h1>
          <p className="lede">
            {score === QUIZ.length
              ? '这组成立。回到实验台，把铁鹰和比率价差的右端再拖一次，确认你真的看见了没有底的那一边。'
              : '错的那几题比分数重要。看完解释，去实验台把对应的形状拖一遍。'}
          </p>
          <p className="fine">本机最好成绩 {Math.max(quizBest, score)} / {QUIZ.length}</p>
        </header>
        {misses.length > 0 && (
          <div className="misses">
            {misses.map((question) => (
              <article key={question.id}>
                <h2>{question.prompt}</h2>
                <p>{question.why}</p>
              </article>
            ))}
          </div>
        )}
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setIndex(0)
            setPicks(QUIZ.map(() => null))
            setFinished(false)
          }}
        >
          再做一次
        </button>
      </div>
    )
  }

  return (
    <div className="quiz">
      <header className="page-intro">
        <p className="eyebrow">
          测验 · {index + 1} / {QUIZ.length}
          {quizBest > 0 ? ` · 最好 ${quizBest}` : ''}
        </p>
        <div className="bar" aria-hidden="true">
          <i style={{ width: `${(index / QUIZ.length) * 100}%` }} />
        </div>
      </header>
      <article className="quiz-card">
        <h1>{item.prompt}</h1>
        <div className="choices">
          {item.choices.map((choice, choiceIndex) => {
            const cls =
              picked === null ? '' : choiceIndex === item.answer ? 'is-right' : choiceIndex === picked ? 'is-wrong' : ''
            return (
              <button key={choice} type="button" className={cls} onClick={() => choose(choiceIndex)} disabled={picked !== null}>
                {choice}
              </button>
            )
          })}
        </div>
        {picked !== null && <p className="why">{item.why}</p>}
        {picked !== null && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (index === QUIZ.length - 1) finish(picks)
              else setIndex((value) => value + 1)
            }}
          >
            {index === QUIZ.length - 1 ? '看结果' : '下一题'}
          </button>
        )}
      </article>
    </div>
  )
}
