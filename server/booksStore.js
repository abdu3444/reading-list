// booksStore.js - in-memory data source. All functions are async and never
// modify the existing array or the existing book objects.

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const DELAY_MS = 30; // simulate a slow data source

let books = [
  { id: 1, title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: true, rating: 5 },
  { id: 2, title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 4 },
  { id: 3, title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, genre: 'science', read: false, rating: null },
  { id: 4, title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: true, rating: 4 },
  { id: 5, title: 'The Name of the Wind', author: 'Patrick Rothfuss', year: 2007, genre: 'fantasy', read: false, rating: null },
  { id: 6, title: 'Educated', author: 'Tara Westover', year: 2018, genre: 'non-fiction', read: true, rating: 5 },
];
let nextId = 7;

export async function getAll() {
  await wait(DELAY_MS);
  return books;
}

export async function getById(id) {
  await wait(DELAY_MS);
  return books.find((b) => b.id === id) ?? null;
}

export async function create(data) {
  await wait(DELAY_MS);
  const book = { ...data, id: nextId };
  nextId += 1;
  books = [...books, book];
  return book;
}

export async function replace(id, data) {
  await wait(DELAY_MS);
  const updated = { ...data, id };
  books = books.map((b) => (b.id === id ? updated : b));
  return updated;
}

export async function remove(id) {
  await wait(DELAY_MS);
  books = books.filter((b) => b.id !== id);
}
