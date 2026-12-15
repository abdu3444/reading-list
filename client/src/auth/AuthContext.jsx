// AuthContext - who is logged in, shared with every component.
// status: 'checking' (token found, asking /auth/me), 'guest' or 'user'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getToken, setToken } from './tokenStore.js'
import * as authApi from '../api/auth.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(() => (getToken() ? 'checking' : 'guest'))

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    setStatus('guest')
  }, [])

  // a saved token may have expired: check it once when the app starts
  useEffect(() => {
    if (status !== 'checking') return
    const controller = new AbortController()
    authApi
      .getMe(controller.signal)
      .then((me) => {
        setUser(me)
        setStatus('user')
      })
      .catch((err) => {
        if (err.name !== 'AbortError') logout()
      })
    return () => controller.abort()
  }, [status, logout])

  // any request answered with 401 logs the user out
  useEffect(() => {
    window.addEventListener('auth:unauthorized', logout)
    return () => window.removeEventListener('auth:unauthorized', logout)
  }, [logout])

  const finishLogin = useCallback(({ user, token }) => {
    setToken(token)
    setUser(user)
    setStatus('user')
    return user
  }, [])

  const login = useCallback((email, password) => authApi.login(email, password).then(finishLogin), [finishLogin])
  const register = useCallback(
    (name, email, password) => authApi.register(name, email, password).then(finishLogin),
    [finishLogin],
  )

  // owner or admin - the same rule as the server, used to hide buttons
  const canChange = useCallback(
    (book) => !!user && (user.role === 'admin' || String(book.owner) === user.id),
    [user],
  )

  const value = useMemo(
    () => ({ user, status, login, register, logout, canChange, isAdmin: user?.role === 'admin' }),
    [user, status, login, register, logout, canChange],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
