// books.js - requests for /api/books and /api/stats
import { request } from './request.js'

// query: { q, genre, read, author, tag, sort, order, limit, page } - empty values are left out.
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
