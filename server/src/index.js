import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// If a browser hits an API path directly (Accept: text/html), redirect to the SPA so they see the app, not raw JSON
const apiPathsToSpa = { '/artists': '/artists', '/events': '/events', '/organizers': '/organizers' };
app.get(['/artists', '/events', '/organizers'], (req, res, next) => {
  const accept = req.get('Accept') || '';
  if (accept.includes('text/html')) {
    const path = apiPathsToSpa[req.path] || '/';
    return res.redirect(302, path);
  }
  next();
});

const SESSION_MINUTES = 6;

function createSession(userId) {
  const token = `org_${crypto.randomBytes(24).toString('hex')}`;
  const expiresAt = new Date(Date.now() + SESSION_MINUTES * 60 * 1000);
  return { token, expiresAt };
}

// POST /auth/signup — create organizer account in DB and start a 6‑minute session
app.post('/auth/signup', async (req, res) => {
  try {
    const { email, password, phoneNumber, country } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    const id = crypto.randomUUID();
    const password_hash = await bcrypt.hash(String(password), 10);
    await query(
      `INSERT INTO organizer_users (id, email, password_hash, phone_number, country)
       VALUES (?, ?, ?, ?, ?)`,
      [id, String(email).trim().toLowerCase(), password_hash, phoneNumber || null, country || null]
    );
    const { token, expiresAt } = createSession(id);
    await query(
      'INSERT INTO organizer_sessions (token, organizer_user_id, expires_at) VALUES (?, ?, ?)',
      [token, id, expiresAt]
    );
    res.status(201).json({
      token,
      email: String(email).trim().toLowerCase(),
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('Duplicate')) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    console.error('POST /auth/signup error:', err);
    res.status(500).json({ message: err.message || 'Signup failed' });
  }
});

// POST /auth/login — only succeed if user exists; start a 6‑minute session
app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }
    const rows = await query(
      'SELECT id, email, password_hash FROM organizer_users WHERE email = ?',
      [String(email).trim().toLowerCase()]
    );
    if (!rows || rows.length === 0) {
      return res.status(401).json({ message: 'No account found. Please sign up first.' });
    }
    const user = rows[0];
    const match = await bcrypt.compare(String(password), user.password_hash);
    if (!match) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    const { token, expiresAt } = createSession(user.id);
    await query(
      'INSERT INTO organizer_sessions (token, organizer_user_id, expires_at) VALUES (?, ?, ?)',
      [token, user.id, expiresAt]
    );
    res.json({
      token,
      email: user.email,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    console.error('POST /auth/login error:', err);
    res.status(500).json({ message: err.message || 'Login failed' });
  }
});

// Dist folder (Tazaker-Elio/dist) when running from server/src
const DIST = path.resolve(__dirname, '../../dist');

// GET /organizers
app.get('/organizers', async (req, res) => {
  try {
    const rows = await query('SELECT id, name, slug, logo_url, bio, city FROM organizers ORDER BY name ASC');
    res.json(rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, logoUrl: r.logo_url, bio: r.bio, city: r.city })));
  } catch (err) {
    console.error('GET /organizers error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

// GET /artists — ordered by priority (lower = first), then name (genre = short music type for list)
app.get('/artists', async (req, res) => {
  try {
    const rows = await query(
      'SELECT id, name, slug, image_url, bio, genre, COALESCE(priority, 0) AS priority FROM artists ORDER BY COALESCE(priority, 0) ASC, name ASC'
    );
    res.json(rows.map((r) => ({ id: r.id, name: r.name, slug: r.slug, imageUrl: r.image_url, bio: r.bio, genre: r.genre || null, priority: r.priority })));
  } catch (err) {
    console.error('GET /artists error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

// Parse Instagram handle from full URL for profile display (e.g. "https://www.instagram.com/andmeandyou/" -> "andmeandyou")
function parseInstagramHandle(url) {
  if (!url || typeof url !== 'string') return null;
  const m = url.match(/instagram\.com\/([^/?]+)/i);
  return m ? m[1] : null;
}

// GET /artists/:id — single artist (for profile page: name, bio, image path, instagram URL & handle)
app.get('/artists/:id', async (req, res) => {
  try {
    const [row] = await query(
      'SELECT id, name, slug, image_url, bio, COALESCE(priority, 0) AS priority, instagram_url FROM artists WHERE id = ?',
      [req.params.id]
    );
    if (!row) return res.status(404).json({ message: 'Artist not found' });
    const instagramUrl = row.instagram_url || null;
    res.json({
      id: row.id,
      name: row.name,
      slug: row.slug,
      imageUrl: row.image_url,
      bio: row.bio,
      priority: row.priority,
      instagramUrl,
      instagramHandle: parseInstagramHandle(instagramUrl),
    });
  } catch (err) {
    console.error('GET /artists/:id error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

// GET /events?category=...&city=...
app.get('/events', async (req, res) => {
  try {
    const { category, city } = req.query;
    let sql = 'SELECT id, title, description, image, date, venue, city, organizer, category, starting_price, ticket_types FROM events WHERE 1=1';
    const params = [];

    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (city && city !== 'all') {
      sql += ' AND LOWER(city) = LOWER(?)';
      params.push(city.replace(/-/g, ' '));
    }

    sql += ' ORDER BY date ASC';

    const rows = await query(sql, params);

    const events = rows.map((row) => ({
      id: String(row.id),
      title: row.title,
      image: row.image,
      date: row.date,
      venue: row.venue,
      city: row.city,
      startingPrice: row.starting_price ?? 0,
      organizer: row.organizer,
      category: row.category,
    }));

    res.json(events);
  } catch (err) {
    console.error('GET /events error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

// GET /events/:id
app.get('/events/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query(
      'SELECT id, title, description, image, date, venue, city, organizer, category, starting_price, ticket_types FROM events WHERE id = ?',
      [id]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ message: 'Event not found' });
    }

    const row = rows[0];
    let ticketTypes = [];
    if (row.ticket_types) {
      try {
        ticketTypes = typeof row.ticket_types === 'string' ? JSON.parse(row.ticket_types) : row.ticket_types;
      } catch (_) {}
    }

    res.json({
      id: String(row.id),
      title: row.title,
      description: row.description || '',
      image: row.image,
      date: row.date,
      venue: row.venue,
      city: row.city,
      organizer: row.organizer,
      category: row.category,
      ticketTypes: ticketTypes.map((t) => ({
        id: String(t.id),
        name: t.name,
        price: t.price,
        available: t.available ?? 0,
        capacity: t.capacity ?? 0,
      })),
    });
  } catch (err) {
    console.error('GET /events/:id error:', err);
    res.status(500).json({ message: err.message || 'Database error' });
  }
});

// Serve built frontend (HTML, JS, CSS, images from public/)
app.use(express.static(DIST));
// SPA: all other routes serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Tazaker API running at http://localhost:${PORT}`);
  console.log(`Serve site + images from same server. Open http://YOUR_IP_OR_DOMAIN:${PORT}`);
});
