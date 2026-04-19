# Tazaker API (MySQL)

Backend API connected to your MySQL dev database. The frontend uses this when `VITE_API_BASE_URL` is not set (defaults to `http://localhost:3001`).

## Setup

1. Install dependencies:
   ```bash
   cd server && npm install
   ```

2. Create table and seed data (uses DB user `tazaker_app` / password in `src/db.js`):
   ```bash
   npm run seed
   ```

3. Start the API:
   ```bash
   npm start
   ```
   For dev with auto-reload: `npm run dev`

4. Run the frontend (from project root):
   ```bash
   npm run dev
   ```
   The app will call `http://localhost:3001` for events data.

## Security (production)

- **CORS**: Origins in `CORS_ALLOWED_ORIGINS` (comma-separated) or `WEB_APP_ORIGIN` may call the API. Additionally, if the browser’s `Origin` host matches the request `Host` / `X-Forwarded-Host` (same deployment), the API allows it so production still works if env was not updated. Example explicit list: `CORS_ALLOWED_ORIGINS=https://stage007.tazaker.co,https://tazaker.co`
- **Helmet**: Security headers (including a CSP tuned for the Vite SPA) are enabled on all responses.
- **Rate limits** (per client IP; **not** applied to public `GET /events`, `/artists`, `/organizers`):
  - `POST /auth/login` and `POST /auth/signup`: failed attempts only (`skipSuccessfulRequests`), default 80 per 15 minutes — tune with `RL_AUTH_CREDENTIALS_MAX`.
  - OAuth routes (`/auth/google/*`, `/auth/apple/*`): default 800 requests per 15 minutes — tune with `RL_OAUTH_MAX`.
- **Reverse proxy**: Set `TRUST_PROXY=1` when the API sits behind nginx/ALB so rate limiting uses the real client IP.

If the SPA calls an API on another host, add that origin to `CORS_ALLOWED_ORIGINS` and set `CSP_CONNECT_SRC_EXTRA` to the same URL(s) for browser CSP `connect-src`.

## Endpoints

- `GET /organizers` – list all organizers
- `GET /artists` – list all artists
- `GET /events?category=...&city=...` – list events (filters optional). Category can be `concerts`, `festivals`, `artists`, `organizers`
- `GET /events/:id` – single event with ticket types

## Database tables

| Table        | Purpose |
|-------------|---------|
| **organizers** | Organizer entities (name, logo, bio). Seeded with LiveNation, TechEvents Inc, etc. |
| **artists**    | Artist / performer entities (name, image, bio). Seeded with Anyma, Peggy Gou, etc. |
| **events**     | All events. Use **category** to distinguish: `concerts`, `festivals`, `artists`, `organizers`. Concerts and festivals are not separate tables; they are rows in **events** with `category = 'concerts'` or `category = 'festivals'`. |

Run `npm run seed` to create and fill all three tables.

## Start on boot (no intervention)

On the server, the API is set to start automatically when the machine boots:

- **Nginx** and **MySQL** are enabled (system default).
- **Tazaker API** runs as a systemd service and is enabled:
  - Unit file: `server/tazaker-api.service`
  - Installed: `sudo cp server/tazaker-api.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable tazaker-api`
  - After reboot, the site and API come up without manual steps.

If you move the project, edit `WorkingDirectory` in the service file and run `sudo systemctl daemon-reload`.

## Database config

Connection is in `src/db.js`. It uses environment variables when set so the same code works in production:

- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` — if set, the API and seed use these; otherwise they fall back to the dev defaults in `db.js`.

## Making artist data reflect on your domain

The artist profile page uses data from the **database**: name, bio, image path (`image_url`), and Instagram (URL and handle). To get the latest artists, bios, and Instagram links on your live site:

1. Deploy the latest frontend and server code to the host that serves your domain.
2. On that server, run the seed so the **same database** the API uses gets updated:
   ```bash
   cd server
   # If your production DB uses different credentials, set env first:
   # export DB_HOST=... DB_USER=... DB_PASSWORD=... DB_NAME=...
   npm run seed
   ```
3. Restart the API if it’s running as a service (e.g. `sudo systemctl restart tazaker-api`).

After this, `GET /artists/:id` returns full artist info (including `imageUrl`, `bio`, `instagramUrl`, `instagramHandle`) and the profile page will show it.

## Media (images, etc.)

Media files live in the **frontend’s `public/` folder** (e.g. `public/media/images/events/`). The database stores **only the path** (e.g. `/media/images/events/my-event.jpg`), not the file itself. User data, logins, signups, and saved data live in the database; binary media does not.
