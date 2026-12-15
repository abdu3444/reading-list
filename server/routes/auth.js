// routes/auth.js - register, log in, and "who am I"
import { Router } from 'express';
import User, { checkPassword } from '../models/User.js';
import { HttpError } from '../middleware/errors.js';
import { signToken, requireAuth } from '../middleware/auth.js';

const router = Router();

function body(req) {
  if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
    throw new HttpError(400, 'body must be a JSON object');
  }
  return req.body;
}

// POST /api/auth/register { email, name, password } -> 201 { user, token }
// the role is never taken from the body: new accounts are always "user"
router.post('/register', async (req, res) => {
  const { email, name, password } = body(req);
  const problem = checkPassword(password);
  if (problem) throw new HttpError(400, problem);

  const user = await User.create({
    email,
    name,
    passwordHash: await User.hashPassword(password),
  });
  res.status(201).json({ user, token: signToken(user) });
});

// POST /api/auth/login { email, password } -> 200 { user, token }
// the same message for "no such email" and "wrong password"
router.post('/login', async (req, res) => {
  const { email, password } = body(req);
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new HttpError(400, 'email and password are required');
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (!user || !(await user.comparePassword(password))) {
    throw new HttpError(401, 'email or password is wrong');
  }
  res.json({ user, token: signToken(user) });
});

// GET /api/auth/me - the logged-in user, read again from the database
router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(401, 'account no longer exists');
  res.json(user);
});

export default router;
