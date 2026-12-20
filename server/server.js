import express from 'express';
import cors from 'cors';
import { connectDB } from './db.js';
import Book from './models/Book.js';
import Author from './models/Author.js';
import User from './models/User.js';
import { errorHandler } from './middleware/errors.js';
import { requestLogger } from './middleware/logger.js';
import { validateId } from './middleware/validateId.js';
import { requireAuth, requireRole, checkJwtSecret } from './middleware/auth.js';
import * as auth from './handlers/auth.js';
import * as books from './handlers/books.js';
import * as authors from './handlers/authors.js';
import { getStats } from './handlers/stats.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

// no secret, no server: checked before anything else
const secretProblem = checkJwtSecret();
if (secretProblem) {
  console.error(secretProblem);
  process.exit(1);
}

const app = express();

// 1. logger first, so every request is logged, even the ones that fail later
app.use(requestLogger);
// 2. cors before requireAuth: the browser's preflight (OPTIONS) never carries a token
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));
// 3. body parser before the routes that read req.body
app.use(express.json());

// 4. public routes, registered before the protected prefixes
app.post('/api/auth/register', auth.register);
app.post('/api/auth/login', auth.login);

// 5. everything under these prefixes needs a valid token, also routes added later
app.use('/api/me', requireAuth);
app.use('/api/books', requireAuth);
app.use('/api/authors', requireAuth);
app.use('/api/stats', requireAuth);

app.get('/api/me', auth.me);

// 6. validateId on every route with :id
app.get('/api/books', books.listBooks);
app.get('/api/books/:id', validateId, books.getBook);
app.post('/api/books', books.createBook);
app.put('/api/books/:id', validateId, books.replaceBook);
app.patch('/api/books/:id', validateId, books.updateBook);
app.delete('/api/books/:id', validateId, books.deleteBook);

app.get('/api/authors', authors.listAuthors);
app.get('/api/authors/:id', validateId, authors.getAuthor);
app.post('/api/authors', authors.createAuthor);
// 7. role check after requireAuth: only administrators change or delete authors
app.patch('/api/authors/:id', requireRole('admin'), validateId, authors.updateAuthor);
app.delete('/api/authors/:id', requireRole('admin'), validateId, authors.deleteAuthor);

app.get('/api/stats', getStats);

// 8. any other /api request
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// 9. last: malformed JSON, 400/401/403/404/409 and real server errors
app.use(errorHandler);

// connect first, build the indexes, and only then accept requests
async function start() {
  try {
    await connectDB();
    await Promise.all([Book.init(), Author.init(), User.init()]);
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
