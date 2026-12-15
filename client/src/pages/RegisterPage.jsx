// RegisterPage - creates a normal "user" account and logs in at once
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'

function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const from = useLocation().state?.from ?? '/'

  const [form, setForm] = useState({ name: '', email: '', password: '', repeat: '' })
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    // checked here only to save a request; the server checks again
    if (form.password !== form.repeat) return setError('the two passwords are different')
    setError(null)
    setSending(true)
    try {
      await register(form.name, form.email, form.password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h2>Register</h2>
      <input placeholder="Name" autoComplete="name" value={form.name} onChange={set('name')} required />
      <input type="email" placeholder="Email" autoComplete="email" value={form.email} onChange={set('email')} required />
      <input type="password" placeholder="Password (8 to 72 characters)" autoComplete="new-password" minLength={8} maxLength={72} value={form.password} onChange={set('password')} required />
      <input type="password" placeholder="Repeat the password" autoComplete="new-password" value={form.repeat} onChange={set('repeat')} required />
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={sending}>{sending ? 'Creating...' : 'Create account'}</button>
      <p className="muted">Already registered? <Link to="/login" state={{ from }}>Log in</Link></p>
    </form>
  )
}

export default RegisterPage
