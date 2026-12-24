import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import Loader from './components/Loader'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider, useAuth } from './context/AuthContext'
import Home from './pages/Home'
import { Login, Register } from './pages/Auth'
import Onboarding, { NotFound, Unauthorized } from './pages/Onboarding'
import BranchHub from './pages/BranchHub'
import CourseDetail from './pages/CourseDetail'
import SeriesList from './pages/SeriesList'
import SeriesDetail from './pages/SeriesDetail'
import Branches from './pages/Branches'
import TestAttempt from './pages/TestAttempt'
function AppRoutes(){const {loading}=useAuth();if(loading)return <><Navbar/><Loader/></>;return <><Navbar/><Routes><Route path="/" element={<Home/>}/><Route path="/login" element={<Login/>}/><Route path="/register" element={<Register/>}/><Route path="/unauthorized" element={<Unauthorized/>}/><Route element={<ProtectedRoute allowedRoles={['student']}/> }><Route path="/onboarding" element={<Onboarding/>}/><Route path="/learning" element={<Placeholder title="My Learning"/>}/></Route><Route element={<ProtectedRoute allowedRoles={['admin']}/> }><Route path="/admin" element={<Placeholder title="Admin"/>}/></Route><Route path="/branches" element={<Branches/>}/><Route path="/branch/:slug" element={<BranchHub/>}/><Route path="/courses/:slug" element={<CourseDetail/>}/><Route path="/test-series" element={<SeriesList/>}/><Route path="/test-series/:slug" element={<SeriesDetail/>}/><Route path="/tests/:id" element={<TestAttempt/>}/><Route path="/roadmap" element={<Placeholder title="Roadmap"/>}/><Route path="/passes" element={<Placeholder title="Passes"/>}/><Route path="*" element={<NotFound/>}/></Routes></>}
function Placeholder({title}){return <main className="mx-auto max-w-7xl px-5 py-16 lg:px-8"><p className="text-xs font-black uppercase tracking-[.18em] text-blue-600">Coming up in SkillSpace</p><h1 className="mt-3 text-4xl font-black">{title}</h1><p className="mt-3 text-slate-500">This page will connect to your learning hub.</p></main>}
export default function App(){return <BrowserRouter><AuthProvider><AppRoutes/></AuthProvider></BrowserRouter>}
