// handlers/books.js - the /api/books route handlers (registered in server.js)
import mongoose from 'mongoose';
import Book from '../models/Book.js';
import Author from '../models/Author.js';
import { HttpError } from '../middleware/errors.js';
import { parseListQuery } from '../listQuery.js';
import { checkBody, pick } from './common.js';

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

// every book query includes the owner: another user's book is a 404, exactly like
// a book that does not exist (the client cannot tell the two apart)
async function findOwnBook(req) {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id });
  if (!book) throw new HttpError(404, `book ${req.params.id} not found`);
  return book;
}

// GET /api/books - one page of books; the total goes into X-Total-Count
export async function listBooks(req, res) {
  const q = parseListQuery(req.query);
  if (q.error) throw new HttpError(400, q.error);
  q.filter.owner = req.user._id; // only the caller's books, in the page and in the count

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
  const book = await findOwnBook(req);
  await book.populate('author', AUTHOR_FIELDS);
  res.json(book);
}

// POST /api/books - 201 with the book and a Location header
export async function createBook(req, res) {
  checkBody(req.body);
  const data = pick(req.body, FIELDS);
  await checkAuthor(data.author);
  // the owner comes from the token; an "owner" in the body was already dropped by pick()
  const book = await Book.create({ ...data, owner: req.user._id }); // validation + unique index (409)
  await book.populate('author', AUTHOR_FIELDS);
  res.status(201).location(`/api/books/${book.id}`).json(book);
}

// PUT /api/books/:id - a complete body; optional fields that are missing get their defaults
export async function replaceBook(req, res) {
  checkBody(req.body);
  const book = await findOwnBook(req);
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
  const book = await findOwnBook(req);
  const data = pick(req.body, FIELDS);
  await checkAuthor(data.author);

  book.set(data);
  await book.save();
  await book.populate('author', AUTHOR_FIELDS);
  res.json(book);
}

// DELETE /api/books/:id - 204 with no body
export async function deleteBook(req, res) {
  const deleted = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!deleted) throw new HttpError(404, `book ${req.params.id} not found`);
  res.status(204).end();
}
