// LoginPage - log in or create an account (a mode toggle). Shows the server's
// messages, disables the button while the request runs, then returns to the page
// the visitor asked for.
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../AuthContext.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'

function LoginPage() {
  const { token, login, register, notice } = useAuth()
  const navigate = useNavigate()
  const from = useLocation().state?.from ?? '/'

  const [mode, setMode] = useState('login') // 'login' or 'register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)

  if (token) return <Navigate to={from} replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setPending(true)
    setError(null)
    try {
      if (mode === 'login') await login(email, password)
      else await register(email, password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err) // e.g. "Invalid email or password" or "an account with this email already exists"
      setPending(false)
    }
  }

  const switchMode = () => {
    setMode((m) => (m === 'login' ? 'register' : 'login'))
    setError(null)
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h2>{mode === 'login' ? 'Log in' : 'Create an account'}</h2>
      {notice && <p className="notice">{notice}</p>}
      <input type="email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input
        type="password"
        placeholder={mode === 'login' ? 'Password' : 'Password (at least 8 characters)'}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <ErrorMessage error={error} />
      <button type="submit" disabled={pending}>
        {pending ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}
      </button>
      <button type="button" className="link-button" onClick={switchMode} disabled={pending}>
        {mode === 'login' ? 'No account yet? Register' : 'Already registered? Log in'}
      </button>
    </form>
  )
}

export default LoginPage
