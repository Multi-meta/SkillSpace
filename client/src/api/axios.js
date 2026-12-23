import axios from 'axios'

let accessToken = null
let onUnauthorized = () => {}
let refreshRequest = null
export const setAccessToken = (token) => { accessToken = token || null }
export const setUnauthorizedHandler = (handler) => { onUnauthorized = handler }

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api', withCredentials: true, headers: { 'Content-Type': 'application/json' } })
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})
api.interceptors.response.use((response) => response, async (error) => {
  const request = error.config
  if (error.response?.status !== 401 || !request || request._retried || request.url?.includes('/auth/refresh') || request.url?.includes('/auth/login') || request.url?.includes('/auth/register')) return Promise.reject(error)
  request._retried = true
  try {
    refreshRequest ||= api.post('/auth/refresh').finally(() => { refreshRequest = null })
    const { data } = await refreshRequest
    setAccessToken(data.accessToken)
    request.headers.Authorization = `Bearer ${data.accessToken}`
    return api(request)
  } catch (refreshError) {
    setAccessToken(null)
    onUnauthorized()
    return Promise.reject(refreshError)
  }
})
export default api
