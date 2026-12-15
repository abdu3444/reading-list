// listQuery.js - checks the query string of GET /api/books and turns it
// into a MongoDB aggregation pipeline. No database access happens here.
import mongoose from 'mongoose';
import { GENRES } from './models/Book.js';

const SORT_FIELDS = ['title', 'author', 'year', 'rating', 'created'];
const ALLOWED = ['genre', 'read', 'q', 'tag', 'author', 'sort', 'order', 'limit', 'page'];
export const MAX_LIMIT = 50;

const positiveInt = (v) => (/^[1-9]\d*$/.test(v) ? Number(v) : null);
// user text is used inside a RegExp, so special characters must be escaped
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// returns { error } or { options }
export function parseListQuery(query) {
  for (const [name, value] of Object.entries(query)) {
    if (!ALLOWED.includes(name)) return { error: `unknown query parameter: ${name}` };
    if (Array.isArray(value)) return { error: `query parameter "${name}" is repeated` };
  }

  const o = { genre: null, read: null, q: '', tag: null, author: null, sort: 'created', order: 'asc', limit: 10, page: 1 };

  if (query.genre !== undefined) {
    if (!GENRES.includes(query.genre)) return { error: `genre must be one of: ${GENRES.join(', ')}` };
    o.genre = query.genre;
  }
  if (query.read !== undefined) {
    if (query.read !== 'true' && query.read !== 'false') return { error: 'read must be true or false' };
    o.read = query.read === 'true';
  }
  if (query.q !== undefined) o.q = query.q.trim();
  if (query.tag !== undefined) {
    const tag = query.tag.trim().toLowerCase();
    if (tag === '') return { error: 'tag must not be empty' };
    o.tag = tag;
  }
  if (query.author !== undefined) {
    if (!mongoose.isValidObjectId(query.author)) return { error: 'author must be a valid author id' };
    o.author = new mongoose.Types.ObjectId(query.author);
  }
  if (query.sort !== undefined) {
    if (!SORT_FIELDS.includes(query.sort)) return { error: `sort must be one of: ${SORT_FIELDS.join(', ')}` };
    o.sort = query.sort;
  }
  if (query.order !== undefined) {
    if (query.order !== 'asc' && query.order !== 'desc') return { error: 'order must be asc or desc' };
    o.order = query.order;
  }
  if (query.limit !== undefined) {
    const limit = positiveInt(query.limit);
    if (limit === null || limit > MAX_LIMIT) return { error: `limit must be an integer from 1 to ${MAX_LIMIT}` };
    o.limit = limit;
  }
  if (query.page !== undefined) {
    const page = positiveInt(query.page);
    if (page === null) return { error: 'page must be a positive integer' };
    o.page = page;
  }
  return { options: o };
}

// pipeline: filter -> join author -> search -> sort -> one page + total count
export function buildPipeline(o) {
  const match = {};
  if (o.genre) match.genre = o.genre;
  if (o.read !== null) match.read = o.read;
  if (o.tag) match.tags = o.tag;
  if (o.author) match.author = o.author;

  const pipeline = [
    { $match: match },
    { $lookup: { from: 'authors', localField: 'author', foreignField: '_id', as: 'author' } },
    { $unwind: '$author' },
  ];

  if (o.q) {
    const re = new RegExp(escapeRegex(o.q), 'i');
    pipeline.push({ $match: { $or: [{ title: re }, { 'author.name': re }] } });
  }

  const dir = o.order === 'desc' ? -1 : 1;
  const field = { title: 'titleLower', author: 'authorLower', year: 'year', rating: 'rating', created: 'createdAt' }[o.sort];
  pipeline.push({
    $addFields: {
      titleLower: { $toLower: '$title' },
      authorLower: { $toLower: '$author.name' },
      // books without a rating always go last, in both directions
      noRating: { $cond: [{ $eq: ['$rating', null] }, 1, 0] },
    },
  });
  const sort = o.sort === 'rating' ? { noRating: 1, rating: dir, _id: 1 } : { [field]: dir, _id: 1 };
  pipeline.push({ $sort: sort });

  pipeline.push({
    $facet: {
      items: [{ $skip: (o.page - 1) * o.limit }, { $limit: o.limit }],
      total: [{ $count: 'count' }],
    },
  });
  return pipeline;
}

// aggregate() returns plain objects, so they are shaped like toJSON() by hand
export function toApiBook(doc) {
  const { _id, __v, titleLower, authorLower, noRating, author, ...rest } = doc;
  return {
    id: String(_id),
    ...rest,
    author: { id: String(author._id), name: author.name },
  };
}
