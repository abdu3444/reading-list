// listQuery.js - checks the query string of GET /api/books and turns it into
// a Mongoose filter, sort, skip and limit. No database access happens here.
import mongoose from 'mongoose';
import { GENRES } from './models/Book.js';

const ALLOWED = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];
const SORT_FIELDS = ['title', 'year', 'rating', 'createdAt'];
export const MAX_LIMIT = 50;

const positiveInt = (v) => (/^[1-9]\d*$/.test(v) ? Number(v) : null);
// the user's text becomes part of a RegExp, so its special characters are escaped
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// returns { error } or { filter, sort, skip, limit, page }
export function parseListQuery(query) {
  for (const [name, value] of Object.entries(query)) {
    if (!ALLOWED.includes(name)) return { error: `unknown query parameter: ${name}` };
    if (Array.isArray(value)) return { error: `query parameter "${name}" must not be repeated` };
  }

  const filter = {};
  if (query.genre !== undefined) {
    if (!GENRES.includes(query.genre)) return { error: `genre must be one of: ${GENRES.join(', ')}` };
    filter.genre = query.genre;
  }
  if (query.read !== undefined) {
    if (query.read !== 'true' && query.read !== 'false') return { error: 'read must be true or false' };
    filter.read = query.read === 'true';
  }
  if (query.author !== undefined) {
    if (!mongoose.isValidObjectId(query.author)) return { error: 'author must be a valid author id' };
    filter.author = query.author;
  }
  if (query.tag !== undefined) {
    const tag = query.tag.trim().toLowerCase();
    if (tag.length < 1 || tag.length > 20) return { error: 'tag must be 1 to 20 characters' };
    filter.tags = tag; // matches books whose tags array contains this tag
  }
  if (query.q !== undefined && query.q.trim() !== '') {
    filter.title = { $regex: escapeRegex(query.q.trim()), $options: 'i' };
  }

  let sortField = 'createdAt';
  if (query.sort !== undefined) {
    if (!SORT_FIELDS.includes(query.sort)) return { error: `sort must be one of: ${SORT_FIELDS.join(', ')}` };
    sortField = query.sort;
  }
  let direction = 1;
  if (query.order !== undefined) {
    if (query.order !== 'asc' && query.order !== 'desc') return { error: 'order must be asc or desc' };
    direction = query.order === 'desc' ? -1 : 1;
  }

  let limit = 10;
  if (query.limit !== undefined) {
    limit = positiveInt(query.limit);
    if (limit === null || limit > MAX_LIMIT) return { error: `limit must be an integer from 1 to ${MAX_LIMIT}` };
  }
  let page = 1;
  if (query.page !== undefined) {
    page = positiveInt(query.page);
    if (page === null) return { error: 'page must be a positive integer' };
  }

  // _id as a second key keeps the order stable between pages when values are equal
  const sort = { [sortField]: direction, _id: direction };
  return { filter, sort, skip: (page - 1) * limit, limit, page };
}
