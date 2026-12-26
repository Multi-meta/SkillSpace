import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, BookOpen, Eye, EyeOff, ShieldCheck, Sparkles, UserRound, UsersRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import ErrorMessage, { apiError } from '../components/ErrorMessage'
function AuthShell({ title, subtitle, children, footer, mode }) { return <div className="auth-bg min-h-[calc(100vh-76px)] px-5 py-12"><div className="mx-auto grid max-w-5xl overflow-hidden rounded-[30px] border border-white bg-white shadow-[0_30px_100px_-40px_rgba(30,64,175,.35)] lg:grid-cols-[.9fr_1.1fr]"><aside className="relative hidden overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 p-10 text-white lg:flex lg:flex-col lg:justify-between"><div className="absolute -right-24 -top-20 h-72 w-72 rounded-full border border-white/10"/><div className="absolute -bottom-28 -left-20 h-80 w-80 rounded-full border border-white/10"/><Link to="/" className="relative flex items-center gap-2 font-black"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15"><Sparkles size={17}/></span>SkillSpace</Link><div className="relative"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"><BookOpen/></span><h2 className="mt-6 text-3xl font-black leading-tight">A little progress<br/>goes a long way.</h2><p className="mt-4 max-w-sm leading-7 text-blue-100">Build your academic confidence and career readiness, one focused session at a time.</p><div className="mt-8 flex gap-2">{[0,1,2].map(i=><i key={i} className={`h-1.5 rounded-full ${i===mode?'w-8 bg-white':'w-2 bg-white/40'}`}/>)}</div></div><p className="relative text-xs text-blue-100/70">Made for every engineering student in India.</p></aside><main className="p-7 sm:p-11 lg:p-14"><Link to="/" className="text-sm font-bold text-blue-600 lg:hidden">← SkillSpace</Link><p className="mt-5 text-xs font-black uppercase tracking-[.18em] text-blue-600">Welcome to SkillSpace</p><h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">{title}</h1><p className="mt-2 text-sm text-slate-500">{subtitle}</p><div className="mt-8">{children}</div><p className="mt-7 text-center text-sm text-slate-500">{footer}</p></main></div></div> }
const roleOptions = [
  { value: 'student', label: 'Student', Icon: UserRound },
  { value: 'teacher', label: 'Teacher', Icon: UsersRound },
  { value: 'admin', label: 'Admin', Icon: ShieldCheck }
]

function landingFor(user) {
  if (user.role === 'admin') return '/admin'
  if (user.role === 'teacher') return '/'
  return user.profile?.branch ? '/' : '/onboarding'
}

export function Login() {
  const { login, user, loading } = useAuth()
  const navigate = useNavigate(), location = useLocation()
  const [form, setForm] = useState({ email: '', password: '', role: 'student' })
  const [showPassword, setShowPassword] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  if (!loading && user) return <Navigate to={landingFor(user)} replace />
  const submit = async (event) => {
    event.preventDefault(); setError(''); setBusy(true)
    try {
      const loggedInUser = await login(form)
      const destination = loggedInUser.role === 'student' ? (location.state?.from?.pathname || landingFor(loggedInUser)) : landingFor(loggedInUser)
      navigate(destination, { replace: true })
    } catch (requestError) { setError(apiError(requestError)) } finally { setBusy(false) }
  }
  return <AuthShell mode={0} title="Welcome back" subtitle="Pick up right where you left off." footer={<>New to SkillSpace? <Link className="font-bold text-blue-600" to="/register">Create an account</Link></>}>
    <form onSubmit={submit} className="space-y-5"><ErrorMessage message={error}/>
      <fieldset><legend className="field-label">Log in as</legend><div className="mt-2 grid grid-cols-3 gap-2">{roleOptions.map(({ value, label, Icon }) => <button key={value} type="button" aria-pressed={form.role === value} onClick={() => setForm({ ...form, role: value })} className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-extrabold transition sm:flex-row sm:text-sm ${form.role === value ? 'border-blue-500 bg-blue-50 text-blue-700 ring-2 ring-blue-100' : 'border-slate-200 text-slate-600 hover:border-blue-200 hover:bg-slate-50'}`}><Icon size={17}/>{label}</button>)}</div></fieldset>
      <label className="field-label">Email address<input className="field" type="email" autoComplete="email" required placeholder="you@college.edu" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })}/></label>
      <label className="field-label">Password<div className="relative mt-2"><input className="field mt-0 pr-12" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required placeholder="Enter your password" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })}/><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-700">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>
      <button disabled={busy} className="btn-primary w-full justify-center py-3.5">{busy ? 'Signing in…' : `Log in as ${form.role[0].toUpperCase()}${form.role.slice(1)}`} <ArrowRight size={16}/></button><p className="text-center text-xs text-slate-400">Your next study session is waiting.</p>
    </form>
  </AuthShell>
}

export function Register() {
  const { register } = useAuth(), navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault(); setError(''); setBusy(true)
    try { await register(form); navigate('/login', { state: { registered: true }, replace: true }) }
    catch (requestError) { setError(apiError(requestError)) } finally { setBusy(false) }
  }
  return <AuthShell mode={1} title="Start learning free" subtitle="Create an account and make your next step count." footer={<>Already have an account? <Link className="font-bold text-blue-600" to="/login">Log in</Link></>}>
    <form onSubmit={submit} className="space-y-4"><ErrorMessage message={error}/>
      <label className="field-label">Full name<input className="field" autoComplete="name" required minLength="2" placeholder="Your name" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })}/></label>
      <label className="field-label">Email address<input className="field" type="email" autoComplete="email" required placeholder="you@college.edu" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })}/></label>
      <label className="field-label">Password<div className="relative mt-2"><input className="field mt-0 pr-12" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength="8" required placeholder="At least 8 characters" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })}/><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-700">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label>
      <button disabled={busy} className="btn-primary mt-2 w-full justify-center py-3.5">{busy ? 'Creating account…' : 'Create account'} <ArrowRight size={16}/></button>
    </form>
  </AuthShell>
}
