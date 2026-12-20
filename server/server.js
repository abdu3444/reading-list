import express from 'express';
import cors from 'cors';
import { connectDB } from './db.js';
import Book from './models/Book.js';
import Author from './models/Author.js';
import { errorHandler } from './middleware/errors.js';
import * as books from './handlers/books.js';
import * as authors from './handlers/authors.js';
import { getStats } from './handlers/stats.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

// one allowed origin (never "*"); X-Total-Count must be exposed or fetch() cannot read it
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));
app.use(express.json()); // before the routes, so req.body is ready

app.get('/api/books', books.listBooks);
app.get('/api/books/:id', books.getBook);
app.post('/api/books', books.createBook);
app.put('/api/books/:id', books.replaceBook);
app.patch('/api/books/:id', books.updateBook);
app.delete('/api/books/:id', books.deleteBook);

app.get('/api/authors', authors.listAuthors);
app.get('/api/authors/:id', authors.getAuthor);
app.post('/api/authors', authors.createAuthor);
app.patch('/api/authors/:id', authors.updateAuthor);
app.delete('/api/authors/:id', authors.deleteAuthor);

app.get('/api/stats', getStats);

// any other /api request
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// last: malformed JSON, database errors and real server errors
app.use(errorHandler);

// connect first, build the indexes, and only then accept requests
async function start() {
  try {
    await connectDB();
    await Promise.all([Book.init(), Author.init()]); // unique indexes ready before the first insert
  } catch (err) {
    console.error(`Could not connect to MongoDB: ${err.message}`);
    console.error('Is the database running? Try: docker compose up -d');
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`Reading List API running at http://localhost:${PORT}`);
    console.log(`Allowed client origin: ${CLIENT_ORIGIN}`);
  });
}

start();
