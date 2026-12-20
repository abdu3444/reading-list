// seed.js - empties the books, authors and users collections and inserts the starting data:
// two normal users, one administrator, 7 authors and 12 books spread over the two users.
// The users' password comes from SEED_PASSWORD (server/.env), never from this file.
// Run with: npm run seed   (MongoDB must be running: docker compose up -d)
// Safe to run again and again: it always starts from empty collections.
import { connectDB, disconnectDB } from './db.js';
import Author from './models/Author.js';
import Book from './models/Book.js';
import User from './models/User.js';
import { hashPassword, checkPassword } from './handlers/auth.js';

const USERS = [
  { email: 'ayse@example.com', role: 'user' },
  { email: 'mehmet@example.com', role: 'user' },
  { email: 'admin@example.com', role: 'admin' },
];

const authors = [
  { name: 'Frank Herbert', born: 1920 },
  { name: 'J.R.R. Tolkien', born: 1892 },
  { name: 'Stephen Hawking', born: 1942 },
  { name: 'Yuval Noah Harari', born: 1976 },
  { name: 'Patrick Rothfuss', born: 1973 },
  { name: 'Tara Westover', born: 1986 },
  { name: 'Orhan Pamuk', born: 1952 },
];

// author is written as a name here and replaced with the real _id below
const books = [
  { title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'space'] },
  { title: 'Dune Messiah', author: 'Frank Herbert', year: 1969, genre: 'fiction', read: false, rating: null, tags: ['space'] },
  { title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 4, tags: ['classic', 'adventure'] },
  { title: 'The Fellowship of the Ring', author: 'J.R.R. Tolkien', year: 1954, genre: 'fantasy', read: false, rating: null, tags: ['classic', 'adventure'] },
  { title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, genre: 'science', read: false, rating: null, tags: ['physics'] },
  { title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: true, rating: 4, tags: ['humanity'] },
  { title: 'Homo Deus', author: 'Yuval Noah Harari', year: 2015, genre: 'non-fiction', read: false, rating: null, tags: ['future', 'humanity'] },
  { title: 'The Name of the Wind', author: 'Patrick Rothfuss', year: 2007, genre: 'fantasy', read: false, rating: null, tags: ['magic'] },
  { title: 'Educated', author: 'Tara Westover', year: 2018, genre: 'non-fiction', read: true, rating: 5, tags: ['memoir'] },
  { title: 'My Name Is Red', author: 'Orhan Pamuk', year: 1998, genre: 'fiction', read: true, rating: 4, tags: ['istanbul', 'mystery'] },
  { title: 'Snow', author: 'Orhan Pamuk', year: 2002, genre: 'fiction', read: false, rating: null, tags: ['turkey'] },
  { title: 'The Museum of Innocence', author: 'Orhan Pamuk', year: 2008, genre: 'fiction', read: false, rating: null, tags: ['istanbul'] },
];

async function seed() {
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error('SEED_PASSWORD is not set (see server/.env.example)');
  const problem = checkPassword(password);
  if (problem) throw new Error(`SEED_PASSWORD: ${problem}`);

  await connectDB();
  await Book.deleteMany({});
  await Author.deleteMany({});
  await User.deleteMany({});
  // syncIndexes also drops the old A10 index (title + author without owner)
  await Promise.all([Author.syncIndexes(), Book.syncIndexes(), User.syncIndexes()]);

  const passwordHash = await hashPassword(password); // bcrypt, cost 12
  const users = await User.insertMany(USERS.map((u) => ({ ...u, passwordHash })));
  const [ayse, mehmet] = users;

  const savedAuthors = await Author.insertMany(authors);
  const idByName = new Map(savedAuthors.map((a) => [a.name, a._id]));

  const savedBooks = await Book.insertMany(
    // even positions belong to the first user, odd positions to the second
    books.map((b, i) => ({ ...b, author: idByName.get(b.author), owner: i % 2 === 0 ? ayse._id : mehmet._id })),
  );

  console.log(`Inserted ${users.length} users (${USERS.map((u) => u.email).join(', ')}),`);
  console.log(`${savedAuthors.length} authors and ${savedBooks.length} books`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
