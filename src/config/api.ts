/**
 * - Production (.env.production): usually `/api` with nginx `location /api/` → Node (same host, no CORS pain).
 * - Dev: defaults to `http://localhost:3001`, or set `VITE_API_BASE_URL=/api` and use Vite `server.proxy` in vite.config.ts.
 * - Empty string: same-origin paths like `/events` (only if your reverse proxy forwards those to Node).
 */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL !== undefined
    ? import.meta.env.VITE_API_BASE_URL
    : import.meta.env.DEV
      ? "http://localhost:3001"
      : "";
