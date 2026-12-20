// handlers/books.js - the /api/books route handlers (registered in server.js)
import mongoose from 'mongoose';
import Book from '../models/Book.js';
import Author from '../models/Author.js';
import { HttpError } from '../middleware/errors.js';
import { parseListQuery } from '../listQuery.js';
import { checkId, checkBody, pick } from './common.js';

const FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];
const AUTHOR_FIELDS = 'name'; // what populate() puts into book.author
const COLLATION = { locale: 'en', strength: 2 }; // title sort ignores upper/lower case

// the author must be the id of an existing author (MongoDB does not check this)
async function checkAuthor(author) {
  if (author === undefined) return;
  if (typeof author !== 'string' || !mongoose.isValidObjectId(author)) {
    throw new HttpError(400, 'author must be the id of an existing author');
  }
  if (!(await Author.exists({ _id: author }))) {
    throw new HttpError(400, `author ${author} does not exist`);
  }
}

async function findBook(id) {
  checkId(id);
  const book = await Book.findById(id);
  if (!book) throw new HttpError(404, `book ${id} not found`);
  return book;
}

// GET /api/books - one page of books; the total goes into X-Total-Count
export async function listBooks(req, res) {
  const q = parseListQuery(req.query);
  if (q.error) throw new HttpError(400, q.error);

  // the page and the count run at the same time
  const [books, total] = await Promise.all([
    Book.find(q.filter)
      .collation(COLLATION)
      .sort(q.sort)
      .skip(q.skip)
      .limit(q.limit)
      .populate('author', AUTHOR_FIELDS),
    Book.countDocuments(q.filter).collation(COLLATION),
  ]);

  res.set('X-Total-Count', String(total));
  res.json(books);
}

export async function getBook(req, res) {
  const book = await findBook(req.params.id);
  await book.populate('author', AUTHOR_FIELDS);
  res.json(book);
}

// POST /api/books - 201 with the book and a Location header
export async function createBook(req, res) {
  checkBody(req.body);
  const data = pick(req.body, FIELDS);
  await checkAuthor(data.author);
  const book = await Book.create(data); // schema validation + unique index (409)
  await book.populate('author', AUTHOR_FIELDS);
  res.status(201).location(`/api/books/${book.id}`).json(book);
}

// PUT /api/books/:id - a complete body; optional fields that are missing get their defaults
export async function replaceBook(req, res) {
  checkBody(req.body);
  const book = await findBook(req.params.id);
  const data = pick(req.body, FIELDS);
  await checkAuthor(data.author);

  // find -> change -> save(): the whole book is validated
  book.set({
    title: data.title,
    author: data.author,
    year: data.year,
    genre: data.genre ?? 'other',
    read: data.read ?? false,
    rating: data.rating ?? null,
    tags: data.tags ?? [],
  });
  await book.save();
  await book.populate('author', AUTHOR_FIELDS);
  res.json(book);
}

// PATCH /api/books/:id - only the fields sent change; save() checks the rating rule
export async function updateBook(req, res) {
  checkBody(req.body);
  const book = await findBook(req.params.id);
  const data = pick(req.body, FIELDS);
  await checkAuthor(data.author);

  book.set(data);
  await book.save();
  await book.populate('author', AUTHOR_FIELDS);
  res.json(book);
}

// DELETE /api/books/:id - 204 with no body
export async function deleteBook(req, res) {
  checkId(req.params.id);
  const deleted = await Book.findByIdAndDelete(req.params.id);
  if (!deleted) throw new HttpError(404, `book ${req.params.id} not found`);
  res.status(204).end();
}
