// validate.js - hand-written validation (no libraries)

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

function checkText(value, field, errors) {
  if (typeof value !== 'string') {
    errors.push(`${field} must be a string`);
    return;
  }
  const len = value.trim().length;
  if (len < 1 || len > 100) errors.push(`${field} must be 1 to 100 characters`);
}

// Validates a COMPLETE book (used by POST, PUT, and by PATCH after merging).
// Returns { errors, book } where book is the cleaned value.
export function validateBook(input) {
  const errors = [];
  const currentYear = new Date().getFullYear();

  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { errors: ['body must be a JSON object'], book: null };
  }

  checkText(input.title, 'title', errors);
  checkText(input.author, 'author', errors);

  if (!Number.isInteger(input.year) || input.year < 1000 || input.year > currentYear) {
    errors.push(`year must be an integer between 1000 and ${currentYear}`);
  }

  if (!GENRES.includes(input.genre)) {
    errors.push(`genre must be one of: ${GENRES.join(', ')}`);
  }

  const read = input.read === undefined ? false : input.read;
  if (typeof read !== 'boolean') errors.push('read must be true or false');

  const rating = input.rating === undefined ? null : input.rating;
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    errors.push('rating must be an integer from 1 to 5, or null');
  } else if (rating !== null && read !== true) {
    errors.push('rating is only allowed when read is true');
  }

  if (errors.length > 0) return { errors, book: null };

  return {
    errors,
    book: {
      title: input.title.trim(),
      author: input.author.trim(),
      year: input.year,
      genre: input.genre,
      read,
      rating,
    },
  };
}

// "12" -> 12, anything that is not a positive integer -> null
export function parseId(value) {
  if (!/^[1-9]\d*$/.test(value)) return null;
  return Number(value);
}
