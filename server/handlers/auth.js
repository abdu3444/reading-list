// handlers/auth.js - register, login and me
import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { HttpError } from '../middleware/errors.js';
import { signToken } from '../middleware/auth.js';
import { checkBody } from './common.js';

export const BCRYPT_COST = 12;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores everything after the first 72 bytes

// compared when the email is unknown, so both failures take about the same time
const DUMMY_HASH = await bcrypt.hash('not-a-real-password-just-for-timing', BCRYPT_COST);

export function checkPassword(password) {
  if (typeof password !== 'string') return 'password must be a string';
  if (password.length < 8) return 'password must be at least 8 characters';
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return `password must be at most ${MAX_PASSWORD_BYTES} bytes`;
  }
  return null;
}

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_COST);

// POST /api/auth/register { email, password } -> 201 with the user (no hash, no token).
// "role" and any other field in the body are ignored: the account is always a "user".
export async function register(req, res) {
  checkBody(req.body);
  const { email, password } = req.body;
  if (typeof email !== 'string') throw new HttpError(400, 'email must be a string');
  const problem = checkPassword(password);
  if (problem) throw new HttpError(400, problem);

  // a duplicate email is a 409 from the unique index (no search before the insert)
  const user = await User.create({ email, passwordHash: await hashPassword(password) });
  res.status(201).location('/api/me').json(user);
}

const wrongCredentials = () =>
  new HttpError(401, 'Invalid email or password', undefined, { 'WWW-Authenticate': 'Bearer' });

// POST /api/auth/login { email, password } -> 200 { token, user }
export async function login(req, res) {
  checkBody(req.body);
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new HttpError(400, 'email and password must be strings');
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  // always run one bcrypt comparison; an unknown email and a wrong password look the same
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) throw wrongCredentials();

  res.json({ token: signToken(user), user });
}

// GET /api/me - requireAuth already loaded the user
export function me(req, res) {
  res.json(req.user);
}
