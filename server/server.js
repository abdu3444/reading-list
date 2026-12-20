import { connectDB } from './db.js';
import Book from './models/Book.js';
import Author from './models/Author.js';
import User from './models/User.js';
import { checkJwtSecret } from './middleware/auth.js';
import app from './app.js';

const PORT = process.env.PORT || 3000;

// no secret, no server: checked before anything else
const secretProblem = checkJwtSecret();
if (secretProblem) {
  console.error(secretProblem);
  process.exit(1);
}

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
    console.log(`Allowed client origin: ${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}`);
  });
}

start();
