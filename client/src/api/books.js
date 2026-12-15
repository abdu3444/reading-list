// books.js - every request to the Reading List API lives here.
// Components never build URLs or call fetch themselves.

const BASE_URL = import.meta.env.VITE_API_URL

// Shared helper: JSON only when there is a body, checks response.ok,
// turns { error } into an Error, handles 204 No Content.
// withHeaders: true -> returns { data, headers } instead of only the data
export async function request(path, { method = 'GET', body, signal, withHeaders = false } = {}) {
  const options = { method, signal }
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify(body)
  }

  const response = await fetch(`${BASE_URL}${path}`, options)

  if (response.status === 204) return withHeaders ? { data: null, headers: response.headers } : null

  let data = null
  try {
    data = await response.json()
  } catch {
    // the body was not JSON
  }

  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed with status ${response.status}`)
  }
  return withHeaders ? { data, headers: response.headers } : data
}

// query: { q, genre, read, tag, author, sort, order, limit, page } - empty values are left out.
// Resolves to { books, total }; total comes from the X-Total-Count header.
export async function getBooks(query = {}, signal) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== '' && value !== null && value !== undefined) params.set(key, value)
  }
  const qs = params.toString()
  const { data, headers } = await request(`/books${qs ? `?${qs}` : ''}`, { signal, withHeaders: true })
  return { books: data, total: Number(headers.get('X-Total-Count') ?? data.length) }
}

export const getStats = (signal) => request('/stats', { signal })
export const createBook = (book) => request('/books', { method: 'POST', body: book })
export const replaceBook = (id, book) => request(`/books/${id}`, { method: 'PUT', body: book })
export const updateBook = (id, changes) => request(`/books/${id}`, { method: 'PATCH', body: changes })
export const deleteBook = (id) => request(`/books/${id}`, { method: 'DELETE' })
