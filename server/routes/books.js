// routes/books.js - /api/books backed by MongoDB (Mongoose)
import { Router } from 'express';
import mongoose from 'mongoose';
import Book from '../models/Book.js';
import Author from '../models/Author.js';
import { HttpError } from '../middleware/errors.js';
import { parseListQuery, buildPipeline, toApiBook } from '../listQuery.js';

const router = Router();
const FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];

function checkId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'id must be a valid id');
}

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

// GET /api/books - filters, search, sort, pages; total count in X-Total-Count
router.get('/', async (req, res) => {
  const { error, options } = parseListQuery(req.query);
  if (error) throw new HttpError(400, error);

  const [result] = await Book.aggregate(buildPipeline(options));
  const total = result.total[0]?.count ?? 0;

  res.set('X-Total-Count', String(total));
  res.json(result.items.map(toApiBook));
});

router.get('/:id', async (req, res) => {
  checkId(req.params.id);
  const book = await findPopulated(req.params.id);
  if (!book) throw new HttpError(404, `book ${req.params.id} not found`);
  res.json(book);
});

router.post('/', async (req, res) => {
  checkBody(req.body);
  const data = pick(req.body);
  await checkAuthor(data.author);
  const created = await Book.create(data); // schema validation + unique index
  res.status(201).location(`/api/books/${created.id}`).json(await findPopulated(created.id));
});

// PUT replaces the whole book: fields that are not sent go back to defaults
router.put('/:id', async (req, res) => {
  checkId(req.params.id);
  checkBody(req.body);
  const data = pick(req.body);
  await checkAuthor(data.author);

  const book = await Book.findById(req.params.id);
  if (!book) throw new HttpError(404, `book ${req.params.id} not found`);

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
router.patch('/:id', async (req, res) => {
  checkId(req.params.id);
  checkBody(req.body);
  const data = pick(req.body);
  await checkAuthor(data.author);

  const book = await Book.findById(req.params.id);
  if (!book) throw new HttpError(404, `book ${req.params.id} not found`);

  book.set(data);
  await book.save();
  res.json(await findPopulated(book.id));
});

router.delete('/:id', async (req, res) => {
  checkId(req.params.id);
  const deleted = await Book.findByIdAndDelete(req.params.id);
  if (!deleted) throw new HttpError(404, `book ${req.params.id} not found`);
  res.status(204).end();
});

export default router;
