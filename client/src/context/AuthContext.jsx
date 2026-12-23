import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { setAccessToken, setUnauthorizedHandler } from '../api/axios'

const AuthContext = createContext(null)
let sessionRestorePromise = null
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [accessTokenState, setAccessTokenState] = useState(null)
  const [loading, setLoading] = useState(true)
  const updateToken = (token) => { setAccessToken(token); setAccessTokenState(token || null) }
  const logout = useCallback(async () => {
    try { await api.post('/auth/logout') } catch { /* local session still ends */ }
    updateToken(null); setUser(null)
  }, [])
  useEffect(() => { setUnauthorizedHandler(() => { updateToken(null); setUser(null) }); return () => setUnauthorizedHandler(() => {}) }, [])
  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        sessionRestorePromise ||= (async () => {
          const { data } = await api.post('/auth/refresh')
          setAccessToken(data.accessToken)
          const me = await api.get('/auth/me')
          return { accessToken: data.accessToken, user: me.data.user }
        })().finally(() => { sessionRestorePromise = null })
        const session = await sessionRestorePromise
        if (active) { updateToken(session.accessToken); setUser(session.user) }
      }
      catch { if (active) { updateToken(null); setUser(null) } }
      finally { if (active) setLoading(false) }
    })()
    return () => { active = false }
  }, [])
  const login = async (credentials) => { const { data } = await api.post('/auth/login', credentials); updateToken(data.accessToken); setUser(data.user); return data.user }
  const register = async (details) => { const { data } = await api.post('/auth/register', details); return data.user }
  const updateProfile = async (profile) => { const { data } = await api.patch('/me/profile', profile); setUser(data.user); return data.user }
  const value = useMemo(() => ({ user, accessToken: accessTokenState, loading, login, register, logout, updateProfile }), [user, accessTokenState, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export const useAuth = () => { const context = useContext(AuthContext); if (!context) throw new Error('useAuth must be used inside AuthProvider'); return context }
