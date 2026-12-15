import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './db.js';
import booksRouter from './routes/books.js';
import authorsRouter from './routes/authors.js';
import statsRouter from './routes/stats.js';
import { errorHandler } from './middleware/errors.js';

const PORT = process.env.PORT || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

// exposedHeaders: without it the browser hides X-Total-Count from fetch()
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));
app.use(express.json());

app.use('/api/books', booksRouter);
app.use('/api/authors', authorsRouter);
app.use('/api/stats', statsRouter);

// demo route: proves that the error middleware catches async errors
app.get('/api/crash', async () => {
  throw new Error('Deliberate crash to test the error handler');
});

// 404 fallback for unknown /api routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// error translator, registered last (four parameters)
app.use(errorHandler);

// the server only starts listening after the database connection works
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Reading List API running at http://localhost:${PORT}`);
      console.log(`Allowed client origin: ${CLIENT_ORIGIN}`);
    });
  })
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    console.error('Is it running? Try: docker compose up -d');
    process.exit(1);
  });
