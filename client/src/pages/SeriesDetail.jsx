import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Clock3, LockKeyhole } from 'lucide-react'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'
import Loader from '../components/Loader'
import ErrorMessage, { apiError } from '../components/ErrorMessage'
import { Badge, PriceTag } from '../components/Catalog'
import useCheckout from '../hooks/useCheckout'

export default function SeriesDetail() {
  const { slug } = useParams()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [access, setAccess] = useState(null)
  const [started, setStarted] = useState(false)
  const [passes, setPasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const checkoutState = useCheckout('testSeries', data?.series?._id)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const response = await api.get(`/test-series/${slug}`)
        if (!active) return
        setData(response.data)
        if (user) {
          try {
            const [result, enrollments] = await Promise.all([api.get('/me/access', { params: { itemType: 'testSeries', itemId: response.data.series._id } }), api.get('/enrollments/my')])
            if (active) { setAccess(result.data); setStarted((enrollments.data.enrollments || []).some(item => item.itemType === 'testSeries' && String(item.item?._id) === String(response.data.series._id))) }
          } catch (requestError) { if (active) setError(apiError(requestError)) }
        }
        try {
          const result = await api.get(`/test-series/${slug}/passes`)
          if (active) setPasses(result.data.passes || [])
        } catch (requestError) { if (active) setError(apiError(requestError)) }
      } catch (requestError) { if (active) setError(apiError(requestError)) }
      finally { if (active) setLoading(false) }
    })()
    return () => { active = false }
  }, [slug, user])

  if (loading) return <Loader label="Loading test series" />
  const series = data?.series
  const allowed = series?.accessType === 'free' || access?.allowed || user?.role === 'admin'
  const start = async () => {
    if (!user) { window.location.assign('/login'); return }
    setBusy(true); setError('')
    try { await api.post('/enroll/free', { itemType: 'testSeries', itemId: series._id }); setAccess({ allowed: true }); setStarted(true) }
    catch (requestError) { setError(apiError(requestError)) }
    finally { setBusy(false) }
  }

  return <main className="mx-auto max-w-5xl px-5 py-10 lg:px-8">
    <Link to="/test-series" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500"><ArrowLeft size={16} /> All test series</Link>
    <ErrorMessage message={error || checkoutState.message} />
    {series && <>
      <section id="series-access" className="mt-6 rounded-[28px] border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-5"><div>
          <div className="flex gap-2"><Badge>{series.category}</Badge>{series.accessType === 'free' ? <Badge tone="green">Free</Badge> : <Badge tone="amber">Paid</Badge>}</div>
          <h1 className="mt-4 text-3xl font-black tracking-tight">{series.title}</h1><p className="mt-4 max-w-3xl leading-7 text-slate-600">{series.description}</p>
        </div>
        {series.accessType === 'free' ? (started ? <a href="#tests" className="btn-primary">Continue</a> : <button disabled={busy} onClick={start} className="btn-primary">{busy ? 'Starting…' : 'Start free'}</button>) : allowed ? <a href="#tests" className="btn-primary">Continue</a> : <button disabled={checkoutState.busy} onClick={checkoutState.checkout} className="btn-primary">{checkoutState.busy ? 'Opening checkout…' : <>Unlock for <PriceTag price={series.price} /></>}</button>}
        </div>
      </section>
      {series.accessType === 'paid' && !allowed && <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/70 p-5"><h2 className="font-extrabold">Included in</h2>{passes.length ? <div className="mt-3 flex flex-wrap gap-2">{passes.map(pass => <Badge key={pass._id}>{pass.name}</Badge>)}</div> : <p className="mt-2 text-sm text-slate-600">No published pass currently includes this series.</p>}</div>}
      <section id="tests" className="mt-10"><h2 className="text-2xl font-black">Tests in this series</h2>
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">{(data.tests || []).map((test, index) => { const hasId = Boolean(test._id); const canTake = Boolean(user) && (test.isPreview || allowed) && hasId; return <div key={test._id || `${test.title}-${index}`} className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4 last:border-0"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-50 text-sm font-extrabold text-slate-500">{String(index + 1).padStart(2, '0')}</span><div className="min-w-0 flex-1"><p className="font-bold">{test.title}</p><p className="mt-1 flex items-center gap-3 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><Clock3 size={13} />{test.durationMinutes} min</span><span>{test.questionCount} questions</span></p></div>{test.isPreview ? <Badge tone="green">Free sample test</Badge> : allowed ? <Badge>Included</Badge> : <LockKeyhole size={17} className="text-slate-400" />}{canTake ? <Link to={`/tests/${test._id}`} state={{ title: test.title }} className="btn-primary">Start test</Link> : !user ? <Link to="/login" className="btn-quiet">Log in to try</Link> : !hasId ? <span className="text-xs text-amber-700">Test is not available yet</span> : <a href="#series-access" className="btn-quiet">Unlock series</a>}</div>})}</div>
        {!data.tests?.length && <p className="mt-4 text-sm text-slate-500">Tests are being prepared.</p>}
      </section>
    </>}
  </main>
}
