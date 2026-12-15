// routes/authors.js - /api/authors
import { Router } from 'express';
import mongoose from 'mongoose';
import Author from '../models/Author.js';
import Book from '../models/Book.js';
import { HttpError } from '../middleware/errors.js';

const router = Router();
const FIELDS = ['name', 'country', 'born'];

function checkId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'id must be a valid id');
}

function pick(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'body must be a JSON object');
  }
  const out = {};
  for (const f of FIELDS) if (Object.hasOwn(body, f)) out[f] = body[f];
  return out;
}

// GET /api/authors - sorted by name, each with the number of its books
router.get('/', async (req, res) => {
  const authors = await Author.aggregate([
    { $lookup: { from: 'books', localField: '_id', foreignField: 'author', as: 'books' } },
    { $addFields: { bookCount: { $size: '$books' }, nameLower: { $toLower: '$name' } } },
    { $sort: { nameLower: 1 } },
    { $project: { books: 0, nameLower: 0, __v: 0 } },
  ]);
  res.json(authors.map(({ _id, ...rest }) => ({ id: String(_id), ...rest })));
});

router.get('/:id', async (req, res) => {
  checkId(req.params.id);
  const author = await Author.findById(req.params.id);
  if (!author) throw new HttpError(404, `author ${req.params.id} not found`);
  const books = await Book.find({ author: author._id }).sort({ year: 1 }).select('title year genre read rating');
  res.json({ ...author.toJSON(), books });
});

router.post('/', async (req, res) => {
  const created = await Author.create(pick(req.body));
  res.status(201).location(`/api/authors/${created.id}`).json(created);
});

router.patch('/:id', async (req, res) => {
  checkId(req.params.id);
  const author = await Author.findById(req.params.id);
  if (!author) throw new HttpError(404, `author ${req.params.id} not found`);
  author.set(pick(req.body));
  await author.save();
  res.json(author);
});

// an author that still has books cannot be deleted (no dangling references)
router.delete('/:id', async (req, res) => {
  checkId(req.params.id);
  const count = await Book.countDocuments({ author: req.params.id });
  if (count > 0) throw new HttpError(409, `author still has ${count} book(s)`);
  const deleted = await Author.findByIdAndDelete(req.params.id);
  if (!deleted) throw new HttpError(404, `author ${req.params.id} not found`);
  res.status(204).end();
});

export default router;
