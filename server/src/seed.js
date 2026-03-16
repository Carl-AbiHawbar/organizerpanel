import { query, getPool } from './db.js';

// --- Organizers: entities who run events ---
const CREATE_ORGANIZERS = `
CREATE TABLE IF NOT EXISTS organizers (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255),
  logo_url VARCHAR(500),
  bio TEXT,
  city VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
`;

// --- Artists: performers / acts ---
const CREATE_ARTISTS = `
CREATE TABLE IF NOT EXISTS artists (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255),
  image_url VARCHAR(500),
  bio TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
`;

// --- Organizer users: accounts for vendor/organizer login (sign up first, then login) ---
const CREATE_ORGANIZER_USERS = `
CREATE TABLE IF NOT EXISTS organizer_users (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone_number VARCHAR(50),
  country VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
`;

// --- Organizer sessions: token + expiry (e.g. 6 min), used to enforce session lifetime ---
const CREATE_ORGANIZER_SESSIONS = `
CREATE TABLE IF NOT EXISTS organizer_sessions (
  token VARCHAR(64) PRIMARY KEY,
  organizer_user_id VARCHAR(36) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organizer_user_id) REFERENCES organizer_users(id) ON DELETE CASCADE
)
`;

// --- Events: all event types (concerts, festivals, etc.) use this table; category = concerts|festivals|artists|organizers ---
const CREATE_EVENTS = `
CREATE TABLE IF NOT EXISTS events (
  id VARCHAR(36) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  image VARCHAR(500),
  date DATETIME,
  venue VARCHAR(255),
  city VARCHAR(255),
  organizer VARCHAR(255),
  category VARCHAR(100),
  starting_price INT DEFAULT 0,
  ticket_types JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
`;

// Images from public/explore-drop-down: one per section (used for events by category and for organizers/artists)
const IMG_ORGANIZERS = '/explore-drop-down/exploreDD-org(orange).jpg';
const IMG_ARTISTS = '/explore-drop-down/artist.jpg';
const IMG_FESTIVALS = '/explore-drop-down/festival.jpg';
const IMG_CONCERTS = '/explore-drop-down/concert.jpg';

const SEED_ORGANIZERS = [
  { id: 'o1', name: 'LiveNation', slug: 'livenation', logo_url: IMG_ORGANIZERS, bio: 'Live events and festivals worldwide.', city: 'New York' },
  { id: 'o2', name: 'TechEvents Inc', slug: 'techevents-inc', logo_url: IMG_ORGANIZERS, bio: 'Tech conferences and summits.', city: 'San Francisco' },
  { id: 'o3', name: 'Jazz Masters', slug: 'jazz-masters', logo_url: IMG_ORGANIZERS, bio: 'Jazz and blues events.', city: 'New York' },
  { id: 'o4', name: 'Pulse Events', slug: 'pulse-events', logo_url: IMG_ORGANIZERS, bio: 'Electronic music events.', city: 'Brooklyn' },
  { id: 'o5', name: 'EDM Fest Co', slug: 'edm-fest-co', logo_url: IMG_ORGANIZERS, bio: 'Electronic dance festivals.', city: 'New York' },
];

const SEED_ARTISTS = [
  { id: 'a1', name: 'Anyma', slug: 'anyma', image_url: IMG_ARTISTS, bio: 'Electronic music producer.' },
  { id: 'a2', name: 'Peggy Gou', slug: 'peggy-gou', image_url: IMG_ARTISTS, bio: 'DJ and producer.' },
  { id: 'a3', name: 'Jazz Masters Collective', slug: 'jazz-masters-collective', image_url: IMG_ARTISTS, bio: 'Live jazz ensemble.' },
];
const SEED_EVENTS = [
  {
    id: '1',
    title: 'Summer Music Festival 2025',
    description: 'Join us for an unforgettable evening of music, featuring top artists from around the world.',
    image: IMG_CONCERTS,
    date: '2025-07-15 20:00:00',
    venue: 'Central Park',
    city: 'New York',
    organizer: 'LiveNation',
    category: 'concerts',
    starting_price: 75,
    ticket_types: JSON.stringify([
      { id: '1', name: 'General Admission', price: 75, available: 450, capacity: 500 },
      { id: '2', name: 'VIP', price: 150, available: 25, capacity: 50 },
    ]),
  },
  {
    id: '2',
    title: 'Tech Conference 2025',
    description: 'Annual tech conference.',
    image: IMG_ORGANIZERS,
    date: '2025-06-20 09:00:00',
    venue: 'Convention Center',
    city: 'San Francisco',
    organizer: 'TechEvents Inc',
    category: 'organizers',
    starting_price: 299,
    ticket_types: JSON.stringify([{ id: '1', name: 'Full Pass', price: 299, available: 200, capacity: 300 }]),
  },
  {
    id: '3',
    title: 'Jazz & Blues Evening',
    description: 'Live jazz night.',
    image: IMG_CONCERTS,
    date: '2025-06-10 19:00:00',
    venue: 'Blue Note',
    city: 'New York',
    organizer: 'Jazz Masters',
    category: 'concerts',
    starting_price: 45,
    ticket_types: JSON.stringify([{ id: '1', name: 'Standard', price: 45, available: 80, capacity: 100 }]),
  },
  {
    id: '4',
    title: 'Anyma Live',
    description: 'Electronic music experience.',
    image: IMG_ARTISTS,
    date: '2025-08-12 22:00:00',
    venue: 'Warehouse 22',
    city: 'Brooklyn',
    organizer: 'Pulse Events',
    category: 'artists',
    starting_price: 65,
    ticket_types: JSON.stringify([{ id: '1', name: 'General', price: 65, available: 300, capacity: 400 }]),
  },
  {
    id: '5',
    title: 'Peggy Gou DJ Set',
    description: 'Night of house and disco.',
    image: IMG_ARTISTS,
    date: '2025-07-28 21:00:00',
    venue: 'The Loft',
    city: 'Los Angeles',
    organizer: 'Nightlife Co',
    category: 'artists',
    starting_price: 55,
    ticket_types: JSON.stringify([{ id: '1', name: 'Entry', price: 55, available: 150, capacity: 200 }]),
  },
  {
    id: '6',
    title: 'Sunset Electronic Festival',
    description: 'Open-air electronic music festival.',
    image: IMG_FESTIVALS,
    date: '2025-09-05 16:00:00',
    venue: 'Riverside Park',
    city: 'New York',
    organizer: 'EDM Fest Co',
    category: 'festivals',
    starting_price: 95,
    ticket_types: JSON.stringify([
      { id: '1', name: 'Day Pass', price: 95, available: 500, capacity: 600 },
      { id: '2', name: 'Weekend', price: 180, available: 200, capacity: 250 },
    ]),
  },
  {
    id: '7',
    title: 'Jazz & Soul Festival',
    description: 'Three-day jazz and soul celebration.',
    image: IMG_FESTIVALS,
    date: '2025-08-20 18:00:00',
    venue: 'Grant Park',
    city: 'Chicago',
    organizer: 'Jazz Masters',
    category: 'festivals',
    starting_price: 75,
    ticket_types: JSON.stringify([{ id: '1', name: 'Single Day', price: 75, available: 400, capacity: 500 }]),
  },
];

async function seed() {
  try {
    await query(CREATE_ORGANIZERS);
    console.log('Organizers table ready.');
    await query(CREATE_ARTISTS);
    console.log('Artists table ready.');
    await query(CREATE_ORGANIZER_USERS);
    console.log('Organizer users table ready.');
    await query(CREATE_ORGANIZER_SESSIONS);
    console.log('Organizer sessions table ready.');
    await query(CREATE_EVENTS);
    console.log('Events table ready.');

    for (const o of SEED_ORGANIZERS) {
      await query(
        `INSERT INTO organizers (id, name, slug, logo_url, bio, city)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), logo_url = VALUES(logo_url)`,
        [o.id, o.name, o.slug, o.logo_url, o.bio, o.city]
      );
    }
    console.log('Organizers seed inserted.');

    for (const a of SEED_ARTISTS) {
      await query(
        `INSERT INTO artists (id, name, slug, image_url, bio)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), image_url = VALUES(image_url)`,
        [a.id, a.name, a.slug, a.image_url, a.bio]
      );
    }
    console.log('Artists seed inserted.');

    for (const e of SEED_EVENTS) {
      await query(
        `INSERT INTO events (id, title, description, image, date, venue, city, organizer, category, starting_price, ticket_types)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE title = VALUES(title), image = VALUES(image)`,
        [
          e.id,
          e.title,
          e.description,
          e.image,
          e.date,
          e.venue,
          e.city,
          e.organizer,
          e.category,
          e.starting_price,
          e.ticket_types,
        ]
      );
    }
    console.log('Events seed inserted.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    const p = await getPool();
    if (p) await p.end();
  }
}

seed();
