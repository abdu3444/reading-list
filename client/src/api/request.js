// request.js - the one helper every API module uses. Components never call fetch.
// JSON only when there is a body, checks response.ok, turns { error, details }
// into an Error (with err.details), handles 204 No Content.
const BASE_URL = import.meta.env.VITE_API_URL

// AuthContext gives the token to this module (before the first request of a reloaded
// page) and registers what to do when a sent token is refused with 401
let token = null
let onUnauthorized = () => {}

export function setAuthToken(value) {
  token = value
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

// withHeaders: true -> resolves to { data, headers } (used for X-Total-Count)
export async function request(path, { method = 'GET', body, signal, withHeaders = false } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const sentToken = token
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`

  const options = { method, signal, headers }
  if (body !== undefined) options.body = JSON.stringify(body)

  const response = await fetch(`${BASE_URL}${path}`, options)

  // a token was sent and refused (expired, user deleted...): the session is over
  if (response.status === 401 && sentToken) onUnauthorized()

  let data = null
  if (response.status !== 204) {
    try {
      data = await response.json()
    } catch {
      // the body was not JSON
    }
  }

  if (!response.ok) {
    const error = new Error(data?.error ?? `Request failed with status ${response.status}`)
    error.status = response.status
    error.details = Array.isArray(data?.details) ? data.details : []
    throw error
  }
  return withHeaders ? { data, headers: response.headers } : data
}
