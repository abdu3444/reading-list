// auth.js - requests for registration, login and the current user
import { request } from './request.js'

export const register = (email, password) =>
  request('/auth/register', { method: 'POST', body: { email, password } })

// resolves to { token, user }
export const login = (email, password) =>
  request('/auth/login', { method: 'POST', body: { email, password } })

export const getMe = (signal) => request('/me', { signal })
