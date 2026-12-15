// seed.js - empties both collections and inserts the starting data.
// Run with: npm run seed   (MongoDB must be running: docker compose up -d)
import 'dotenv/config';
import { connectDB, disconnectDB } from './db.js';
import Author from './models/Author.js';
import Book from './models/Book.js';
import User from './models/User.js';

const authors = [
  { name: 'Frank Herbert', country: 'USA', born: 1920 },
  { name: 'J.R.R. Tolkien', country: 'UK', born: 1892 },
  { name: 'Stephen Hawking', country: 'UK', born: 1942 },
  { name: 'Yuval Noah Harari', country: 'Israel', born: 1976 },
  { name: 'Patrick Rothfuss', country: 'USA', born: 1973 },
  { name: 'Tara Westover', country: 'USA', born: 1986 },
  { name: 'Orhan Pamuk', country: 'Turkey', born: 1952 },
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
  await connectDB();
  // the seeded books belong to the admin account (run "npm run seed:admin" first)
  const admin = await User.findOne({ role: 'admin' });
  if (!admin) throw new Error('no admin account yet - run "npm run seed:admin" first');

  await Book.deleteMany({});
  await Author.deleteMany({});
  // create the unique indexes before inserting so the rules hold from the start
  await Author.syncIndexes();
  await Book.syncIndexes();

  const savedAuthors = await Author.insertMany(authors);
  const idByName = new Map(savedAuthors.map((a) => [a.name, a._id]));

  const savedBooks = await Book.insertMany(
    books.map((b) => ({ ...b, author: idByName.get(b.author), owner: admin._id })),
  );

  console.log(`Inserted ${savedAuthors.length} authors and ${savedBooks.length} books (owner: ${admin.email})`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
