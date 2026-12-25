import { useEffect, useState } from 'react'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'
import useCheckout from '../hooks/useCheckout'
import Loader from '../components/Loader'
import ErrorMessage, { apiError } from '../components/ErrorMessage'
import { PriceTag } from '../components/Catalog'

function PassCard({ pass, active }) {
  const { checkout, busy, message } = useCheckout('pass', pass._id)
  const summary = pass.summary || {}
  const lines = Object.entries(summary).flatMap(([category, counts]) => {
    const count = (counts.courses || 0) + (counts.testSeries || 0)
    return count ? [`${category}: ${counts.courses || 0} courses, ${counts.testSeries || 0} test series`] : []
  })
  return <article className="course-card flex flex-col">
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-black">{pass.name}</h2><p className="mt-1 text-sm text-slate-500">Valid for {pass.validityDays} days</p></div><PriceTag price={pass.price}/></div>
    {pass.description && <p className="mt-4 text-sm leading-6 text-slate-600">{pass.description}</p>}
    <h3 className="mt-5 text-sm font-extrabold">What it covers</h3>
    {lines.length ? <ul className="mt-2 space-y-1 text-sm text-slate-600">{lines.map(line => <li key={line}>• {line}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Coverage details are available in the pass rules.</p>}
    <div className="mt-auto pt-6">{active ? <p className="font-bold text-emerald-700">Active until {new Date(active.expiresAt).toLocaleDateString()}</p> : <button className="btn-primary" disabled={busy} onClick={checkout}>{busy ? 'Opening checkout…' : 'Buy pass'}</button>}<ErrorMessage message={message}/></div>
  </article>
}

export default function Passes() {
  const { user } = useAuth()
  const [passes, setPasses] = useState([]), [enrollments, setEnrollments] = useState([]), [loading, setLoading] = useState(true), [error, setError] = useState('')
  useEffect(() => { let live = true; (async () => { try { const result = await api.get('/passes'); let mine = []; if (user) { const response = await api.get('/enrollments/my'); mine = response.data.enrollments || [] } if (live) { setPasses(result.data.passes || []); setEnrollments(mine) } } catch (e) { if (live) setError(apiError(e)) } finally { if (live) setLoading(false) } })(); return () => { live = false } }, [user])
  if (loading) return <Loader label="Loading passes"/>
  const activeFor = (id) => enrollments.find(e => e.itemType === 'pass' && String(e.item?._id) === String(id) && new Date(e.expiresAt) > new Date())
  return <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8"><p className="text-xs font-black uppercase tracking-[.18em] text-blue-600">One pass, more learning</p><h1 className="mt-2 text-3xl font-black">SkillSpace passes</h1><p className="mt-2 text-slate-600">Unlock eligible placement and GATE learning for a limited time.</p><ErrorMessage message={error}/><div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{passes.map(pass => <PassCard key={pass._id} pass={pass} active={activeFor(pass._id)}/>)}</div>{!passes.length && <p className="mt-8 text-slate-500">No passes are available right now.</p>}</main>
}
