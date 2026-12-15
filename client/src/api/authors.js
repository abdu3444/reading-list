// authors.js - requests for /api/authors (uses the same helper as books.js)
import { request } from './books.js'

export const getAuthors = (signal) => request('/authors', { signal })
export const createAuthor = (author) => request('/authors', { method: 'POST', body: author })
