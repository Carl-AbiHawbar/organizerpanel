# Portraits: Mayyas, Nemr, John Achkar

Files live in **`public/media/artists/list/`** (URL prefix `/media/artists/list/`).

**Use these web-safe files** (lowercase, no spaces — works on Linux/nginx):

| Artist       | File in repo        | Source (your originals)   |
|-------------|---------------------|---------------------------|
| Mayyas      | `mayyas-profile.jpeg` | copy of `MayyasP (1-1).jpeg` |
| John Achkar | `john-achkar.png`   | copy of `John-Achkar.png` |
| Nemr        | `nemr.png`          | copy of `Nemr.png`        |

`server/src/seed.js` points `image_url` at the **web-safe** names, with `?v=…` on Mayyas / John Achkar / Nemr so browsers skip stale cached images after deploy.

1. Overwrite `mayyas-profile.jpeg`, `john-achkar.png`, `nemr.png` (copy from your finals if you use `John-Achkar.png` / `Nemr.png`).
2. Bump `?v=` in `seed.js` for those three lines if needed.
3. `cd server && node src/seed.js` and `npm run build` on the server, then deploy `dist/` + `public/`.
