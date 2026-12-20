// middleware/validateId.js - used on every route with :id.
// A malformed id is a 400 here, before any database query; a well-formed id
// that matches nothing becomes a 404 in the handler.
import mongoose from 'mongoose';
import { HttpError } from './errors.js';

export function validateId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new HttpError(400, 'id is not a valid id'));
  }
  return next();
}
