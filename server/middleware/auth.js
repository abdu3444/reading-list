// middleware/auth.js - tokens, requireAuth and requireRole
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { HttpError } from './errors.js';

const ALGORITHM = 'HS256';

// checked once in server.js before listening
export function checkJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    return 'JWT_SECRET is missing or shorter than 32 characters (see server/.env.example)';
  }
  return null;
}

// the payload holds only the user id (sub) and the role - no email, no hash
export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });
}

// every 401 gets the same generic message and a WWW-Authenticate header (errors.js)
const unauthorized = () => new HttpError(401, 'Authentication required', undefined, { 'WWW-Authenticate': 'Bearer' });

// requireAuth: Authorization: Bearer <token> -> verify -> load the user -> req.user
export async function requireAuth(req, res, next) {
  const header = req.get('Authorization') ?? '';
  const [scheme, token, extra] = header.split(' ');
  if (scheme !== 'Bearer' || !token || extra !== undefined) return next(unauthorized());

  let payload;
  try {
    // the algorithm is pinned: a token signed any other way is refused
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: [ALGORITHM] });
  } catch {
    // TokenExpiredError, JsonWebTokenError (tampered, malformed), NotBeforeError
    return next(unauthorized());
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) return next(unauthorized()); // the account was deleted after the token was issued
    req.user = user;
    return next();
  } catch (err) {
    // a database problem is not the client's fault: 500 through the error handler
    return next(err);
  }
}

// requireRole('admin') returns a middleware; it must run after requireAuth
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, `Only ${roles.join(' or ')} accounts may do this`));
    }
    return next();
  };
}
