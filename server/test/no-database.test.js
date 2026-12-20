// test/no-database.test.js - checks the middleware order without a database.
// Run: npm test   (MongoDB is NOT needed; every database call fails on purpose)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
mongoose.set('bufferCommands', false); // no connection: queries fail at once

const { default: app } = await import('../app.js');
let server;
let base;

before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const token = (payload, opts = {}) =>
  jwt.sign(payload, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h', ...opts });

test('preflight for a request with Authorization needs no token', async () => {
  const res = await fetch(`${base}/api/books`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization',
    },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.match(res.headers.get('access-control-allow-headers'), /authorization/i);
});

for (const path of ['/api/books', '/api/books/abc', '/api/authors', '/api/stats', '/api/me', '/api/books/x/later-route']) {
  test(`GET ${path} without a token is 401 with WWW-Authenticate`, async () => {
    const res = await fetch(base + path);
    assert.equal(res.status, 401);
    assert.equal(res.headers.get('www-authenticate'), 'Bearer');
    assert.deepEqual(await res.json(), { error: 'Authentication required' });
  });
}

test('tampered, expired and wrongly signed tokens are 401', async () => {
  const good = token({ sub: '64b000000000000000000001', role: 'user' });
  const [h, p, s] = good.split('.');
  const payload = JSON.parse(Buffer.from(p, 'base64url'));
  const tampered = [h, Buffer.from(JSON.stringify({ ...payload, role: 'admin' })).toString('base64url'), s].join('.');
  const expired = token({ sub: '1', role: 'user' }, { expiresIn: -10 });
  const other = jwt.sign({ sub: '1', role: 'admin' }, 'another-secret-that-is-at-least-32-chars');
  for (const t of [tampered, expired, other, 'not.a.token']) {
    const res = await fetch(`${base}/api/books`, { headers: { Authorization: `Bearer ${t}` } });
    assert.equal(res.status, 401);
  }
});

test('a database error while loading the user is a 500, not a 401', async () => {
  const res = await fetch(`${base}/api/books`, {
    headers: { Authorization: `Bearer ${token({ sub: '64b000000000000000000001', role: 'user' })}` },
  });
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'Something went wrong' });
});

test('malformed JSON is a 400 JSON error', async () => {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"email": ',
  });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'request body is not valid JSON' });
});

test('login and register check their fields before touching the database', async () => {
  const post = (path, body) =>
    fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let res = await post('/api/auth/login', { email: 'a@b.co' });
  assert.equal(res.status, 400);
  res = await post('/api/auth/register', { email: 'a@b.co', password: 'short' });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'password must be at least 8 characters');
  res = await post('/api/auth/register', { email: 'a@b.co', password: 'é'.repeat(40) });
  assert.equal((await res.json()).error, 'password must be at most 72 bytes');
});

test('unknown /api routes are 404 JSON', async () => {
  const res = await fetch(`${base}/api/nothing-here`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Not found' });
});
