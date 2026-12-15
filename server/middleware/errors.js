// middleware/errors.js - turns database and parsing errors into the API's
// usual { error } responses. Registered last in server.js (four parameters).
import mongoose from 'mongoose';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// translate one error into [status, message]; exported so it can be tested
export function translateError(err) {
  // our own errors thrown in the routes
  if (err instanceof HttpError) return [err.status, err.message];

  // token problems from jsonwebtoken (requireAuth)
  if (err.name === 'TokenExpiredError') return [401, 'token has expired, please log in again'];
  if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') return [401, 'token is not valid'];

  // malformed JSON body (thrown by express.json())
  if (err.type === 'entity.parse.failed') return [400, 'request body is not valid JSON'];

  // schema rules failed: list every message, like validate.js did
  if (err instanceof mongoose.Error.ValidationError) {
    const messages = Object.values(err.errors).map((e) =>
      e instanceof mongoose.Error.CastError ? `${e.path} has the wrong type` : e.message,
    );
    return [400, messages.join('; ')];
  }

  // a value that cannot be converted, e.g. "abc" used as an ObjectId
  if (err instanceof mongoose.Error.CastError) {
    return [400, `${err.path === '_id' ? 'id' : err.path} is not valid`];
  }

  // unique index broken (title + author, or author name)
  if (err.code === 11000) {
    if (err.keyPattern?.name) return [409, 'an author with the same name already exists'];
    if (err.keyPattern?.email) return [409, 'an account with this email already exists'];
    return [409, 'a book with the same title and author already exists'];
  }

  // MongoDB is not reachable
  if (err.name === 'MongooseServerSelectionError' || err.name === 'MongoNetworkError') {
    return [503, 'database is not available'];
  }

  return [500, 'Something went wrong'];
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const [status, message] = translateError(err);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: message });
}
