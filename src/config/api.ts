// Points to API. Empty = same origin (site and API on one server). Else use VITE_API_BASE_URL or localhost in dev.
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL !== undefined
    ? import.meta.env.VITE_API_BASE_URL
    : import.meta.env.DEV
      ? 'http://localhost:3001'
      : '';
