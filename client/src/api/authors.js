// authors.js - requests for /api/authors
import { request } from './request.js'

export const getAuthors = (signal) => request('/authors', { signal })
export const createAuthor = (author) => request('/authors', { method: 'POST', body: author })
export const deleteAuthor = (id) => request(`/authors/${id}`, { method: 'DELETE' })
export const updateAuthor = (id, changes) => request(`/authors/${id}`, { method: 'PATCH', body: changes })
