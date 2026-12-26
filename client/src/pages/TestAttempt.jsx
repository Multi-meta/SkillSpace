import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Clock3, Send } from 'lucide-react'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'
import Loader from '../components/Loader'
import ErrorMessage, { apiError } from '../components/ErrorMessage'

function formatTime(seconds) { return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}` }

export default function TestAttempt() {
  const { id } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [test, setTest] = useState(null)
  const [attemptId, setAttemptId] = useState('')
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})
  const [current, setCurrent] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(null)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const title = location.state?.title || test?.title || 'Practice test'

  const submit = useCallback(async (automatic = false) => {
    if (!attemptId || submitting.current) return
    submitting.current = true
    setSaving(true)
    setError('')
    try {
      const response = await api.post(`/attempts/${attemptId}/submit`)
      setResult(response.data)
    } catch (requestError) {
      setError(apiError(requestError))
      submitting.current = false
      if (!automatic) setSaving(false)
    } finally {
      if (submitting.current) setSaving(false)
    }
  }, [attemptId])

  useEffect(() => {
    if (!user) { setLoading(false); return undefined }
    let active = true
    ;(async () => {
      try {
        const [testResponse, startResponse] = await Promise.all([api.get(`/tests/${id}`), api.post(`/tests/${id}/start`)] )
        if (!active) return
        setTest(testResponse.data.test)
        setAttemptId(startResponse.data.attemptId)
        setQuestions(startResponse.data.questions || [])
        const remaining = new Date(startResponse.data.endsAt).getTime() - new Date(startResponse.data.serverTime).getTime()
        setSecondsLeft(Math.max(0, Math.ceil(remaining / 1000)))
        const attemptResponse = await api.get(`/attempts/${startResponse.data.attemptId}`)
        if (active) setAnswers(Object.fromEntries((attemptResponse.data.answers || []).map(answer => [String(answer.question), answer.selectedOption])))
      } catch (requestError) { if (active) setError(apiError(requestError)) }
      finally { if (active) setLoading(false) }
    })()
    return () => { active = false }
  }, [id, user])

  useEffect(() => {
    if (secondsLeft == null || result) return undefined
    if (secondsLeft <= 0) { submit(true); return undefined }
    const timer = window.setTimeout(() => setSecondsLeft(value => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [secondsLeft, result, submit])

  const chooseAnswer = async (questionId, selectedOption) => {
    if (saving || result) return
    setSaving(true)
    setError('')
    try {
      await api.put(`/attempts/${attemptId}/answer`, { questionId, selectedOption })
      setAnswers(previous => ({ ...previous, [String(questionId)]: selectedOption }))
    } catch (requestError) { setError(apiError(requestError)) }
    finally { setSaving(false) }
  }

  if (loading) return <Loader label="Preparing your test" />
  if (!user) return <main className="mx-auto max-w-3xl px-5 py-16 text-center"><div className="rounded-3xl border border-slate-200 bg-white p-8"><h1 className="text-2xl font-black">Sign in to take this test</h1><p className="mt-2 text-slate-500">Your answers and score are saved to your student account.</p><Link to="/login" className="btn-primary mt-5">Log in</Link></div></main>
  if (result) return <main className="mx-auto max-w-3xl px-5 py-12"><div className="rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm sm:p-10"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><Check size={26}/></span><p className="mt-5 text-xs font-black uppercase tracking-[.18em] text-blue-600">Test submitted</p><h1 className="mt-2 text-3xl font-black">{title}</h1><p className="mt-5 text-5xl font-black text-blue-700">{result.score} <span className="text-base font-bold text-slate-400">/ {test?.maxScore ?? '?'} points</span></p><p className="mt-2 text-sm font-bold text-slate-600">Current score (best attempt): {result.currentScore ?? result.score} / {test?.maxScore ?? '?'} points</p><div className="mt-6 grid grid-cols-3 gap-3"><ResultStat label="Correct" value={result.correct}/><ResultStat label="Wrong" value={result.wrong}/><ResultStat label="Unanswered" value={result.unanswered}/></div><p className="mt-5 text-sm text-slate-500">Time taken: {Math.floor((result.timeTakenSec || 0) / 60)}m {(result.timeTakenSec || 0) % 60}s</p><Link to="/learning" state={{tab:'Test attempts'}} className="btn-primary mt-7">View all attempts</Link></div></main>
  if (error && !questions.length) return <main className="mx-auto max-w-3xl px-5 py-10"><Link to="/test-series" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-slate-500"><ArrowLeft size={16}/> Test series</Link><ErrorMessage message={error}/>{error.toLowerCase().includes('attempts')&&<div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-5"><p className="font-bold text-slate-800">You’ve used the allowed attempts for this test.</p><p className="mt-1 text-sm text-slate-600">You can review your recorded score and attempt status in My Learning.</p><Link to="/learning" state={{tab:'Test attempts'}} className="btn-primary mt-4">View test attempts</Link></div>}</main>

  const question = questions[current]
  return <main className="mx-auto max-w-5xl px-5 py-8 lg:px-8">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><Link to="/test-series" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500"><ArrowLeft size={16}/> Exit test</Link><h1 className="mt-3 text-2xl font-black sm:text-3xl">{title}</h1><p className="mt-1 text-sm text-slate-500">Question {Math.min(current + 1, questions.length)} of {questions.length}</p></div><div className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 font-black ${secondsLeft < 60 ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-blue-100 bg-blue-50 text-blue-700'}`}><Clock3 size={18}/>{formatTime(secondsLeft || 0)}</div></div>
    <ErrorMessage message={error}/>
    {question ? <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_250px]"><section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><div className="flex items-start justify-between gap-3"><BadgeText>{question.topic || 'General'}</BadgeText><span className="text-xs font-bold capitalize text-slate-400">{question.difficulty || 'Practice'}</span></div><h2 className="mt-5 text-xl font-extrabold leading-8">{question.text}</h2><div className="mt-6 space-y-3">{question.options.map((option, index) => { const selected = answers[String(question._id)] === index; return <button key={`${question._id}-${index}`} disabled={saving} onClick={() => chooseAnswer(question._id, index)} className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition ${selected ? 'border-blue-500 bg-blue-50 text-blue-900 ring-2 ring-blue-100' : 'border-slate-200 hover:border-blue-200 hover:bg-slate-50'}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black ${selected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{String.fromCharCode(65 + index)}</span><span className="pt-1">{option}</span></button> })}</div><div className="mt-7 flex items-center justify-between border-t border-slate-100 pt-5"><button disabled={current === 0 || saving} onClick={() => setCurrent(value => value - 1)} className="btn-quiet"><ChevronLeft size={16}/> Previous</button>{current < questions.length - 1 ? <button disabled={saving} onClick={() => setCurrent(value => value + 1)} className="btn-primary">Next <ChevronRight size={16}/></button> : <button disabled={saving} onClick={() => submit(false)} className="btn-primary"><Send size={15}/>{saving ? 'Submitting…' : 'Submit test'}</button>}</div></section><aside className="h-fit rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold">Question map</h2><div className="mt-4 grid grid-cols-5 gap-2">{questions.map((item, index) => <button key={item._id} onClick={() => setCurrent(index)} className={`grid aspect-square place-items-center rounded-xl text-xs font-extrabold ${index === current ? 'bg-blue-600 text-white' : answers[String(item._id)] !== undefined ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>{index + 1}</button>)}</div><p className="mt-4 text-xs leading-5 text-slate-500">{Object.keys(answers).length} answered · {questions.length - Object.keys(answers).length} remaining</p><button disabled={saving} onClick={() => submit(false)} className="btn-primary mt-5 w-full justify-center"><Send size={15}/>{saving ? 'Saving…' : 'Submit test'}</button></aside></div> : <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-9 text-center text-sm text-slate-500">This test has no questions yet.</div>}
  </main>
}

function ResultStat({ label, value }) { return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xl font-black">{value ?? 0}</p><p className="mt-1 text-xs font-bold text-slate-500">{label}</p></div> }
function BadgeText({ children }) { return <span className="rounded-full bg-blue-50 px-3 py-1 text-[11px] font-extrabold capitalize text-blue-700">{children}</span> }
