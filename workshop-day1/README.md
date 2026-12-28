# Workshop Day 1: Login and Product API

A small system with two Node.js services behind nginx. You log in, receive a
token in a cookie, and use it to read a product. The requirements are in [req.md](req.md).

```mermaid
flowchart LR
    UI[UI / curl] -->|:8080| N[nginx]
    subgraph frontend
        N --> A[authentication-service]
        N --> P[product-service]
    end
    subgraph backend [backend: internal network]
        R[(redis)]
        D[(postgres)]
    end
    A -->|save token| R
    A -->|read users| D
    P -->|check token| R
    P -->|read products| D
```

## Start

You need Docker with Docker Compose. Run everything from this folder.

1. Create your `.env` file (skip this if you already have one):

   ```bash
   cp .env.example .env
   ```

2. Replace every `change-me` value in `.env`.

3. Build and start:

   ```bash
   docker compose up -d --build --wait
   ```

## Try it

Log in and save the cookie to `jar.txt`:

```bash
source .env
curl -i -c jar.txt -H 'Content-Type: application/json' \
  -d "{\"username\":\"$DEMO_USERNAME\",\"password\":\"$DEMO_PASSWORD\"}" \
  http://localhost:8080/api/auth/login
```

Get a product with the cookie:

```bash
curl -b jar.txt http://localhost:8080/api/products/1
```

Without the cookie, the same request returns `401`:

```bash
curl -i http://localhost:8080/api/products/1
```

If you changed `HTTP_PORT` in `.env`, use that port instead of `8080`.

## API

### `POST /api/auth/login`

Body: `{"username": "...", "password": "..."}`

| Status | Meaning |
|---|---|
| 200 | Logged in. The token is in the `auth_token` cookie, not in the body |
| 400 | Username or password is missing or malformed |
| 401 | Wrong username or password |
| 429 | Too many attempts (1 per second, with a small burst) |

### `GET /api/products/:id`

Requires the `auth_token` cookie. The sample data has products 1 to 3.

| Status | Meaning |
|---|---|
| 200 | `id`, `name`, `description`, `price` and `stock` |
| 400 | The id is not a positive integer |
| 401 | The token is missing, invalid or expired |
| 404 | No such product |

Either endpoint returns `500` if Redis or PostgreSQL is unavailable.

## Security controls to look for

| Control | Where |
|---|---|
| Cookie with `HttpOnly`, `Secure` and `SameSite=Strict` | [authentication-service/src/app.js](authentication-service/src/app.js) |
| Same error for an unknown user and a wrong password | [authentication-service/src/app.js](authentication-service/src/app.js) |
| Redis stores a hash of the token, not the token | [authentication-service/src/app.js](authentication-service/src/app.js) |
| Parameterised SQL queries | `src/app.js` in both services |
| bcrypt password hashes, one read-only database account per service | [postgres/init/01-init.sql](postgres/init/01-init.sql) |
| Login rate limit, only two API routes exposed | [nginx/nginx.conf](nginx/nginx.conf) |
| Internal network, read-only containers, dropped capabilities | [docker-compose.yml](docker-compose.yml) |
| Secrets come from `.env`, which git ignores | [.env.example](.env.example) |

**Known limitation:** the site uses plain HTTP, so it listens on `127.0.0.1` only.
Browsers may refuse `Secure` cookies over HTTP. Add HTTPS before using any other hostname.

## Useful commands

```bash
docker compose ps                               # status and health
docker compose logs -f authentication-service   # follow logs
docker compose down                             # stop, keep the database
docker compose down -v                          # stop and DELETE the database
```

## Troubleshooting

- **Login returns 401 after you changed `DEMO_USERNAME` or `DEMO_PASSWORD`, or services
  are unhealthy after you changed a database password:** these values are only used when
  the database is first created. Run `docker compose down -v` (this deletes the
  database), then start again.
- **Port 8080 is already in use:** change `HTTP_PORT` in `.env`, then start again.
- **Product returns 401 right after login:** your client may not send `Secure` cookies
  over HTTP. Check that `jar.txt` contains `auth_token`, and use `localhost` in the URL.
