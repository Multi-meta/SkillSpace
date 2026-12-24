import { useEffect, useState } from 'react'
import api from '../api/axios'
import Loader from '../components/Loader'
import ErrorMessage, { apiError } from '../components/ErrorMessage'
import { BranchCard, SectionHeading } from '../components/Catalog'
import { Search, SlidersHorizontal } from 'lucide-react'

export default function Branches() {
  const [branches, setBranches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  useEffect(() => {
    let active = true
    api.get('/branches')
      .then(({ data }) => { if (active) setBranches(data.branches || []) })
      .catch((requestError) => { if (active) setError(apiError(requestError)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  if (loading) return <Loader label="Loading branch hubs" />
  const visible = branches.filter(branch => {
    const matchesText = `${branch.name} ${branch.description || ''} ${branch.slug}`.toLowerCase().includes(query.trim().toLowerCase())
    return matchesText && (filter === 'all' || branch.status === filter)
  })
  return <main className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
    <section className="branch-directory-hero relative mb-8 overflow-hidden rounded-[28px] border border-blue-100 bg-white px-6 py-8 shadow-sm sm:px-9 sm:py-10"><div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-blue-100/70 blur-3xl"/><div className="pointer-events-none absolute bottom-0 right-1/4 h-36 w-36 rounded-full bg-indigo-100/50 blur-3xl"/><div className="relative"><p className="text-xs font-black uppercase tracking-[.18em] text-blue-600">Your engineering journey starts here</p><h1 className="mt-3 max-w-2xl text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Find your <span className="text-blue-600">branch hub.</span></h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">Browse free academic learning, placement prep, and GATE resources made for your engineering path.</p><div className="mt-6 flex flex-wrap gap-2 text-xs font-bold"><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-700">Free academics</span><span className="rounded-full bg-blue-50 px-3 py-1.5 text-blue-700">Placement preparation</span><span className="rounded-full bg-violet-50 px-3 py-1.5 text-violet-700">GATE</span></div></div></section>
    <ErrorMessage message={error} />
    {branches.length > 0 && <><div className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between"><label className="flex min-w-0 flex-1 items-center gap-3 px-2"><Search size={18} className="shrink-0 text-slate-400"/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search branches, e.g. mechanical" className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-slate-400" aria-label="Search branches"/></label><div className="flex items-center gap-2 border-t border-slate-100 pt-3 sm:border-0 sm:pt-0"><SlidersHorizontal size={16} className="ml-2 text-slate-400"/>{[['all','All hubs'],['live','Available'],['coming_soon','Coming soon']].map(([value,label])=><button key={value} onClick={() => setFilter(value)} className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${filter === value ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>{label}<span className="ml-1 opacity-70">{value === 'all' ? branches.length : branches.filter(branch => branch.status === value).length}</span></button>)}</div></div><div className="mb-4 flex items-center justify-between"><p className="text-sm font-semibold text-slate-500">{visible.length} {visible.length === 1 ? 'hub' : 'hubs'} to explore</p>{query && <button onClick={() => setQuery('')} className="text-xs font-bold text-blue-600 hover:text-blue-800">Clear search</button>}</div>{visible.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{visible.map(branch => <BranchCard key={branch._id} branch={branch} />)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-9 text-center"><Search className="mx-auto text-slate-400" size={22}/><p className="mt-3 font-bold text-slate-700">No hubs match that search</p><p className="mt-1 text-sm text-slate-500">Try another branch name or change the filter.</p></div>}</>}
    {!branches.length && !error && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-9 text-center text-sm text-slate-500">No branches are available yet.</div>}
  </main>
}
