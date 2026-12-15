// routes/books.js - /api/books backed by MongoDB (Mongoose)
import { Router } from 'express';
import mongoose from 'mongoose';
import Book from '../models/Book.js';
import Author from '../models/Author.js';
import { HttpError } from '../middleware/errors.js';
import { requireAuth, validateId, canChange } from '../middleware/auth.js';
import { parseListQuery, buildPipeline, toApiBook } from '../listQuery.js';

const router = Router();
const FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];

function checkBody(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'body must be a JSON object');
  }
}

// only the known fields are copied; "id", "_id" and unknown fields are ignored
function pick(body) {
  const out = {};
  for (const f of FIELDS) if (Object.hasOwn(body, f)) out[f] = body[f];
  return out;
}

// the author must exist before a book can point to it
async function checkAuthor(authorId) {
  if (authorId === undefined) return;
  if (!mongoose.isValidObjectId(authorId)) throw new HttpError(400, 'author must be a valid author id');
  if (!(await Author.exists({ _id: authorId }))) throw new HttpError(400, `author ${authorId} does not exist`);
}

const findPopulated = (id) => Book.findById(id).populate('author', 'name');

// loads the book and checks that the logged-in user may change it
async function loadForChange(req) {
  const book = await Book.findById(req.params.id);
  if (!book) throw new HttpError(404, `book ${req.params.id} not found`);
  if (!canChange(req.user, book)) throw new HttpError(403, 'only the owner or an admin can change this book');
  return book;
}

// GET /api/books - filters, search, sort, pages; total count in X-Total-Count
router.get('/', async (req, res) => {
  const { error, options } = parseListQuery(req.query);
  if (error) throw new HttpError(400, error);

  const [result] = await Book.aggregate(buildPipeline(options));
  const total = result.total[0]?.count ?? 0;

  res.set('X-Total-Count', String(total));
  res.json(result.items.map(toApiBook));
});

router.get('/:id', validateId, async (req, res) => {
  const book = await findPopulated(req.params.id);
  if (!book) throw new HttpError(404, `book ${req.params.id} not found`);
  res.json(book);
});

// logged-in users only; the owner is always the user from the token
router.post('/', requireAuth, async (req, res) => {
  checkBody(req.body);
  const data = pick(req.body);
  await checkAuthor(data.author);
  const created = await Book.create({ ...data, owner: req.user.id }); // validation + unique index
  res.status(201).location(`/api/books/${created.id}`).json(await findPopulated(created.id));
});

// PUT replaces the whole book: fields that are not sent go back to defaults
router.put('/:id', requireAuth, validateId, async (req, res) => {
  checkBody(req.body);
  const book = await loadForChange(req);
  const data = pick(req.body);
  await checkAuthor(data.author);

  // every field is set; a missing required field becomes undefined -> 400
  book.set({
    title: data.title,
    author: data.author,
    year: data.year,
    genre: data.genre,
    read: data.read ?? false,
    rating: data.rating ?? null,
    tags: data.tags ?? [],
  });
  await book.save(); // save() runs every validator, including rating needs read
  res.json(await findPopulated(book.id));
});

// PATCH changes only the sent fields; the merged book is validated by save()
router.patch('/:id', requireAuth, validateId, async (req, res) => {
  checkBody(req.body);
  const book = await loadForChange(req);
  const data = pick(req.body);
  await checkAuthor(data.author);

  book.set(data);
  await book.save();
  res.json(await findPopulated(book.id));
});

router.delete('/:id', requireAuth, validateId, async (req, res) => {
  const book = await loadForChange(req);
  await book.deleteOne();
  res.status(204).end();
});

export default router;
