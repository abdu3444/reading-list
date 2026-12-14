// books.js - every request to the Reading List API lives here.
// Components never build URLs or call fetch themselves.

const BASE_URL = import.meta.env.VITE_API_URL

// Shared helper: JSON only when there is a body, checks response.ok,
// turns { error } into an Error, handles 204 No Content.
async function request(path, { method = 'GET', body, signal } = {}) {
  const options = { method, signal }
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(body)
  }

  const response = await fetch(`${BASE_URL}${path}`, options)

  if (response.status === 204) return null

  let data = null
  try {
    data = await response.json()
  } catch {
    // the body was not JSON
  }

  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed with status ${response.status}`)
  }
  return data
}

// query: { q, genre, read, sort, order } - empty values are left out
export function getBooks(query = {}, signal) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== '' && value !== null && value !== undefined) params.set(key, value)
  }
  const qs = params.toString()
  return request(`/books${qs ? `?${qs}` : ''}`, { signal })
}

export const getStats = (signal) => request('/stats', { signal })
export const createBook = (book) => request('/books', { method: 'POST', body: book })
export const replaceBook = (id, book) => request(`/books/${id}`, { method: 'PUT', body: book })
export const updateBook = (id, changes) => request(`/books/${id}`, { method: 'PATCH', body: changes })
export const deleteBook = (id) => request(`/books/${id}`, { method: 'DELETE' })
