import express from 'express';
import cors from 'cors';
import * as store from './booksStore.js';
import { validateBook, parseId } from './validate.js';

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
app.get('/api/books', async (req, res) => {
  const books = await store.getAll();
  res.json(books);
});

app.get('/api/books/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return sendError(res, 400, 'id must be a positive integer');

  const book = await store.getById(id);
  if (!book) return sendError(res, 404, `book ${id} not found`);

  res.json(book);
});

app.listen(PORT, () => {
  console.log(`Reading List API running at http://localhost:${PORT}`);
  console.log(`Allowed client origin: ${CLIENT_ORIGIN}`);
});
