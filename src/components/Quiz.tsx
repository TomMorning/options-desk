import { useState } from 'react'
import { lessonById } from '../data/lessons'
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
    const comment =
      score === QUIZ.length
        ? '全部答对，核心直觉已经很稳了。可以去实验台自己组合多腿策略，试试在极端行情下的变化。'
        : score >= 12
          ? '大部分直觉已经很扎实。把下面做错的几道场景题看一遍，顺手点回实验台拖一下曲线就通了。'
          : '错题比分数更有价值——每道错题下面都附了对应课程和实验台直达链接，对照着看一遍印象最深。'

    return (
      <div className="quiz">
        <header className="page-intro">
          <p className="eyebrow">实战测验结果</p>
          <h1>
            {score} / {QUIZ.length} 题答对
          </h1>
          <p className="lede">{comment}</p>
          <p className="fine">
            本机最高记录：{Math.max(quizBest, score)} / {QUIZ.length}
          </p>
        </header>

        {misses.length > 0 && (
          <section className="misses">
            <h2 style={{ marginBottom: 12 }}>错题复盘（{misses.length} 题）</h2>
            {misses.map((question) => {
              const lesson = lessonById(question.lessonId)
              return (
                <article key={question.id}>
                  <h3>{question.prompt}</h3>
                  <p className="good" style={{ fontSize: 14, fontWeight: 600 }}>
                    正确答案：{question.choices[question.answer]}
                  </p>
                  <p className="fine" style={{ color: 'var(--ink-soft)', marginBottom: 10 }}>
                    {question.why}
                  </p>
                  <div className="row-actions" style={{ margin: 0 }}>
                    {lesson && (
                      <a className="chip" href={`#/learn/${lesson.id}`}>
                        复习课程：{lesson.title}
                      </a>
                    )}
                    {question.presetId && (
                      <a className="chip" href={`#/lab/${question.presetId}`}>
                        去实验台看图
                      </a>
                    )}
                  </div>
                </article>
              )
            })}
          </section>
        )}

        <div className="row-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setIndex(0)
              setPicks(QUIZ.map(() => null))
              setFinished(false)
            }}
          >
            重新测一次
          </button>
          <a className="btn btn-ghost" href="#/learn">
            回到课程目录
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="quiz">
      <header className="page-intro">
        <p className="eyebrow">
          实战场景测验 · 第 {index + 1} / {QUIZ.length} 题
          {quizBest > 0 ? ` · 历史最高 ${quizBest}/${QUIZ.length}` : ''}
        </p>
        <div className="bar" aria-hidden="true">
          <i style={{ width: `${((index + (picked !== null ? 1 : 0)) / QUIZ.length) * 100}%` }} />
        </div>
      </header>
      <article className="quiz-card">
        <h1>{item.prompt}</h1>
        <div className="choices">
          {item.choices.map((choice, choiceIndex) => {
            const cls =
              picked === null ? '' : choiceIndex === item.answer ? 'is-right' : choiceIndex === picked ? 'is-wrong' : ''
            return (
              <button
                key={choice}
                type="button"
                className={cls}
                onClick={() => choose(choiceIndex)}
                disabled={picked !== null}
              >
                {choice}
              </button>
            )
          })}
        </div>
        {picked !== null && (
          <p className="why">
            <strong>{picked === item.answer ? '答对了：' : '答错了：'}</strong>
            {item.why}
          </p>
        )}
        {picked !== null && (
          <div className="row-actions" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (index === QUIZ.length - 1) finish(picks)
                else setIndex((value) => value + 1)
              }}
            >
              {index === QUIZ.length - 1 ? '查看总成绩与复盘' : '下一题 →'}
            </button>
            {item.presetId && (
              <a className="btn btn-ghost" href={`#/lab/${item.presetId}`}>
                去实验台验证
              </a>
            )}
          </div>
        )}
      </article>
    </div>
  )
}
