import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
export default function ProtectedRoute({ allowedRoles }) { const { user, loading } = useAuth(); const location = useLocation(); if (loading) return <div className="grid min-h-[60vh] place-items-center"><span className="loader"/></div>; if (!user) return <Navigate to="/login" state={{ from: location }} replace/>; if (allowedRoles?.length && !allowedRoles.includes(user.role)) return <Navigate to="/unauthorized" replace/>; return <Outlet/> }
