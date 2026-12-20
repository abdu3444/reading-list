// request.js - the one helper every API module uses. Components never call fetch.
// JSON only when there is a body, checks response.ok, turns { error, details }
// into an Error (with err.details), handles 204 No Content.
const BASE_URL = import.meta.env.VITE_API_URL

// withHeaders: true -> resolves to { data, headers } (used for X-Total-Count)
export async function request(path, { method = 'GET', body, signal, withHeaders = false } = {}) {
  const options = { method, signal }
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(body)
  }

  const response = await fetch(`${BASE_URL}${path}`, options)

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
