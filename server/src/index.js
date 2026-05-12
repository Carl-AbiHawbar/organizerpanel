import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { query } from './db.js';
import { ensureOrganizerSchema } from './organizerSchema.js';
import { registerOrganizerRoutes } from './organizerRoutes.js';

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
    const pathTo = apiPathsToSpa[req.path] || '/';
    return res.redirect(302, pathTo);
  }
  next();
});

registerOrganizerRoutes(app);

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

function parseInstagramHandle(url) {
  if (!url || typeof url !== 'string') return null;
  const m = url.match(/instagram\.com\/([^/?]+)/i);
  return m ? m[1] : null;
}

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

const DIST = path.resolve(__dirname, '../../dist');

app.use(express.static(DIST));

app.get('*', (req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});

async function start() {
  await ensureOrganizerSchema();
  app.listen(PORT, () => {
    console.log(`Tazaker API running at http://localhost:${PORT}`);
    console.log(`Serve site + images from same server. Open http://YOUR_IP_OR_DOMAIN:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
