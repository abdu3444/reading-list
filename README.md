# Reading List – Assignment 11 (users, JWT, roles)

**Abdurrahman Gözen – 230408029**

The Reading List is now multi-user. Users register and log in; the API recognises them with
**JSON Web Tokens** (HS256), passwords are stored only as **bcrypt** hashes, every user works with
their own books, and changing or deleting authors is reserved for administrators.

- Previous version: tag `assignment10-final`. This version: tag `assignment11-final`.
- Libraries added: `bcrypt`, `jsonwebtoken` (server) and `react-router` (client). No dotenv, no
  `express.Router`, no Passport/sessions/cookies.

## Install and run

```bash
docker compose up -d                  # MongoDB 8 (unchanged compose.yaml)

cd server
cp .env.example .env                  # then set JWT_SECRET, ADMIN_*, SEED_PASSWORD
npm install
npm run seed                          # users ayse@ / mehmet@ / admin@example.com (password = SEED_PASSWORD),
                                      # 7 authors, 12 books split between ayse and mehmet
npm run seed-admin                    # creates or replaces the administrator from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                           # http://localhost:3000
npm test                              # middleware checks that need no database

cd ../client
cp .env.example .env                  # VITE_API_URL=http://localhost:3000/api
npm install
npm run dev                           # http://localhost:5173
```

| Variable (server/.env) | Meaning |
|---|---|
| `PORT`, `CLIENT_ORIGIN`, `MONGODB_URI` | as in Assignment 10 |
| `JWT_SECRET` | at least 32 characters, otherwise the server stops before listening. Generate one: `node -e "import('node:crypto').then((c) => console.log(c.randomBytes(48).toString('base64url')))"` |
| `JWT_EXPIRES_IN` | token lifetime, default `1h` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | used by `npm run seed-admin` |
| `SEED_PASSWORD` | password of the users created by `npm run seed` |

Every script loads the file with `node --env-file=.env`. `.env` is in `.gitignore`.

## File organization

```
server/
  server.js               checks JWT_SECRET, connects, Model.init(), listens
  app.js                  middleware order and every route (app.get / app.post ...)
  models/User.js          email (unique, lower case), passwordHash (select: false), role
  models/Book.js          + owner (required, immutable); unique index { owner, title, author }
  models/toJSON.js        shared transform: id, no _id, no __v, never passwordHash
  middleware/auth.js      signToken, requireAuth, requireRole, checkJwtSecret
  middleware/logger.js    request logger
  middleware/validateId.js
  middleware/errors.js    HttpError (status, details, headers), translateDbError, errorHandler
  handlers/auth.js        register, login, me (bcrypt cost 12, 72-byte limit, dummy hash)
  handlers/books.js       every query includes the owner
  handlers/authors.js, handlers/stats.js
  seed.js, seed-admin.js
  test/no-database.test.js
client/src/
  api/request.js          adds Authorization: Bearer, calls the unauthorized handler on a 401
  api/auth.js             register, login, getMe
  AuthContext.jsx         user, token, login, register, logout (+ useAuth)
  ProtectedRoute.jsx      redirect to /login and back
  pages/LoginPage.jsx     log in / register toggle
  pages/BooksPage.jsx     the books page (email, role, log out)
```

## Middleware order (app.js)

| # | Middleware | Why here |
|---|---|---|
| 1 | `requestLogger` | first, so every request is logged with its final status, also the refused ones |
| 2 | `cors({ origin: CLIENT_ORIGIN })` | before requireAuth: the browser's OPTIONS preflight carries no token and must still get the CORS headers |
| 3 | `express.json()` | before every route that reads `req.body` |
| 4 | `POST /api/auth/register`, `POST /api/auth/login` | public routes, registered before the protected prefixes |
| 5 | `app.use('/api/me' \| '/api/books' \| '/api/authors' \| '/api/stats', requireAuth)` | on path prefixes, so a route added later under them is protected automatically |
| 6 | `validateId` on every `:id` route | a malformed id is a 400 before any query |
| 7 | `requireRole('admin')` on PATCH/DELETE author | after requireAuth, because it reads `req.user.role` |
| 8 | `/api` 404 fallback | after all routes |
| 9 | `errorHandler` (four parameters) | last: malformed JSON, 400/401/403/404/409, and 500 without details |

## Rules implemented

- **Register** `{ email, password }` → 201 with the user (no hash, no token). Password: a string of at
  least 8 characters and at most **72 bytes** (`Buffer.byteLength`), because bcrypt only uses the first
  72 bytes — two passwords that differ only after byte 72 would have the same hash. Hashed with cost
  12. `role` and every other field in the body are ignored. A duplicate email is a 409 from the
  unique index (11000).
- **Login** → 200 `{ token, user }`. Unknown email and wrong password give the same
  `401 { "error": "Invalid email or password" }` with `WWW-Authenticate: Bearer`; for an unknown email
  the password is still compared against a dummy hash so both take about the same time. A missing or
  non-string field is a 400. The email is compared in lower case.
- **Token**: `{ sub: <user id>, role }`, HS256, expires after `JWT_EXPIRES_IN`; verified with
  `algorithms: ['HS256']`. `jwt.decode` is never used.
- **requireAuth**: any client problem (no header, wrong scheme, tampered, expired, user deleted) →
  generic `401 Authentication required` + `WWW-Authenticate: Bearer`. A database error while loading
  the user → `next(err)` → 500.
- **Books**: every query has `owner: req.user._id` (list, count, one, update, delete, stats). Another
  user's book is a 404, the same as a missing one. The owner comes from the token; an `owner` in the
  body is dropped and the field is `immutable`. Uniqueness is per owner.
- **Authors**: any logged-in user may list, read and add; PATCH and DELETE need `admin` (else 403).
  Deleting an author who still has books (of any user) is a 409.
- **Admins** only come from `npm run seed-admin`.

## Checked in this repository

`npm test` (Node's test runner, no database: every database call fails on purpose):

```
ok 1 - preflight for a request with Authorization needs no token
ok 2 - GET /api/books without a token is 401 with WWW-Authenticate
ok 3 - GET /api/books/abc without a token is 401 with WWW-Authenticate
ok 4 - GET /api/authors without a token is 401 with WWW-Authenticate
ok 5 - GET /api/stats without a token is 401 with WWW-Authenticate
ok 6 - GET /api/me without a token is 401 with WWW-Authenticate
ok 7 - GET /api/books/x/later-route without a token is 401 with WWW-Authenticate
ok 8 - tampered, expired and wrongly signed tokens are 401
ok 9 - a database error while loading the user is a 500, not a 401
ok 10 - malformed JSON is a 400 JSON error
ok 11 - login and register check their fields before touching the database
ok 12 - unknown /api routes are 404 JSON
# tests 12
# pass 12
# fail 0
```

Client, with a mocked API in Chromium (Playwright): a visitor opening `/?genre=fiction` is sent to
`/login`; a wrong password shows "Invalid email or password"; after logging in the page returns to
`/?genre=fiction` and shows "Signed in as ayse@example.com user"; a normal user sees no
rename/delete buttons for authors, the admin does; localStorage holds only `token` and `user`; after a
reload the first requests already carry `Authorization: Bearer`; when the API answers 401 the client
goes to `/login` with "Your session has expired. Please log in again."; Log out clears the session.

## Testing evidence (Section 7)

> **To be completed on my own computer** (Docker + the running server). Real output only.

```bash
# 1-2  201 register (no hash) / register with "role":"admin" -> still "user"
curl --include -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" -d '{"email":"zeynep@example.com","password":"long-enough-1"}'
curl --include -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" -d '{"email":"hacker@example.com","password":"long-enough-1","role":"admin"}'
# 3-4  409 duplicate email / 400 invalid email or short password
# 5-7  200 login / 401 wrong password / 401 unknown email (compare the two)
# 8-9  200 GET /api/me / 401 without a token
# 10-11 401 tampered token (role changed to admin in the payload) / 401 expired token (JWT_EXPIRES_IN=5s)
# 12   404 for mehmet's book with ayse's token
# 13   POST /api/books with "owner":"<mehmet id>" using ayse's token -> owner is ayse
# 14   403 DELETE /api/authors/<id> as a user, then 204 or 409 as the admin
# 15   GET /api/stats as ayse and as mehmet
```
```
TODO (my computer): paste the curl --include output
```

```
db.users.findOne()   TODO: output — email, passwordHash (bcrypt "$2b$12$..."), role; no password
db.books.findOne()   TODO: output — owner and author are ObjectIds
```

Preflight (browser Network tab): TODO — the `OPTIONS /api/books` request before a `GET` with
`Authorization`, answered `204` with `Access-Control-Allow-Origin: http://localhost:5173` and
`Access-Control-Allow-Headers: authorization`.

## Reasoning questions (Section 8)

> Experiments run on my computer; the **Observed** lines are filled in after running them.

**1. Order.** If `cors` were registered after `requireAuth`, the browser's OPTIONS preflight (which
never carries the Authorization header) would be answered 401 without CORS headers, so the browser
would block the real request before it is sent. **Observed:** TODO (console message, which request failed first)

**2. Hashing.** SHA-256 is designed to be fast, so an attacker can try billions of guesses per second;
bcrypt is slow on purpose, has a cost factor and a built-in salt. Every +1 in cost doubles the time.
**Observed:** cost 10 = TODO ms, cost 14 = TODO ms on my computer. The login route pays this once per
attempt; an attacker pays it for every guess.

**3. Tampering.** Changing the role in the payload without re-signing breaks the HMAC signature, so
`jwt.verify` throws `JsonWebTokenError: invalid signature` and the API answers 401 (checked in
`npm test`). `jwt.decode` would just return the payload with `role: "admin"` without checking the
signature, so it must never be used for decisions. **Observed with curl:** TODO

**4. Status codes.** 401: `GET /api/books` without a token — we do not know who is asking (403 would
mean we know and refuse; 404 would hide that a login is needed). 403: a user deleting an author — we
know who it is and the role is not enough (401 would ask for a login that would not help; 404 is wrong
because the author exists and everyone may read it). 404: ayse asking for mehmet's book — to her the
book does not exist (403 would tell her that the id is real).

**5. Login messages.** Same status, same body and same `WWW-Authenticate` header for both cases; the
dummy-hash comparison keeps the time close. **Observed:** TODO (times over several runs). What can
still leak: the register route (409 tells that an email exists) and small timing differences.

**6. Logout.** Logging out only deletes the token in the browser; the token itself stays valid until
it expires, because the server keeps no list of tokens. **Observed:** TODO (curl with the old token).
To invalidate it the server would need a deny-list (or a per-user token version) checked in
requireAuth, or short-lived tokens with refresh tokens.

**7. Token storage.** The client keeps `{ token, user }` in `localStorage`. Any script running on the
page (an XSS attack) could read it. In an `httpOnly` cookie, JavaScript cannot read the token, but the
browser sends the cookie automatically with every request, which brings CSRF (cross-site request
forgery) and needs SameSite settings or CSRF tokens, plus CORS with credentials.

## Self-study notes

- **72 bytes:** bcrypt's algorithm only takes the first 72 bytes of the key. I count bytes with
  `Buffer.byteLength(password, 'utf8')` (Turkish letters such as "ğ" are 2 bytes) and refuse longer
  passwords with a 400 instead of silently cutting them.
- **Timing:** for an unknown email the login compares the password with `DUMMY_HASH` (a cost-12 hash
  made at start-up), so both paths run one bcrypt comparison.
- **Random secret:** `crypto.randomBytes(48).toString('base64url')` gives 64 characters.
- **jwt.verify:** with `algorithms: ['HS256']` a token with `alg: none` or another algorithm is refused;
  the errors are `TokenExpiredError` (expired), `JsonWebTokenError` (bad signature, malformed) and
  `NotBeforeError`. All become the same 401.
- **WWW-Authenticate:** RFC 9110 says a 401 response must contain it; `Bearer` tells the client which
  scheme to use.
- **Expired token for tests:** `JWT_EXPIRES_IN=5s` in `.env`, log in, wait, call `/api/me`; in
  `npm test` a token signed with `expiresIn: -10`.
- **Refresh tokens (not implemented):** a short-lived access token (minutes) plus a long-lived refresh
  token stored safely; when the access token expires, the client asks for a new one with the refresh
  token, and the server can revoke refresh tokens.

## Challenges

- Making the token available before the first request after a reload: `AuthContext` reads
  localStorage when the module loads and passes the token to `request.js` at once.
- Telling a database error from a bad token in `requireAuth`: `jwt.verify` errors are 401, but an
  error from `User.findById` goes to `next(err)` and becomes a 500.
- Changing the unique index to include the owner: `npm run seed` calls `syncIndexes()` so the old
  Assignment 10 index is dropped.

---

# Reading List – Assignment 10 (MongoDB + Mongoose)

**Abdurrahman Gözen – 230408029**

The Assignment 9 Reading List now keeps its data in **MongoDB** (run locally with Docker Compose)
through **Mongoose**. Books reference a second collection, **authors**, and have embedded **tags**.
The API keeps the same style as before, plus authors, tags and paging.

- Previous version: tag `assignment9-final`. This version: tag `assignment10-final`.
- No authentication in this assignment.

## Install and run

Requirements: Node.js (LTS), Docker Desktop.

```bash
# 1. database (from the repository root)
docker compose up -d                 # MongoDB 8 on 127.0.0.1:27017, data in the volume "mongo-data"

# 2. server
cd server
cp .env.example .env                 # PORT, CLIENT_ORIGIN, MONGODB_URI
npm install
npm run seed                         # empties both collections, inserts 7 authors and 12 books
npm run dev                          # http://localhost:3000  (node --env-file=.env --watch)

# 3. client (second terminal)
cd client
cp .env.example .env                 # VITE_API_URL=http://localhost:3000/api
npm install
npm run dev                          # http://localhost:5173
```

| Variable | Where | Default |
|---|---|---|
| `PORT` | server | `3000` |
| `CLIENT_ORIGIN` | server | `http://localhost:5173` |
| `MONGODB_URI` | server | `mongodb://127.0.0.1:27017/readinglist` |
| `VITE_API_URL` | client | – (`http://localhost:3000/api`) |

`.env` files are in `.gitignore`; only the `.env.example` files are committed.

## File organization

```
compose.yaml              MongoDB 8, port 127.0.0.1:27017, named volume
server/
  server.js               middleware, route registration, connect -> Model.init() -> listen
  db.js                   connectDB / disconnectDB (serverSelectionTimeoutMS: 5000)
  seed.js                 npm run seed
  listQuery.js            checks the query string of GET /api/books -> filter, sort, skip, limit
  models/toJSON.js        the toJSON transform shared by both schemas (id, no _id, no __v)
  models/Author.js        name (unique), born
  models/Book.js          all book rules, the rating validator, the tags validator, the unique index
  handlers/books.js       /api/books handlers (find -> change -> save() for PUT and PATCH)
  handlers/authors.js     /api/authors handlers (409 for an author who still has books)
  handlers/stats.js       /api/stats with $group
  handlers/common.js      checkId, checkBody, pick
  middleware/errors.js    HttpError, translateDbError (the one helper), errorHandler
client/src/
  api/request.js          the shared fetch helper (error message + details)
  api/books.js, api/authors.js
  components/             BookForm, BookList, Filters, Pagination, StatsPanel, AuthorPanel, ErrorMessage
  App.jsx
```

`booksStore.js` and `validate.js` from Assignment 9 were deleted in their own commit.
Routes are registered directly on `app` (`app.get`, `app.post`, ...); the handler functions live in
plain modules and are imported with ES modules.

## API summary

| Route | Success | Errors |
|---|---|---|
| `GET /api/authors` (sorted by name) | 200 | – |
| `GET /api/authors/:id` | 200 | 400, 404 |
| `POST /api/authors` | 201 + `Location` | 400, 409 |
| `PATCH /api/authors/:id` | 200 | 400, 404, 409 |
| `DELETE /api/authors/:id` | 204 | 400, 404, 409 (still has books) |
| `GET /api/books` | 200 + `X-Total-Count` | 400 |
| `GET /api/books/:id` (author populated) | 200 | 400, 404 |
| `POST /api/books` | 201 + `Location` | 400, 409 |
| `PUT /api/books/:id` (complete body) | 200 | 400, 404, 409 |
| `PATCH /api/books/:id` | 200 | 400, 404, 409 |
| `DELETE /api/books/:id` | 204 | 400, 404 |
| `GET /api/stats` | 200 | – |

Query options for `GET /api/books`: `genre`, `read`, `author` (id), `tag`, `q` (title, escaped before it
becomes a regular expression), `sort` = `title` / `year` / `rating` / `createdAt` (default),
`order` = `asc` / `desc`, `limit` (1–50, default 10), `page` (default 1). An invalid or repeated
parameter is a 400. The page query and `countDocuments` run together with `Promise.all`; the
count (same filter, before paging) is sent in `X-Total-Count`, which `cors` exposes.

**Books without a rating when sorting by rating:** their rating is `null`, and MongoDB orders
`null` before every number. So with `order=asc` they come **first**, and with `order=desc` they
come **last**. I kept MongoDB's order instead of adding an extra field, and `_id` is the second sort
key so that books with the same rating keep a stable order between pages.

Errors: every error body is `{ "error": "..." }`; a validation failure adds `"details": [ ... ]`
(one message per field). `translateDbError()` in `middleware/errors.js` is the one helper:
`ValidationError` → 400 (+ details), `CastError` → 400, code `11000` → 409; anything else is a real
server error → logged, `500 { "error": "Something went wrong" }`. Malformed JSON → 400 JSON,
unknown `/api` route → `404 { "error": "Not found" }`.

## Testing evidence (Section 7)

> **To be completed on my own computer.** The commands below must be run against the real
> database (Docker) and their real output pasted here. Nothing in this section is invented.

```bash
curl --include "http://localhost:3000/api/books?genre=fiction&sort=year&limit=3"   # 200 + X-Total-Count
curl --include http://localhost:3000/api/books/<book id>                            # 200, populated author
curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" \
  -d '{"title":"Silent House","author":"<Orhan Pamuk id>","year":1983,"genre":"fiction"}'   # 201 + Location
curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" \
  -d '{"title":"","year":3000,"genre":"poetry"}'                                        # 400 + details
curl --include -X PATCH http://localhost:3000/api/books/<unread book id> -H "Content-Type: application/json" \
  -d '{"rating":5}'                                                                     # 400 rating rule
curl --include http://localhost:3000/api/books/abc                                     # 400 malformed id
curl --include http://localhost:3000/api/books/64b000000000000000000000                # 404
curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" \
  -d '{"title":"X","author":"64b000000000000000000000","year":2000}'                    # 400 author
curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" \
  -d '{"title":"dune","author":"<Frank Herbert id>","year":1965}'                       # 409 duplicate
curl --include -X DELETE http://localhost:3000/api/authors/<Frank Herbert id>          # 409
curl --include -X DELETE http://localhost:3000/api/books/<id>                          # 204
curl --include -X DELETE http://localhost:3000/api/books/<same id>                     # 404
curl --include http://localhost:3000/api/stats                                         # before / after
```

```
TODO (my computer): paste the full curl --include output here
```

mongosh (inside the container): `docker exec -it reading-list-mongo mongosh readinglist`

```
db.books.findOne()      TODO: output + how the author is stored (an ObjectId, not the name)
db.authors.findOne()    TODO: output
db.books.getIndexes()   TODO: output + find "unique_title_author"
```

## Reasoning questions (Section 8)

> The experiments must be run on my computer; the lines marked **Observed** are filled in
> after running them. The explanations below are written from what I learned.

**1. Persistence.** The data lives in MongoDB, not in the server process, so restarting the server
should keep it. `docker compose down` removes the container but not the named volume
`mongo-data` (the `volumes:` part of `compose.yaml`), so the data should come back after `up -d`;
`down -v` also deletes the volume, so the collections should be empty afterwards.
**Observed:** TODO

**2. unique.** A second identical book makes MongoDB refuse the insert with a duplicate key error
(`MongoServerError`, code **11000**). `unique` is not a validator: Mongoose only uses it to create
an index, and MongoDB itself enforces it when the document is written. `translateDbError()` turns
code 11000 into a 409. **Observed:** TODO (name and message of the error)

**3. Update validators.** `findByIdAndUpdate` sends an update straight to MongoDB; by default
Mongoose does not run the schema validators for it, and even with `runValidators: true` a
validator that uses `this` (our rating rule) does not see the whole document. `find → change →
save()` validates the complete book. **Observed:** TODO (year in the future with and without
`runValidators`)

**4. Not found vs invalid.** `"abc"` cannot be an ObjectId: Mongoose throws a `CastError`, and the
API answers 400 before querying (`checkId`). `64b000000000000000000000` is a valid ObjectId, the
query runs and returns `null`, so the API answers 404.

**5. Embedding vs referencing.** Tags are short strings that belong only to one book and are
always read with it, so they are embedded. An author is shared by many books and has its own
data, so it is stored once and referenced. If authors needed only a name and were never edited
or listed on their own, I could embed the name instead; if tags got their own data
(description, colour), I would reference them.

**6. Integrity and populate.** MongoDB does not check references, so without our check an author
with books can be deleted. **Observed:** TODO (the book after deleting its author: `author` becomes
`null` after populate). For a list of ten books populate sends **two** queries: one for the books
and one `authors.find({ _id: { $in: [...] } })` for all their authors (visible with
`mongoose.set('debug', true)`).

**7. Secrets and configuration.** The connection string is only in `server/.env` (not committed,
listed in `.gitignore`) and as a default in `db.js` (no password). `server/.env.example` shows the
variable with a placeholder. A classmate or a hosted database (Atlas) changes only `MONGODB_URI`
in their own `.env`; no code changes.

## Self-study notes

- **Case-insensitive unique title:** a unique compound index `{ title: 1, author: 1 }` with the
  collation `{ locale: 'en', strength: 2 }`; strength 2 compares letters without upper/lower case.
  Test: add "Dune" and then "dune" for the same author → the second gives 409.
- **Statistics with `$group`:** one aggregation (`$facet` with two `$group` stages) so MongoDB does
  the counting; the books are never all loaded into JavaScript. `$avg` ignores `null` ratings.
- **`isValidObjectId` vs `isObjectIdOrHexString`:** `isValidObjectId` returns true for anything
  Mongoose can cast to an ObjectId, which (tested with Mongoose 9) includes a 12-byte `Buffer` or
  `Uint8Array`; `isObjectIdOrHexString` only accepts an ObjectId or a 24-character hex string. Both
  return false for `"abc"`, `"aaaaaaaaaaaa"` and `123` in Mongoose 9. A route parameter is always a
  string, so both work there; I use `isValidObjectId` and keep Mongoose's `CastError` as a second
  line of defence.
- **Query log:** `mongoose.set('debug', true)` prints every query; it shows the extra `authors.find`
  that `populate` sends.
- **`lean()`:** returns plain objects instead of documents, so the `toJSON` transform does not run
  and `_id` / `__v` would leak to the client. That is why the routes do not use `lean()`.
- **MongoDB logs:** `docker compose logs mongo` (add `-f` to follow).

## Client

- `api/request.js` is the only place that calls `fetch`; errors carry `message`, `status` and
  `details`.
- Author select in the add/edit form, author name in the list, author filter, an Authors panel to
  add and delete authors (a 409 shows the server's message).
- Tags: comma-separated input, shown as clickable chips (click = filter by tag).
- Paging with Previous / Next and "Page x of y" from `X-Total-Count`; after deleting the last book
  of a page the client goes back one page.
- A 400 shows its `details` list. Submit buttons are disabled while a request is running, and the
  screen only changes after the server confirms.

Checked here with a mocked API in Chromium (Playwright): the form showed
`Validation failed / title is required / year must not be after 2026`, a new author appeared after
the 201, and deleting an author with books showed the 409 message.

## Challenges

- Keeping the rating rule working for PATCH: it needs the whole document, so updates use
  find → change → save() instead of `findByIdAndUpdate`.
- The browser could not read `X-Total-Count` until it was added to `exposedHeaders` in `cors`.
- Ids are now strings (ObjectIds), so every `id` comparison in the client had to use strings.

---

# Reading List – Assignment 9 (REST API + React client)

**Student:** Abdurrahman Gözen – 230408029
**Course:** CMP309 Web Programming

## How to install and run
Two terminals, one for each part.

**Server** (port 3000 by default)
```
cd server
npm install
npm start                 # or: npm run dev   (node --watch)
```
Environment variables (optional):
- `PORT` – default `3000`
- `CLIENT_ORIGIN` – the only origin allowed by CORS, default `http://localhost:5173`

**Client** (Vite, port 5173)
```
cd client
cp .env.example .env      # VITE_API_URL=http://localhost:3000/api
npm install
npm run dev
```
No Vite proxy is used: the server sends the CORS headers itself with the `cors` package.

## File organization
```
reading-list/
├─ server/
│  ├─ server.js       Express app: cors (one origin), express.json, routes, 404, error handler
│  ├─ booksStore.js   In-memory data with async functions; never changes arrays/objects in place
│  ├─ validate.js     Hand-written validation of a book and of ids
│  ├─ package.json    "type": "module", start/dev scripts
│  └─ package-lock.json
├─ client/
│  ├─ src/
│  │  ├─ api/books.js         The only place with fetch; shared request() helper
│  │  ├─ components/          BookList, BookForm, Filters, StatsPanel
│  │  ├─ App.jsx              State, effects with AbortController, actions
│  │  └─ main.jsx, index.css
│  ├─ .env.example
│  ├─ index.html
│  └─ package.json
├─ .gitignore                 node_modules/ and .env files
└─ README.md
```

## API summary
| Method and path | Success | Errors |
|---|---|---|
| GET `/api/books` (genre, read, q, sort, order, limit, page) | 200 | 400 |
| GET `/api/books/:id` | 200 | 400, 404 |
| POST `/api/books` | 201 + `Location` | 400, 409 |
| PUT `/api/books/:id` | 200 | 400, 404, 409 |
| PATCH `/api/books/:id` | 200 | 400, 404, 409 |
| DELETE `/api/books/:id` | 204 | 400, 404 |
| GET `/api/stats` | 200 | – |

Every error has the shape `{ "error": "message" }`. Unknown `/api` routes answer
404 `{ "error": "Not found" }`, malformed JSON answers 400, and any other error is logged on the
server and answered with 500 `{ "error": "Something went wrong" }` (no stack trace).
`GET /api/crash` is kept on purpose: it throws inside an async handler to show that the error
middleware catches it (Express 5 passes rejected promises to the error handler).
When sorting by `rating`, books without a rating are always last, in both directions.

## Testing evidence (`curl --include`)
```
$ curl --include 'http://localhost:3000/api/stats'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 127
ETag: W/"7f-sJn2/ye/bKoIpceJGFQ5ZL29FUM"
Date: Mon, 14 Dec 2026 18:04:59 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":6,"read":4,"unread":2,"averageRating":4.5,"byGenre":{"fiction":1,"fantasy":2,"science":1,"history":1,"non-fiction":1}}

$ curl --include 'http://localhost:3000/api/books?genre=fantasy&sort=year&order=desc'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 235
ETag: W/"eb-oP0NUR8YwkCoHhfF5Ox9vqbX9WU"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"id":5,"title":"The Name of the Wind","author":"Patrick Rothfuss","year":2007,"genre":"fantasy","read":false,"rating":null},{"id":2,"title":"The Hobbit","author":"J.R.R. Tolkien","year":1937,"genre":"fantasy","read":true,"rating":4}]

$ curl --include 'http://localhost:3000/api/books/2'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 108
ETag: W/"6c-Njgao7QYoRqPB4F+UzLFWSwohrQ"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":2,"title":"The Hobbit","author":"J.R.R. Tolkien","year":1937,"genre":"fantasy","read":true,"rating":4}

$ curl --include -X POST -H 'Content-Type: application/json' -d '{"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction"}' 'http://localhost:3000/api/books'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Location: /api/books/7
Content-Type: application/json; charset=utf-8
Content-Length: 113
ETag: W/"71-7NYDRfmyyrqiRz86WTia9h4fQUk"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction","read":false,"rating":null,"id":7}

$ curl --include -X POST -H 'Content-Type: application/json' -d '{"title":"","author":"X","year":3000,"genre":"poetry"}' 'http://localhost:3000/api/books'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 170
ETag: W/"aa-XYuh3l0TUfJr3qIhkxy2r+DoV0M"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"title must be 1 to 100 characters; year must be an integer between 1000 and 2026; genre must be one of: fiction, non-fiction, science, history, fantasy, other"}

$ curl --include 'http://localhost:3000/api/books?genre=fiction&genre=history'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 49
ETag: W/"31-L668DxdWg/AfQ4jce2EvGE6C+I8"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"query parameter \"genre\" is repeated"}

$ curl --include 'http://localhost:3000/api/books/999'
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 30
ETag: W/"1e-OKreYE7OgYHeC9OibqdQGruKjUw"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"book 999 not found"}

$ curl --include -X POST -H 'Content-Type: application/json' -d '{"title":"dune","author":"FRANK HERBERT","year":1965,"genre":"fiction"}' 'http://localhost:3000/api/books'
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 64
ETag: W/"40-Qpet0f2OiZLZ+EVJY6AqpxrpS7U"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"a book with the same title and author already exists"}

$ curl --include -X PUT -H 'Content-Type: application/json' -d '{"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction","read":true,"rating":5}' 'http://localhost:3000/api/books/7'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 109
ETag: W/"6d-xmxYQBtbbyEDKyjrI5n5amIxs4I"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction","read":true,"rating":5,"id":7}

$ curl --include -X PATCH -H 'Content-Type: application/json' -d '{"rating":4}' 'http://localhost:3000/api/books/7'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 109
ETag: W/"6d-1RHwxw5TqQC/klb6KIKWHKx1yHY"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction","read":true,"rating":4,"id":7}

$ curl --include -X PUT -H 'Content-Type: application/json' -d '{"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction"}' 'http://localhost:3000/api/books/7'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 113
ETag: W/"71-7NYDRfmyyrqiRz86WTia9h4fQUk"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Neuromancer","author":"William Gibson","year":1984,"genre":"fiction","read":false,"rating":null,"id":7}

$ curl --include -X DELETE 'http://localhost:3000/api/books/7'
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5



$ curl --include -X DELETE 'http://localhost:3000/api/books/7'
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 28
ETag: W/"1c-eVeBCqLvM0kE77yHCSaEWqurCPs"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"book 7 not found"}

$ curl --include 'http://localhost:3000/api/stats'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 127
ETag: W/"7f-sJn2/ye/bKoIpceJGFQ5ZL29FUM"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":6,"read":4,"unread":2,"averageRating":4.5,"byGenre":{"fiction":1,"fantasy":2,"science":1,"history":1,"non-fiction":1}}

$ curl --include -X POST -H 'Content-Type: application/json' -d '{bad json' 'http://localhost:3000/api/books'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 42
ETag: W/"2a-Qgsc3+CTk0FJJvpzoYU2rrEsF7o"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"request body is not valid JSON"}

$ curl --include 'http://localhost:3000/api/books/abc'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 41
ETag: W/"29-eiZTR092ClXGPeHi/BDwiytO0ew"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"id must be a positive integer"}

$ curl --include 'http://localhost:3000/api/nothing-here'
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-bm7tJgu8FHlq5QU+Y6gDxOGPfRc"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Not found"}

$ curl --include 'http://localhost:3000/api/crash'
HTTP/1.1 500 Internal Server Error
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 32
ETag: W/"20-cI8B1wZuBEyTE5ClDvphKZx7wd0"
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Something went wrong"}

$ curl --include -X OPTIONS -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: PATCH' -H 'Access-Control-Request-Headers: content-type' 'http://localhost:3000/api/books/1'
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: content-type
Content-Length: 0
Date: Mon, 14 Dec 2026 18:05:00 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```
The two PUT requests on book 7 show the difference between PUT and PATCH: the first PUT set
`read: true, rating: 5`, the PATCH changed only `rating` to 4, and the second PUT – without `read`
and `rating` – replaced the whole book, so both went back to their defaults (`false` / `null`).

### Preflight (browser Network tab)
When the client sends `PATCH /api/books/1` with a JSON body, the browser first sends:
```
OPTIONS http://localhost:3000/api/books/1
Origin: http://localhost:5173
Access-Control-Request-Method: PATCH
Access-Control-Request-Headers: content-type
```
and the server answers **204 No Content** with:
```
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: content-type
Vary: Origin, Access-Control-Request-Headers
```
Only after this answer does the browser send the real PATCH request.

## Reasoning questions

**Parameters.** The id identifies *which* resource the request is about, so it belongs in the path
(`/api/books/3` is "book 3"). `genre` and `sort` do not name a resource; they only change how the
same collection is shown, so they are optional query parameters. With `?id=3`, the URL would
point to the collection, and PUT/PATCH/DELETE on "the collection with a filter" would be unclear;
caching and 404 also make less sense.

**Body parsing.** I moved `express.json()` below the routes. `req.body` was `undefined` in the
route, so `POST /api/books` with a valid book answered **400** `{"error":"body must be a JSON
object"}`. The JSON parser runs only for requests that reach it, and the route answered before
that.

**One response.** I removed the `return` before `sendError(res, 404, ...)` in
`GET /api/books/:id` and requested `/api/books/999`. The client still got the 404, but the
handler continued to `res.json(book)` and the server printed
`Error [ERR_HTTP_HEADERS_SENT]: Cannot set headers after they are sent to the client`. Sending a
response does not stop the function; only `return` does.

**PUT and PATCH.** PATCH is better when the user toggles "read" or picks a rating in the list:
only one field changes, and sending the whole book could overwrite a change made elsewhere. PUT is
better in the Edit form, where the user sees and submits all fields: the book is replaced
completely, and fields that were left empty go back to their defaults.

**CORS.** I started the server with `CLIENT_ORIGIN=http://localhost:9999` and opened the client on
port 5173. The console showed: *"Access to fetch at 'http://localhost:3000/api/books?order=asc'
from origin 'http://localhost:5173' has been blocked by CORS policy: The
'Access-Control-Allow-Origin' header has a value 'http://localhost:9999' that is not equal to the
supplied origin"*, and the page showed "Failed to fetch". The server did receive and log the
requests (`GET /api/books?order=asc (Origin: http://localhost:5173)`) and answered them; it is the
**browser** that refuses to give the response to the page. curl is not a browser and does not
apply the same-origin policy, so curl still works.

**Validation.** The client form can be bypassed: anyone can send a request with curl, Postman or a
modified page. The server is the only place the data really passes through, so it must check every
request; client checks are only for a faster user experience.

**State.** After restarting the server, the book I had added (Neuromancer) was gone and the list
was back to the 6 seed books. The data lives only in the memory of the Node process
(`booksStore.js`), so it disappears when the process stops. To keep it, the data has to be stored
outside the process, for example in a database (next assignment) or a file.

## Self-study notes
- **URLSearchParams:** `getBooks()` builds the query with `params.set(key, value)` and leaves out
  empty values; `toString()` encodes special characters (spaces, `&`, Turkish letters) safely.
- **localeCompare:** title and author are sorted with
  `a.localeCompare(b, undefined, { sensitivity: 'base' })`, so upper/lower case does not change
  the order.
- **import.meta.env:** Vite only exposes variables that start with `VITE_` to the browser code, so
  secrets in `.env` without that prefix are not bundled. The client reads
  `import.meta.env.VITE_API_URL`.
- **204 in Express 5:** `res.status(204).end()` sends the status with no body; `request()` in the
  client returns `null` for 204 instead of calling `response.json()`.
- **AbortController:** every list request gets a signal; the effect's cleanup calls `abort()`, so a
  slower old request is cancelled and its `AbortError` is ignored.
- **Repeated query parameters:** Express's query parser turns `?genre=a&genre=b` into an array, so
  the server answers 400 when a value is an array.

## Challenges
- Getting PATCH right: the merged book has to pass the same validation as a full book, and unknown
  fields must be ignored.
- Making sure nothing changes the stored array in place (sorting a copy, `map`/`filter` for updates).
- Understanding that a CORS error is enforced by the browser, not by the server.
