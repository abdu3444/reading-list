// AuthContext - the session: { token, user } kept in localStorage, so a reload stays
// logged in. Nothing else is stored, and never the password.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import * as authApi from './api/auth.js'
import { setAuthToken, setUnauthorizedHandler } from './api/request.js'

const STORAGE_KEY = 'reading-list-session'

function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (typeof saved?.token === 'string' && saved.user) return saved
  } catch {
    // nothing saved, broken JSON or storage blocked
  }
  return null
}

function saveSession(session) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage blocked: the session only lasts until the page is closed
  }
}

// read once when the module loads: the token reaches request.js before the
// first request of a reloaded page
const initialSession = loadSession()
setAuthToken(initialSession?.token ?? null)

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const [session, setSession] = useState(initialSession)
  const [notice, setNotice] = useState(null) // e.g. "Your session has expired"

  const applySession = useCallback((next) => {
    setAuthToken(next?.token ?? null)
    saveSession(next)
    setSession(next)
  }, [])

  const logout = useCallback(() => {
    applySession(null)
    setNotice(null)
    navigate('/login')
  }, [applySession, navigate])

  // the API refused our token: log out and say why on the login page
  useEffect(() => {
    setUnauthorizedHandler(() => {
      applySession(null)
      setNotice('Your session has expired. Please log in again.')
      navigate('/login', { replace: true })
    })
    return () => setUnauthorizedHandler(() => {})
  }, [applySession, navigate])

  const login = useCallback(
    async (email, password) => {
      const { token, user } = await authApi.login(email, password)
      setNotice(null)
      applySession({ token, user })
      return user
    },
    [applySession],
  )

  // register creates the account (201, no token), then logs in with the same data
  const register = useCallback(
    async (email, password) => {
      await authApi.register(email, password)
      return login(email, password)
    },
    [login],
  )

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAdmin: session?.user?.role === 'admin',
      notice,
      login,
      register,
      logout,
    }),
    [session, notice, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
