import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { query, getPool } from './db.js';
import { ensureOrganizerSchema } from './organizerSchema.js';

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
  genre VARCHAR(80),
  priority INT DEFAULT 0,
  instagram_url VARCHAR(500),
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

// Artist portrait images in public/artist-listV2 (paths only; images not stored in DB)
const ARTISTS_LIST = '/artist-listV2';
const IG = (handle) => (handle ? `https://www.instagram.com/${handle}/` : null);
const SEED_ARTISTS = [
  { id: 'a1', name: '&ME', slug: 'and-me', image_url: `${ARTISTS_LIST}/&ME.png`, bio: 'Producer · DJ · Keinemusik co-founder. Berlin-based groove architect; deep melodic house and techno with releases on Keinemusik and collabs with Black Coffee and Drake.', genre: 'Melodic house', priority: 0, instagram_url: IG('andmeandyou') },
  { id: 'a2', name: '2third', slug: '2third', image_url: `${ARTISTS_LIST}/2third.png`, bio: 'Producer · DJ. Tech house with driving grooves and crisp percussion for the dancefloor.', genre: 'Tech house', priority: 0, instagram_url: IG('2third') },
  { id: 'a3', name: '3lias', slug: '3lias', image_url: `${ARTISTS_LIST}/3lias.png`, bio: 'Producer · DJ · Live performer. Melodic techno and emotive electronic moments.', genre: 'Melodic techno', priority: 999, instagram_url: IG('3lias') },
  { id: 'a4', name: 'Citizen Kain', slug: 'citizen-kain', image_url: `${ARTISTS_LIST}/Citizen-Kain.png`, bio: 'Producer · DJ. Minimal techno and stripped-back grooves with a sharp, underground edge.', genre: 'Minimal techno', priority: 0, instagram_url: IG('citizenkain') },
  { id: 'a5', name: 'Keine Music', slug: 'keine-music', image_url: `${ARTISTS_LIST}/KeineMusic01.png`, bio: 'Berlin collective · Label · DJ crew. House and techno from the Keinemusik family; Rampa, &ME, Adam Port and friends.', genre: 'House & techno', priority: 0, instagram_url: IG('keinemusik') },
  { id: 'a6', name: 'MRAK', slug: 'mrak', image_url: `${ARTISTS_LIST}/MRAK.png`, bio: 'Producer · DJ. Tech house with punchy basslines and peak-time energy.', genre: 'Tech house', priority: 0, instagram_url: IG('mrak') },
  { id: 'a7', name: 'Massano', slug: 'massano', image_url: `${ARTISTS_LIST}/Massano.png`, bio: 'Producer · DJ. Melodic techno with sweeping synths and driving rhythms; Afterlife and beyond.', genre: 'Melodic techno', priority: 0, instagram_url: IG('massanomusic') },
  { id: 'a8', name: 'Nicole Moudaber', slug: 'nicole-moudaber', image_url: `${ARTISTS_LIST}/Nicole_Moudaber.png`, bio: 'Producer · DJ · MOOD Records founder. Techno powerhouse; In The Mood Radio host and Carl Cox’s Intec alumna.', genre: 'Techno', priority: 0, instagram_url: IG('nicolemoudaber') },
  { id: 'a9', name: "Sama' Abdulhadi", slug: 'sama-abdulhadi', image_url: `${ARTISTS_LIST}/Sama'-Abdulhadi.png`, bio: 'Producer · DJ · Palestinian techno pioneer. Berlin-style techno from a Middle Eastern perspective; Boiler Room Ramallah and Union, Ramallah.', genre: 'Techno', priority: 0, instagram_url: IG('samaabdulhadiofficial') },
  { id: 'a10', name: 'Tia', slug: 'tia', image_url: `${ARTISTS_LIST}/Tia.png`, bio: 'Producer · DJ. House music with soul and groove for clubs and festivals.', priority: 0, instagram_url: IG('tiamusicofficial') },
  { id: 'a11', name: 'Adriatique', slug: 'adriatique', image_url: `${ARTISTS_LIST}/adriatique.png`, bio: 'Producer · DJ duo · Siamese label. Zurich-based melodic techno; grand emotions and drama on the dancefloor.', priority: 0, instagram_url: IG('adriatique') },
  { id: 'a12', name: 'Agents of Time', slug: 'agents-of-time', image_url: `${ARTISTS_LIST}/agentsOftime.png`, bio: 'Producer · DJ duo. Italian melodic techno with cinematic builds and Afterlife-style depth.', priority: 0, instagram_url: IG('agentsoftime') },
  { id: 'a13', name: 'Ahmed Spins', slug: 'ahmed-spins', image_url: `${ARTISTS_LIST}/ahmed-spins.png`, bio: 'Producer · DJ. Afro house with African rhythms and warm, infectious grooves.', priority: 0, instagram_url: IG('ahmedspins') },
  { id: 'a14', name: 'Allen Behlok', slug: 'allen-behlok', image_url: `${ARTISTS_LIST}/allen-behlok.png`, bio: 'Producer · DJ. Tech house with tight production and dancefloor focus.', priority: 0, instagram_url: IG('allenbehlok') },
  { id: 'a15', name: 'Âme', slug: 'ame', image_url: `${ARTISTS_LIST}/ame.png`, bio: 'Producer · DJ · Innervisions co-founder. Deep house with vocals, emotion and grand arrangements; Kristian Beyer and Frank Wiedemann.', priority: 0, instagram_url: IG('ame_international') },
  { id: 'a16', name: 'Anthon', slug: 'anthon', image_url: `${ARTISTS_LIST}/anthon.png`, bio: 'Producer · DJ. Melodic house with lush chords and rolling grooves.', priority: 0, instagram_url: IG('anthonmusic') },
  { id: 'a17', name: 'Anyma', slug: 'anyma', image_url: `${ARTISTS_LIST}/anyma01.jpg`, bio: 'Producer · Digital artist · Tale of Us’ Matteo Milleri. Melodic techno meets immersive visuals and the Genesys universe on Afterlife.', priority: 0, instagram_url: IG('anyma') },
  { id: 'a18', name: 'Aridi', slug: 'aridi', image_url: `${ARTISTS_LIST}/aridi.png`, bio: 'Producer · DJ. House music with groove and character for the floor.', priority: 0, instagram_url: IG('aridi') },
  { id: 'a19', name: 'Artbat', slug: 'artbat', image_url: `${ARTISTS_LIST}/artbat.png`, bio: 'Producer · DJ duo. Melodic house and techno with stadium-sized drops and emotional peaks.', priority: 0, instagram_url: IG('artbatmusic') },
  { id: 'a20', name: 'Bedouin', slug: 'bedouin', image_url: `${ARTISTS_LIST}/bedouin.png`, bio: 'Producer · DJ duo. Melodic house with Middle Eastern textures and hypnotic, desert-inspired soundscapes.', priority: 0, instagram_url: IG('bedouin_official') },
  { id: 'a21', name: 'Carl Cox', slug: 'carl-cox', image_url: `${ARTISTS_LIST}/carlcox.png`, bio: 'Producer · DJ · Legend. Techno titan, Intec label boss and “three decks” innovator; 40+ years moving the world’s dancefloors.', priority: 0, instagram_url: IG('carlcoxofficial') },
  { id: 'a22', name: 'Dash Berlin', slug: 'dash-berlin', image_url: `${ARTISTS_LIST}/dashberlin.png`, bio: 'Producer · DJ · Live act. Trance and vocal anthem specialist; festival main stages and emotional peaks.', priority: 0, instagram_url: IG('dashberlin') },
  { id: 'a23', name: 'Dixon', slug: 'dixon', image_url: `${ARTISTS_LIST}/dixon.png`, bio: 'Producer · DJ · Innervisions visionary. Four-time RA #1; deep house with vocals, drama and grand emotions from Berlin.', priority: 0, instagram_url: IG('dixon_') },
  { id: 'a24', name: 'Eli Atala', slug: 'eli-atala', image_url: `${ARTISTS_LIST}/eli-atala.png`, bio: 'Producer · DJ. Tech house with driving bass and peak-time energy.', priority: 0, instagram_url: IG('eliatala') },
  { id: 'a25', name: 'Francis Mercier', slug: 'francis-mercier', image_url: `${ARTISTS_LIST}/francis-mercier.png`, bio: 'Producer · DJ. Afro house with organic percussion and soulful, sun-soaked grooves.', priority: 0, instagram_url: IG('francismercier') },
  { id: 'a26', name: 'Gordo', slug: 'gordo', image_url: `${ARTISTS_LIST}/gordo.png`, bio: 'Producer · DJ. Tech house and crossover cuts; Dirtybird alum and festival heavyweight.', priority: 0, instagram_url: IG('gordomusic') },
  { id: 'a27', name: 'Hrag Mikkel', slug: 'hrag-mikkel', image_url: `${ARTISTS_LIST}/hrag-mikkel.png`, bio: 'Producer · DJ. Melodic house with warm chords and rolling grooves.', priority: 0, instagram_url: IG('hragmikkel') },
  { id: 'a28', name: 'HUGEL', slug: 'hugel', image_url: `${ARTISTS_LIST}/hugelThug01.jpg`, bio: 'Producer · DJ. House with French flair, catchy hooks and festival-ready energy.', priority: 0, instagram_url: IG('hugel') },
  { id: 'a29', name: 'Innellea', slug: 'innellea', image_url: `${ARTISTS_LIST}/inellea.jpg`, bio: 'Producer · DJ. Melodic techno with hypnotic patterns and Afterlife-style depth.', priority: 0, instagram_url: IG('innellea') },
  { id: 'a30', name: 'Jade', slug: 'jade', image_url: `${ARTISTS_LIST}/jade.png`, bio: 'Producer · DJ. Melodic house with emotional builds and memorable hooks.', priority: 0, instagram_url: IG('jademusic') },
  { id: 'a31', name: 'Jason Kaakoush', slug: 'jason-kaakoush', image_url: `${ARTISTS_LIST}/jason-kaakoush.png`, bio: 'Producer · DJ. House music with groove and club-ready energy.', priority: 0, instagram_url: IG('jasonkaakoush') },
  { id: 'a32', name: 'Jomnterry', slug: 'jomnterry', image_url: `${ARTISTS_LIST}/jomnterry.png.jpeg`, bio: 'Producer · DJ. Tech house with punchy kicks and driving arrangements.', priority: 0, instagram_url: IG('jomnterry') },
  { id: 'a33', name: 'Loco Dice', slug: 'loco-dice', image_url: `${ARTISTS_LIST}/locodice.png`, bio: 'Producer · DJ · Desolat founder. Minimal techno royalty; Ibiza residencies and raw, groove-led sets.', priority: 0, instagram_url: IG('locodiceofc') },
  { id: 'a34', name: 'Luciano', slug: 'luciano', image_url: `${ARTISTS_LIST}/luciano.jpg`, bio: 'Producer · DJ · Cadenza boss. Minimal and tech house pioneer; Chilean-Swiss sound that shaped Ibiza and beyond.', priority: 0, instagram_url: IG('luciano') },
  { id: 'a35', name: 'Maceo Plex', slug: 'maceo-plex', image_url: `${ARTISTS_LIST}/maceoplex.png`, bio: 'Producer · DJ · Mosaic founder. Deep house, techno and electro from Eric Estornel; Pacha Ibiza and global stages.', priority: 0, instagram_url: IG('maceoplex') },
  { id: 'a36', name: 'Madjam', slug: 'madjam', image_url: `${ARTISTS_LIST}/madjam.png`, bio: 'Producer · DJ. House music with groove and dancefloor focus.', priority: 0, instagram_url: IG('madjam') },
  { id: 'a37', name: 'Marco Carola', slug: 'marco-carola', image_url: `${ARTISTS_LIST}/marcocarola.png`, bio: 'Producer · DJ · Legend. Naples-born minimal techno icon; Music On Ibiza and decades of groove.', priority: 0, instagram_url: IG('marcocarola') },
  { id: 'a38', name: 'Mathame', slug: 'mathame', image_url: `${ARTISTS_LIST}/mathame.png`, bio: 'Producer · DJ duo. Italian melodic techno brothers; Mount Etna to Afterlife with emotional, cinematic sound.', priority: 0, instagram_url: IG('mathame') },
  { id: 'a39', name: 'Max Vangeli', slug: 'max-vangeli', image_url: `${ARTISTS_LIST}/maxvangeli.png`, bio: 'Producer · DJ. Progressive house and anthems; Size Records and festival main stages.', priority: 0, instagram_url: IG('maxvangeli') },
  { id: 'a40', name: 'Mind Against', slug: 'mind-against', image_url: `${ARTISTS_LIST}/mind-against.png`, bio: 'Producer · DJ duo. Italian melodic techno with techno, house and IDM shades; Afterlife and HABITAT.', priority: 0, instagram_url: IG('mindagainst') },
  { id: 'a41', name: 'Monolink', slug: 'monolink', image_url: `${ARTISTS_LIST}/monolink.png`, bio: 'Producer · Singer · Live act. Berlin’s Steffen Linck; live guitar and vocals over hypnotic electronic beats—Amniotic to The Beauty Of It All.', priority: 0, instagram_url: IG('monolinkmusic') },
  { id: 'a42', name: 'Mont Rouge', slug: 'mont-rouge', image_url: `${ARTISTS_LIST}/mont-rouge.png`, bio: 'Producer · DJ. Melodic techno with driving energy and emotional layers.', priority: 0, instagram_url: IG('montrougemusic') },
  { id: 'a43', name: 'Nic Merheb', slug: 'nic-merheb', image_url: `${ARTISTS_LIST}/nic-merheb.png`, bio: 'Producer · DJ. Techno with driving kicks and underground attitude.', priority: 0, instagram_url: IG('nicmerheb') },
  { id: 'a44', name: 'Peggy Gou', slug: 'peggy-gou', image_url: `${ARTISTS_LIST}/peggyGou01.jpg`, bio: 'Producer · DJ · Gudu Records founder. House and disco from Seoul via Berlin; “Nanana,” Starry Night and Pleasure Gardens.', priority: 0, instagram_url: IG('peggygou_') },
  { id: 'a45', name: 'Rampa', slug: 'rampa', image_url: `${ARTISTS_LIST}/rampa.png`, bio: 'Producer · DJ · Keinemusik · TEILE founder. Berlin melodic house; Keinemusik co-founder and hardware innovator.', priority: 0, instagram_url: IG('rampa_keinemusik') },
  { id: 'a46', name: 'Rolbac', slug: 'rolbac', image_url: `${ARTISTS_LIST}/rolbac.png`, bio: 'Producer · DJ. House music with groove and club-ready energy.', priority: 0, instagram_url: IG('rolbac') },
  { id: 'a47', name: 'Ronin', slug: 'ronin', image_url: `${ARTISTS_LIST}/ronin.png`, bio: 'Producer · DJ. Techno with driving rhythms and dark, peak-time energy.', priority: 0, instagram_url: IG('roninmusic') },
  { id: 'a48', name: 'Rony Seikaly', slug: 'rony-seikaly', image_url: `${ARTISTS_LIST}/ronyseikaly.png`, bio: 'Producer · DJ · Former NBA star. House music from Miami; Ibiza residencies, Stride label and Beatport chart regular.', priority: 0, instagram_url: IG('ronyseikaly') },
  { id: 'a49', name: 'Seth Troxler', slug: 'seth-troxler', image_url: `${ARTISTS_LIST}/seth_troxler.png`, bio: 'Producer · DJ · Taste-maker. House and techno with personality; Visionquest, Play It Say It and global residencies.', priority: 0, instagram_url: IG('stroxler') },
  { id: 'a50', name: 'Shimza', slug: 'shimza', image_url: `${ARTISTS_LIST}/shimza.png`, bio: 'Producer · DJ · “Effect Master”. South African Afro-tech and house; One Man Show, Tembisa and connecting SA to the world.', priority: 0, instagram_url: IG('djshimza') },
  { id: 'a51', name: 'Shkoon', slug: 'shkoon', image_url: `${ARTISTS_LIST}/shkoon.png`, bio: 'Producer · DJ duo. Melodic house with Middle Eastern and Mediterranean influences; organic and electronic fusion.', priority: 0, instagram_url: IG('shkoonmusic') },
  { id: 'a52', name: 'Steve Angello', slug: 'steve-angello', image_url: `${ARTISTS_LIST}/steve-angello.png`, bio: 'Producer · DJ · Swedish House Mafia. Progressive house and stadium EDM; Size Records and arena headliner.', priority: 0, instagram_url: IG('steveangello') },
  { id: 'a53', name: 'The Blaze', slug: 'the-blaze', image_url: `${ARTISTS_LIST}/theblaze.png`, bio: 'Producer · Visual duo. Indie electronic with cinematic videos and emotional, song-led sound.', priority: 0, instagram_url: IG('theblaze') },
  { id: 'a54', name: 'Tiësto', slug: 'tiesto', image_url: `${ARTISTS_LIST}/tiesto01.jpg`, bio: 'Producer · DJ · Icon. Trance turned EDM superstar; Las Vegas residencies, Olympics and 30M+ social following.', priority: 0, instagram_url: IG('tiesto') },
  { id: 'a55', name: 'Trikk', slug: 'trikk', image_url: `${ARTISTS_LIST}/trikk.png`, bio: 'Producer · DJ. House and techno from Portugal; Innervisions, Trikk/XON and refined dancefloor grooves.', priority: 0, instagram_url: IG('trikk') },
  { id: 'a56', name: 'Whoisbibz', slug: 'whoisbibz', image_url: `${ARTISTS_LIST}/whoisbibz.png`, bio: 'Producer · DJ. House music with groove and character for the floor.', priority: 0, instagram_url: IG('whoisbibz') },
  { id: 'a57', name: 'WhoMadeWho', slug: 'whomadewho', image_url: `${ARTISTS_LIST}/whomadewho.png`, bio: 'Band · Live act. Danish indie electronic trio; vocals, guitars and danceable, festival-ready anthems.', priority: 0, instagram_url: IG('whomadewhoofficial') },
  { id: 'a58', name: 'Wooyork', slug: 'wooyork', image_url: `${ARTISTS_LIST}/wooyork.png`, bio: 'Producer · DJ. Techno with driving energy and underground edge.', priority: 0, instagram_url: IG('wooyork') },
  { id: 'a59', name: 'Ziad Ghosn', slug: 'ziad-ghosn', image_url: `${ARTISTS_LIST}/ziad-ghosn.png`, bio: 'Producer · DJ. Techno from the Middle East; peak-time grooves and regional flair.', priority: 0, instagram_url: IG('ziadghosn') },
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
    try {
      await query('ALTER TABLE artists ADD COLUMN priority INT DEFAULT 0');
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
    }
    try {
      await query('ALTER TABLE artists ADD COLUMN instagram_url VARCHAR(500)');
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
    }
    try {
      await query('ALTER TABLE artists ADD COLUMN genre VARCHAR(80)');
    } catch (e) {
      if (e.code !== 'ER_DUP_FIELDNAME') throw e;
    }
    console.log('Artists table ready.');
    await query(CREATE_ORGANIZER_USERS);
    console.log('Organizer users table ready.');
    await query(CREATE_ORGANIZER_SESSIONS);
    console.log('Organizer sessions table ready.');
    await query(CREATE_EVENTS);
    console.log('Events table ready.');

    await ensureOrganizerSchema();
    console.log('Organizer schema (orgs, events, permissions, audit, wallet) ready.');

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
        `INSERT INTO artists (id, name, slug, image_url, bio, genre, priority, instagram_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), slug = VALUES(slug), image_url = VALUES(image_url), bio = VALUES(bio), genre = VALUES(genre), priority = VALUES(priority), instagram_url = VALUES(instagram_url)`,
        [a.id, a.name, a.slug, a.image_url, a.bio, a.genre ?? null, a.priority ?? 0, a.instagram_url ?? null]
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

    const ORG_MODULES = [
      'dashboard', 'events', 'orders', 'attendees', 'checkin', 'pr', 'analytics', 'finance', 'users', 'settings', 'audit',
    ];
    const DEMO_EMAIL = 'demo@tazaker.local';
    const [demoUser] = await query('SELECT id, org_id FROM organizer_users WHERE email = ?', [DEMO_EMAIL]);
    let demoOrgId = demoUser?.org_id;
    if (!demoUser) {
      const orgId = crypto.randomUUID();
      const userId = crypto.randomUUID();
      const hash = await bcrypt.hash('demo123', 10);
      await query('INSERT INTO organizer_orgs (id, name) VALUES (?, ?)', [orgId, 'Demo Organization']);
      await query(
        `INSERT INTO organizer_users (id, email, password_hash, phone_number, country, org_id, is_root, display_name, role)
         VALUES (?, ?, ?, '70000000', 'LB', ?, 1, 'Demo Organizer', 'organizer')`,
        [userId, DEMO_EMAIL, hash, orgId]
      );
      await query('INSERT INTO organizer_wallet (org_id, balance_cents) VALUES (?, 250000) ON DUPLICATE KEY UPDATE org_id = org_id', [orgId]);
      for (const mod of ORG_MODULES) {
        await query(
          `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, 'edit')
           ON DUPLICATE KEY UPDATE level = 'edit'`,
          [userId, mod]
        );
      }
      demoOrgId = orgId;
      console.log('Demo organizer account created:', DEMO_EMAIL, '/ password: demo123');
    } else if (!demoOrgId) {
      const orgId = crypto.randomUUID();
      await query('INSERT INTO organizer_orgs (id, name) VALUES (?, ?)', [orgId, 'Demo Organization']);
      await query('UPDATE organizer_users SET org_id = ?, is_root = 1 WHERE id = ?', [orgId, demoUser.id]);
      await query('INSERT INTO organizer_wallet (org_id, balance_cents) VALUES (?, 0) ON DUPLICATE KEY UPDATE org_id = org_id', [orgId]);
      for (const mod of ORG_MODULES) {
        await query(
          `INSERT INTO organizer_permissions (organizer_user_id, module, level) VALUES (?, ?, 'edit')
           ON DUPLICATE KEY UPDATE level = 'edit'`,
          [demoUser.id, mod]
        );
      }
      demoOrgId = orgId;
      console.log('Linked existing demo user to new organization.');
    }

    const [{ c: eventCount }] = await query('SELECT COUNT(*) AS c FROM organizer_events WHERE org_id = ?', [demoOrgId]);
    if (Number(eventCount) === 0) {
        const mkWizard = (title, venue, city, mode) => {
          const passMode = mode === 'pass';
          const ticketingMode = mode === 'seat-map' ? 'seat-map' : 'normal';
          const w = {
            basics: { title, category: 'Music', description: 'Demo organizer event.', coverImage: '' },
            dateVenue: {
              startDate: '2026-08-15',
              startTime: '20:00',
              endDate: '2026-08-16',
              endTime: '02:00',
              venue,
              address: city,
              lat: '33.8938',
              lng: '35.5018',
            },
            capacity: { overall: 500, maxPerOrder: 6, maxPerUser: 10, limitPerType: 0, salesWindowStart: '', salesWindowEnd: '' },
            ticketingMode,
            passMode,
            tablesEnabled: false,
            guestlistEnabled: true,
            tickets: [
              { id: 't1', name: 'General Admission', price: 45, capacity: 400, description: '', visibility: 'public', salesStart: '', salesEnd: '' },
              { id: 't2', name: 'VIP', price: 120, capacity: 80, description: '', visibility: 'public', salesStart: '', salesEnd: '' },
            ],
          };
          return JSON.stringify(w);
        };
        const demos = [
          {
            id: crypto.randomUUID(),
            title: 'Demo Summer Night',
            status: 'live',
            mode: 'normal',
            gross: 2550000,
            net: 2295000,
            sold: 340,
            checkins: 120,
          },
          {
            id: crypto.randomUUID(),
            title: 'Demo Seat Map Gala',
            status: 'pending',
            mode: 'seat-map',
            gross: 0,
            net: 0,
            sold: 0,
            checkins: 0,
          },
          {
            id: crypto.randomUUID(),
            title: 'Demo Multi-Day Pass',
            status: 'draft',
            mode: 'pass',
            gross: 0,
            net: 0,
            sold: 0,
            checkins: 0,
          },
        ];
        for (const d of demos) {
          const tm = d.mode === 'seat-map' ? 'seat_map' : d.mode === 'pass' ? 'pass' : 'normal';
          await query(
            `INSERT INTO organizer_events (id, org_id, title, description, cover_image, category_type, start_at, end_at, venue_name, venue_city, status, ticketing_mode, capacity, tickets_sold, checkins, gross_revenue_cents, net_revenue_cents, wizard_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              d.id,
              demoOrgId,
              d.title,
              'Seeded demo event for the organizer console.',
              null,
              'concerts',
              '2026-08-15 20:00:00',
              '2026-08-16 02:00:00',
              'Waterfront Hall',
              'Beirut',
              d.status,
              tm,
              500,
              d.sold,
              d.checkins,
              d.gross,
              d.net,
              mkWizard(d.title, 'Waterfront Hall', 'Beirut', d.mode),
            ]
          );
        }
        const o1 = demos[0].id;
        const order1 = crypto.randomUUID();
        const order2 = crypto.randomUUID();
        await query(
          `INSERT INTO organizer_orders (id, org_id, event_id, buyer_name, buyer_email, amount_cents, status, created_at) VALUES
           (?, ?, ?, 'John Demo', 'john@example.com', 9000, 'confirmed', NOW()),
           (?, ?, ?, 'Jane Demo', 'jane@example.com', 24000, 'confirmed', NOW())`,
          [order1, demoOrgId, o1, order2, demoOrgId, o1]
        );
        console.log('Organizer demo events + orders inserted for demo organization.');
    }
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    const p = await getPool();
    if (p) await p.end();
  }
}

seed();
