# Reading List – Assignment 11 (Authentication and authorization)

**Abdurrahman Gözen – 230408029**

Assignment 11 adds accounts to the Assignment 10 API: passwords hashed with **bcrypt**,
**JWT** tokens, middleware for login and roles, and ownership rules for books.
Tags: `assignment10-final` (before), `assignment11-final` (this version).

## Setup additions

```bash
cd server
cp .env.example .env      # set JWT_SECRET, JWT_EXPIRES_IN, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up -d      # from the project folder, as in A10
npm run seed:admin        # creates (or resets) the admin account
npm run seed              # authors and books; the books belong to the admin
npm run dev
```

The server refuses to start without `JWT_SECRET`. `seed.js` stops with a message if
`seed:admin` has not been run.

## Rules

| Route | Guest | User | Admin |
|---|---|---|---|
| `GET /api/books`, `/api/books/:id`, `/api/authors`, `/api/stats` | ✓ | ✓ | ✓ |
| `POST /api/auth/register`, `POST /api/auth/login` | ✓ | ✓ | ✓ |
| `GET /api/auth/me` | 401 | ✓ | ✓ |
| `POST /api/books` (owner = the logged-in user) | 401 | ✓ | ✓ |
| `PUT / PATCH / DELETE /api/books/:id` | 401 | only own books, else 403 | ✓ |
| `POST / PATCH / DELETE /api/authors` | 401 | 403 | ✓ |

- `register` never reads a `role` from the body: every new account is `user`. Admins only come from `seed-admin.js`.
- `login` gives the same `401 email or password is wrong` for an unknown email and a wrong password.
- The password is checked (8–72 characters; bcrypt uses at most 72 bytes) and only the bcrypt hash (12 rounds) is saved. `passwordHash` has `select: false` and is removed in `toJSON`.
- The token holds only `sub` (user id) and `role`, signed with HS256, valid for `JWT_EXPIRES_IN`.
- A book's `owner` is set from the token, is `immutable` in the schema, and is never copied from the request body.

## Middleware (`server/middleware/auth.js`)

| Middleware | What it does | Error |
|---|---|---|
| `requireAuth` | reads `Authorization: Bearer <token>`, verifies it, sets `req.user = { id, role }` | 401 `authentication required` / `token is not valid` / `token has expired, please log in again` |
| `requireRole(...roles)` | after `requireAuth`; checks `req.user.role` | 403 `this action needs the role: admin` |
| `validateId` | rejects a malformed `:id` before any query | 400 `id must be a valid id` |
| `canChange(user, doc)` | helper: owner or admin | used for 403 in the book routes |

Checked in this repository without a database (`JWT_SECRET=test`):

```
[ 'next', { id: '64b000000000000000000001', role: 'user' } ]   valid token
[ 401, 'authentication required' ]                              no header
[ 401, 'token is not valid' ]                                   "Bearer abc"
[ 401, 'token has expired, please log in again' ]               expired token
[ 401, 'token is not valid' ]                                   signed with another secret
[ 403, 'this action needs the role: admin' ]                    user on an admin route
[ 400, 'id must be a valid id' ]                                validateId("xyz")
true false true                                                 canChange: owner / other user / admin
```

User model check: the email `" Ali@Example.COM "` is saved as `ali@example.com`, `toJSON()` has no
`passwordHash`, `comparePassword('secret123')` → `true`, `comparePassword('wrong')` → `false`.

## Client

- `auth/tokenStore.js` keeps the token in `localStorage` (inside `try/catch`).
- `api/books.js` sends `Authorization: Bearer <token>` on every request; a `401` while logged in fires `auth:unauthorized`, and `AuthContext` logs out.
- `auth/AuthContext.jsx`: `user`, `status` (`checking` / `guest` / `user`), `login`, `register`, `logout`, `canChange(book)`. A saved token is checked with `GET /api/auth/me` when the app starts.
- `auth/ProtectedRoute.jsx`: waits while the token is checked, sends guests to `/login` and brings them back to the page they wanted.
- Routes: `/` (books), `/login`, `/register`, `/books/new` (protected). Edit/rate/delete controls are shown only for the user's own books (or to an admin); the server still enforces the same rule.

Browser test of the client with a mocked API (Playwright, Chromium):

```
guest nav: Reading List | Books | Log in | Register | action blocks: 0
protected -> /login
wrong pw: email or password is wrong
after login -> /books/new | nav: Reading List | Books | Add a book | Ali | Log out
list: ['Mine', 'Admins', 'New One'] | actions on: [1, 0, 1]
after reload nav: Reading List | Books | Add a book | Ali | Log out
after logout nav: Reading List | Books | Log in | Register | token: None
errors: []
```

## Evidence to add from my own computer

> **Note:** These need MongoDB and the running server on my own computer. They are
> marked placeholders on purpose; no output here is made up.

```bash
npm run seed:admin
curl -i -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Ali","email":"ali@example.com","password":"secret123"}'          # 201 + token
curl -i -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"ali@example.com","password":"wrong-password"}'                 # 401
curl -i -X POST http://localhost:3000/api/books -H "Content-Type: application/json" \
  -d '{"title":"X","author":"<id>","year":2020,"genre":"fiction"}'              # 401 (no token)
curl -i -X DELETE http://localhost:3000/api/books/<admin's book id> -H "Authorization: Bearer <Ali's token>"  # 403
curl -i -X POST http://localhost:3000/api/authors -H "Authorization: Bearer <Ali's token>" \
  -H "Content-Type: application/json" -d '{"name":"Someone"}'                  # 403
curl -i http://localhost:3000/api/auth/me -H "Authorization: Bearer <admin token>"   # 200, no passwordHash
docker exec -it reading-list-mongo mongosh reading-list --eval 'db.users.find({}, {email:1, role:1, passwordHash:1})'
```
```
TODO (my computer): paste the output of each command above
```

## Reasoning (Assignment 11)

- **Why bcrypt and not SHA-256?** bcrypt is slow on purpose and salts every hash, so the same
  password gives different hashes and guessing is expensive.
- **Why put the role in the token?** `requireRole` needs no database query. The cost: a role
  change only takes effect when the user gets a new token (at most `JWT_EXPIRES_IN`).
- **Why check ownership on the server when the client hides the buttons?** Anyone can send a
  request with curl; hidden buttons are only for convenience.
- **Why 401 vs 403?** 401 = we do not know who you are (no/invalid token); 403 = we know, but
  you may not do this.
- **Why `localStorage` for the token?** Simple and survives a reload; the risk is that any
  script injected into the page (XSS) could read it. An `httpOnly` cookie would avoid that,
  but needs CSRF protection.

---

# Reading List – Assignment 10 (MongoDB + Mongoose)

**Abdurrahman Gözen – 230408029**

Assignment 10 moves the Assignment 9 API from an in-memory array to MongoDB.
The Assignment 9 version is kept in the tag `assignment9-final`; this version is
tagged `assignment10-final`.

## What changed in Assignment 10

| Before (A9) | Now (A10) |
|---|---|
| `booksStore.js` array, data lost on restart | MongoDB in Docker (`compose.yaml`, `mongo:8`, named volume `mongo-data`) |
| hand-written `validate.js` | Mongoose schemas in `server/models/` (`Book`, `Author`) |
| author stored as a text field | `Author` collection; a book stores the author's `ObjectId` and the API returns `author: { id, name }` |
| numeric ids | MongoDB ObjectIds (an invalid id → `400`) |
| duplicate check by looping over the array | unique compound index `{ title, author }` with a case-insensitive collation → error `11000` → `409` |
| whole list in one response | pages: `limit` (1–50, default 10) and `page`; the total is sent in the `X-Total-Count` header |
| — | `tags` on books, `?tag=` filter, `?author=<id>` filter, top tags in `/api/stats` |
| one big `server.js` | `routes/books.js`, `routes/authors.js`, `routes/stats.js`, `middleware/errors.js`, `listQuery.js` |

## Install and run (Assignment 10)

```bash
docker compose up -d                 # starts MongoDB 8 on localhost:27017
cd server
cp .env.example .env                 # PORT, CLIENT_ORIGIN, MONGODB_URI
npm install
npm run seed                         # 7 authors, 12 books
npm run dev                          # http://localhost:3000

cd ../client
cp .env.example .env                 # VITE_API_URL=http://localhost:3000/api
npm install
npm run dev                          # http://localhost:5173
```

If MongoDB is not running the server stops at start-up with
`Could not connect to MongoDB: connect ECONNREFUSED 127.0.0.1:27017` and a hint to run
`docker compose up -d` (it does not listen and then fail on every request).

## New and changed endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/api/books` | `genre`, `read`, `q` (title or author name), `tag`, `author` (author id), `sort` = `title`/`author`/`year`/`rating`/`created`, `order`, `limit`, `page`; header `X-Total-Count` |
| GET | `/api/books/:id` | author populated |
| POST / PUT / PATCH / DELETE | `/api/books/:id` | same status codes as A9; `author` must be an existing author id |
| GET | `/api/authors` | sorted by name, with `bookCount` |
| GET | `/api/authors/:id` | the author and their books |
| POST / PATCH | `/api/authors` | unique name (case-insensitive) → `409` |
| DELETE | `/api/authors/:id` | `409` while the author still has books |
| GET | `/api/stats` | computed with one `$facet` aggregation; adds `topTags` |

`cors()` is configured with `exposedHeaders: ['X-Total-Count', 'Location']`; without it the
browser hides `X-Total-Count` from `fetch()` even though the response contains it.

## Error translator (`server/middleware/errors.js`)

| Error | Response |
|---|---|
| `HttpError` thrown in a route | its own status and message |
| malformed JSON body | `400 request body is not valid JSON` |
| `mongoose.Error.ValidationError` | `400`, all messages joined with `; ` |
| `mongoose.Error.CastError` (e.g. bad ObjectId) | `400 id is not valid` |
| MongoDB error code `11000` | `409` (book or author duplicate) |
| server selection / network error | `503 database is not available` |
| anything else | `500 Something went wrong` (logged) |

Output of `translateError()` checked without a database (Node, this repository):

```
[ 400, 'genre is required; year is required; author is required; title is required' ]
[ 400, 'id is not valid' ]
[ 409, 'a book with the same title and author already exists' ]
[ 409, 'an author with the same name already exists' ]
[ 404, 'book not found' ]
[ 400, 'request body is not valid JSON' ]
```

## Evidence to add from my own computer

> **Note:** The sections below need Docker and MongoDB running on my own computer.
> They are left as marked placeholders on purpose; real output will be pasted here
> after running the commands. No output in this section has been made up.

### 1. `docker compose ps`
```
TODO (my computer): paste the output of `docker compose ps`
```

### 2. `npm run seed`
```
TODO (my computer): paste the output (expected line: "Inserted 7 authors and 12 books")
```

### 3. mongosh
```bash
docker exec -it reading-list-mongo mongosh reading-list
db.books.countDocuments()
db.books.getIndexes()
db.books.find({ tags: "istanbul" }, { title: 1, _id: 0 })
db.authors.find({}, { name: 1, _id: 0 }).sort({ name: 1 })
```
```
TODO (my computer): paste the mongosh output
```

### 4. curl with the database
```bash
curl -i "http://localhost:3000/api/books?limit=5&page=2"      # X-Total-Count: 12
curl -i "http://localhost:3000/api/books?tag=istanbul"
curl -i "http://localhost:3000/api/books/abc"                 # 400 id is not valid
curl -i -X POST http://localhost:3000/api/books -H "Content-Type: application/json" \
  -d '{"title":"dune","author":"<Frank Herbert id>","year":1965,"genre":"fiction"}'   # 409
curl -i -X DELETE http://localhost:3000/api/authors/<Orhan Pamuk id>                 # 409
curl -i http://localhost:3000/api/stats
```
```
TODO (my computer): paste the curl output
```

### 5. Data survives a restart
```bash
docker compose down && docker compose up -d     # the named volume keeps the data
curl http://localhost:3000/api/stats            # same totals as before
```
```
TODO (my computer): paste the output (in Assignment 9 a restart reset the data)
```

## Reasoning (Assignment 10)

- **Why a reference for the author?** The name is stored once. Renaming an author changes
  every book at once, and `/api/authors` can count books with one `$lookup`.
  The cost is a join (`populate` or `$lookup`) on every read.
- **Why an aggregation for the list?** Searching by author *name* and sorting by author
  name need the author document, which only exists after `$lookup`. `$facet` returns one
  page and the total count in a single query.
- **Why do unrated books still go last?** MongoDB sorts `null` before numbers in ascending
  order. The pipeline adds `noRating` (0/1) and sorts by it first, keeping the A9 rule.
- **Why `save()` instead of `findByIdAndUpdate()` for PUT/PATCH?** The rule "rating only when
  read is true" compares two fields. `save()` runs the validators with the whole document,
  so the merged book is checked exactly like in A9.
- **Why does the server only listen after `connectDB()`?** With `bufferCommands` off, a
  request without a database would fail anyway; stopping at start-up gives a clear message.
- **Why must the client read `X-Total-Count`?** The body is only one page, so the number
  of pages cannot be computed from it.

## Checked in this repository (without MongoDB)

- Mongoose `validateSync()` on the `Book` schema: trimming, lower-case tags, and the four
  messages for an empty title, year 3000, genre "poetry" and a rating on an unread book.
- `parseListQuery()`: unknown genre, repeated `page`, invalid author id, `limit=51` → errors.
- The client with a mocked API in Chromium (Playwright): page 1 shows books 1–5 of 7,
  "Next" loads page 2 (`page=2&limit=5`), clicking `#istanbul` requests `tag=istanbul` and
  goes back to page 1, the author list fills the form select, `topTags` appear in the stats.
- Starting the server without MongoDB prints the connection error and exits with code 1.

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
