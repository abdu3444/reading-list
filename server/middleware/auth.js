// middleware/auth.js - JWT helpers and the requireAuth / requireRole / validateId middleware
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { HttpError } from './errors.js';

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET is not set (see server/.env.example)');
  return s;
}

// the token carries only the user id (sub) and the role, never the password
export function signToken(user) {
  return jwt.sign({ sub: String(user._id ?? user.id), role: user.role }, secret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });
}

// requireAuth: "Authorization: Bearer <token>" -> req.user = { id, role }
export function requireAuth(req, res, next) {
  const header = req.get('Authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'authentication required'));
  }
  try {
    const payload = jwt.verify(token, secret(), { algorithms: ['HS256'] });
    req.user = { id: payload.sub, role: payload.role };
    return next();
  } catch (err) {
    return next(err); // TokenExpiredError / JsonWebTokenError -> 401 in errors.js
  }
}

// requireRole('admin') - must come after requireAuth
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(new HttpError(401, 'authentication required'));
  if (!roles.includes(req.user.role)) {
    return next(new HttpError(403, `this action needs the role: ${roles.join(' or ')}`));
  }
  return next();
};

// validateId - rejects a malformed :id before any database query
export function validateId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new HttpError(400, 'id must be a valid id'));
  }
  return next();
}

// owner or admin; the document must have an "owner" field
export function canChange(user, doc) {
  return user.role === 'admin' || String(doc.owner) === user.id;
}
