// middleware/errors.js - turning errors into { error, details? } responses
import mongoose from 'mongoose';

// an error with an HTTP status, thrown by our own checks in the routes
export class HttpError extends Error {
  constructor(status, message, details, headers) {
    super(message);
    this.status = status;
    this.details = details;
    this.headers = headers; // e.g. WWW-Authenticate for a 401
  }
}

// The one helper that translates database errors. Returns
// { status, body } for errors the client caused, or null for real server errors.
export function translateDbError(err) {
  if (err instanceof mongoose.Error.ValidationError) {
    // one message per failing field
    const details = Object.values(err.errors).map((e) =>
      e instanceof mongoose.Error.CastError ? `${e.path} has the wrong type` : e.message,
    );
    return { status: 400, body: { error: 'Validation failed', details } };
  }
  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, body: { error: `${err.path === '_id' ? 'id' : err.path} is not valid` } };
  }
  if (err?.code === 11000) {
    // comes from the unique index, never from a search before the insert
    let message = 'you already have a book with this title by this author';
    if (err.keyPattern?.name) message = 'an author with this name already exists';
    if (err.keyPattern?.email) message = 'an account with this email already exists';
    return { status: 409, body: { error: message } };
  }
  return null;
}

// four parameters: Express recognises this as the error-handling middleware
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    if (err.headers) res.set(err.headers);
    const body = { error: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json(body);
  }
  // malformed JSON body (from express.json())
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'request body is not valid JSON' });
  }
  const translated = translateDbError(err);
  if (translated) return res.status(translated.status).json(translated.body);

  // a real server error: log it here, never send the details
  console.error(err);
  return res.status(500).json({ error: 'Something went wrong' });
}
