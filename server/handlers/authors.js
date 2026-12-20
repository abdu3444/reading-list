// handlers/authors.js - the /api/authors route handlers (registered in server.js)
import Author from '../models/Author.js';
import Book from '../models/Book.js';
import { HttpError } from '../middleware/errors.js';
import { checkBody, pick } from './common.js';

const FIELDS = ['name', 'born'];

async function findAuthor(id) {
  const author = await Author.findById(id);
  if (!author) throw new HttpError(404, `author ${id} not found`);
  return author;
}

export async function listAuthors(req, res) {
  const authors = await Author.find().collation({ locale: 'en', strength: 2 }).sort({ name: 1 });
  res.json(authors);
}

export async function getAuthor(req, res) {
  res.json(await findAuthor(req.params.id));
}

export async function createAuthor(req, res) {
  checkBody(req.body);
  const author = await Author.create(pick(req.body, FIELDS)); // 409 comes from the unique index
  res.status(201).location(`/api/authors/${author.id}`).json(author);
}

export async function updateAuthor(req, res) {
  checkBody(req.body);
  const author = await findAuthor(req.params.id);
  author.set(pick(req.body, FIELDS));
  await author.save();
  res.json(author);
}

// MongoDB does not stop us from deleting a referenced author: our own check does.
// The count is over the books of every user, not only the admin's.
export async function deleteAuthor(req, res) {
  const author = await findAuthor(req.params.id);
  const count = await Book.countDocuments({ author: author._id });
  if (count > 0) {
    throw new HttpError(409, `${author.name} still has ${count} book(s); delete or move them first`);
  }
  await author.deleteOne();
  res.status(204).end();
}
