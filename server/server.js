import express from 'express';
import cors from 'cors';
import * as store from './booksStore.js';
import { validateBook, parseId, GENRES } from './validate.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

// ---------- helpers ----------
function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

// ---------- books: read ----------
const SORT_FIELDS = ['title', 'author', 'year', 'rating'];
const ALLOWED_PARAMS = ['genre', 'read', 'q', 'sort', 'order', 'limit', 'page'];

// Reads and checks the query string. Returns { error } or { options }.
function parseListQuery(query) {
  for (const [name, value] of Object.entries(query)) {
    if (!ALLOWED_PARAMS.includes(name)) return { error: `unknown query parameter: ${name}` };
    if (Array.isArray(value)) return { error: `query parameter "${name}" is repeated` };
  }

  const options = { genre: null, read: null, q: '', sort: 'id', order: 'asc', limit: 50, page: 1 };

  if (query.genre !== undefined) {
    if (!GENRES.includes(query.genre)) return { error: `genre must be one of: ${GENRES.join(', ')}` };
    options.genre = query.genre;
  }
  if (query.read !== undefined) {
    if (query.read !== 'true' && query.read !== 'false') return { error: 'read must be true or false' };
    options.read = query.read === 'true';
  }
  if (query.q !== undefined) options.q = query.q.trim().toLowerCase();
  if (query.sort !== undefined) {
    if (!SORT_FIELDS.includes(query.sort)) return { error: `sort must be one of: ${SORT_FIELDS.join(', ')}` };
    options.sort = query.sort;
  }
  if (query.order !== undefined) {
    if (query.order !== 'asc' && query.order !== 'desc') return { error: 'order must be asc or desc' };
    options.order = query.order;
  }
  if (query.limit !== undefined) {
    const limit = parseId(query.limit);
    if (limit === null || limit > 50) return { error: 'limit must be an integer from 1 to 50' };
    options.limit = limit;
  }
  if (query.page !== undefined) {
    const page = parseId(query.page);
    if (page === null) return { error: 'page must be a positive integer' };
    options.page = page;
  }
  return { options };
}

function compareBooks(a, b, field) {
  if (field === 'title' || field === 'author') {
    return a[field].localeCompare(b[field], undefined, { sensitivity: 'base' });
  }
  return a[field] - b[field];
}

app.get('/api/books', async (req, res) => {
  const { error, options } = parseListQuery(req.query);
  if (error) return sendError(res, 400, error);

  const books = await store.getAll();

  let result = books.filter(
    (b) =>
      (options.genre === null || b.genre === options.genre) &&
      (options.read === null || b.read === options.read) &&
      (options.q === '' ||
        b.title.toLowerCase().includes(options.q) ||
        b.author.toLowerCase().includes(options.q)),
  );

  // filter() already returned a new array, so sorting never changes the store
  const direction = options.order === 'desc' ? -1 : 1;
  result = [...result].sort((a, b) => {
    if (options.sort === 'rating') {
      // books without a rating always go last, in both directions
      if (a.rating === null && b.rating === null) return a.id - b.id;
      if (a.rating === null) return 1;
      if (b.rating === null) return -1;
    }
    return direction * compareBooks(a, b, options.sort);
  });

  const start = (options.page - 1) * options.limit;
  res.json(result.slice(start, start + options.limit));
});

app.get('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, 'id must be a positive integer');

  const book = await store.getById(id);
  if (!book) return sendError(res, 404, `book ${id} not found`);

  res.json(book);
});

// two books may not have the same title + author (case-insensitive)
async function isDuplicate(book, ignoreId = null) {
  const books = await store.getAll();
  return books.some(
    (b) =>
      b.id !== ignoreId &&
      b.title.toLowerCase() === book.title.toLowerCase() &&
      b.author.toLowerCase() === book.author.toLowerCase(),
  );
}

// ---------- books: create ----------
app.post('/api/books', async (req, res) => {
  // the id in the body is ignored: validateBook only copies the known fields
  const { errors, book } = validateBook(req.body);
  if (errors.length > 0) return sendError(res, 400, errors.join('; '));

  if (await isDuplicate(book)) {
    return sendError(res, 409, 'a book with the same title and author already exists');
  }

  const created = await store.create(book);
  res.status(201).location(`/api/books/${created.id}`).json(created);
});

// ---------- books: replace (PUT) ----------
app.put('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, 'id must be a positive integer');

  const existing = await store.getById(id);
  if (!existing) return sendError(res, 404, `book ${id} not found`);

  // PUT needs a complete body; missing optional fields go back to their defaults
  const { errors, book } = validateBook(req.body);
  if (errors.length > 0) return sendError(res, 400, errors.join('; '));

  if (await isDuplicate(book, id)) {
    return sendError(res, 409, 'a book with the same title and author already exists');
  }

  const updated = await store.replace(id, book);
  res.json(updated);
});

// ---------- books: partial update (PATCH) ----------
const FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating'];

app.patch('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, 'id must be a positive integer');

  if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return sendError(res, 400, 'body must be a JSON object');
  }

  const existing = await store.getById(id);
  if (!existing) return sendError(res, 404, `book ${id} not found`);

  // copy only the known fields that were sent; unknown fields are ignored
  const changes = {};
  for (const field of FIELDS) {
    if (Object.hasOwn(req.body, field)) changes[field] = req.body[field];
  }

  // the merged book must pass the same validation as a complete book
  const merged = { ...existing, ...changes };
  const { errors, book } = validateBook(merged);
  if (errors.length > 0) return sendError(res, 400, errors.join('; '));

  if (await isDuplicate(book, id)) {
    return sendError(res, 409, 'a book with the same title and author already exists');
  }

  const updated = await store.replace(id, book);
  res.json(updated);
});

// ---------- books: delete ----------
app.delete('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, 'id must be a positive integer');

  const existing = await store.getById(id);
  if (!existing) return sendError(res, 404, `book ${id} not found`);

  await store.remove(id);
  res.status(204).end();
});

// ---------- statistics (computed on every request, never stored) ----------
app.get('/api/stats', async (req, res) => {
  const books = await store.getAll();
  const read = books.filter((b) => b.read).length;
  const rated = books.filter((b) => b.rating !== null);
  const averageRating =
    rated.length === 0
      ? null
      : Math.round((rated.reduce((sum, b) => sum + b.rating, 0) / rated.length) * 10) / 10;

  const byGenre = {};
  for (const b of books) byGenre[b.genre] = (byGenre[b.genre] ?? 0) + 1;

  res.json({ total: books.length, read, unread: books.length - read, averageRating, byGenre });
});

// ---------- demo route: proves that the error middleware catches async errors ----------
app.get('/api/crash', async () => {
  throw new Error('Deliberate crash to test the error handler');
});

// ---------- 404 fallback for unknown /api routes ----------
app.use('/api', (req, res) => {
  sendError(res, 404, 'Not found');
});

// ---------- error handler (four parameters, registered last) ----------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // malformed JSON in the request body (thrown by express.json())
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'request body is not valid JSON');
  }
  console.error(err);
  sendError(res, 500, 'Something went wrong');
});

app.listen(PORT, () => {
  console.log(`Reading List API running at http://localhost:${PORT}`);
  console.log(`Allowed client origin: ${CLIENT_ORIGIN}`);
});
