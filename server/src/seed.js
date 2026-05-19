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
  first_name VARCHAR(255) NULL,
  last_name VARCHAR(255) NULL,
  phone_number VARCHAR(50),
  country VARCHAR(100),
  google_sub VARCHAR(255) NULL,
  apple_sub VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_organizer_google_sub (google_sub),
  UNIQUE KEY uq_organizer_apple_sub (apple_sub)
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

// --- Buyer users: accounts for ticket buyers (separate table from organizers) ---
const CREATE_BUYER_USERS = `
CREATE TABLE IF NOT EXISTS buyer_users (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(255) NULL,
  last_name VARCHAR(255) NULL,
  phone VARCHAR(50) NULL,
  phone_country VARCHAR(8) NULL,
  google_sub VARCHAR(255) NULL,
  apple_sub VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_buyer_google_sub (google_sub),
  UNIQUE KEY uq_buyer_apple_sub (apple_sub)
)
`;

// --- Buyer sessions: token + expiry, used to enforce buyer session lifetime ---
const CREATE_BUYER_SESSIONS = `
CREATE TABLE IF NOT EXISTS buyer_sessions (
  token VARCHAR(64) PRIMARY KEY,
  buyer_user_id VARCHAR(36) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (buyer_user_id) REFERENCES buyer_users(id) ON DELETE CASCADE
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

// Organizer logos (explore-dropdown art)
const IMG_ORGANIZERS = '/media/navigation/explore-dropdown/exploreDD-org(orange).jpg';

// Event card images: same hero banners as Home bow-tie (public/media/hero-banners). Bump ?v= with Home.tsx / BrandSubpageShell.
const HERO_IMG_V = '?v=3';
const heroEventImage = (n) => `/media/hero-banners/hero-banner-${n}.png${HERO_IMG_V}`;

const SEED_ORGANIZERS = [
  { id: 'o1', name: 'LiveNation', slug: 'livenation', logo_url: IMG_ORGANIZERS, bio: 'Live events and festivals worldwide.', city: 'New York' },
  { id: 'o2', name: 'TechEvents Inc', slug: 'techevents-inc', logo_url: IMG_ORGANIZERS, bio: 'Tech conferences and summits.', city: 'San Francisco' },
  { id: 'o3', name: 'Jazz Masters', slug: 'jazz-masters', logo_url: IMG_ORGANIZERS, bio: 'Jazz and blues events.', city: 'New York' },
  { id: 'o4', name: 'Pulse Events', slug: 'pulse-events', logo_url: IMG_ORGANIZERS, bio: 'Electronic music events.', city: 'Brooklyn' },
  { id: 'o5', name: 'EDM Fest Co', slug: 'edm-fest-co', logo_url: IMG_ORGANIZERS, bio: 'Electronic dance festivals.', city: 'New York' },
];

// Artist portrait images in public/media/artists/list (paths only; images not stored in DB)
const ARTISTS_LIST = '/media/artists/list';
const IG = (handle) => (handle ? `https://www.instagram.com/${handle}/` : null);
const SEED_ARTISTS = [
  { id: 'a1', name: '&ME', slug: 'and-me', image_url: `${ARTISTS_LIST}/&ME.webp`, bio: 'Producer · DJ · Keinemusik co-founder. Berlin-based groove architect; deep melodic house and techno with releases on Keinemusik and collabs with Black Coffee and Drake.', genre: 'Melodic house', priority: 0, instagram_url: IG('andmeandyou') },
  { id: 'a2', name: '2third', slug: '2third', image_url: `${ARTISTS_LIST}/2third.webp`, bio: 'Producer · DJ. Tech house with driving grooves and crisp percussion for the dancefloor.', genre: 'Tech house', priority: 0, instagram_url: IG('2third') },
  // ?v= bumps browser cache when portrait file is replaced (deploy + re-seed)
  { id: 'a3', name: 'Mayyas', slug: 'mayyas', image_url: `${ARTISTS_LIST}/mayyas-profile.webp?v=4`, bio: 'Dance company · Performers. Lebanese formation celebrated for cinematic choreography, precision and emotion—from viral routines to global stages and television triumphs.', genre: 'Dance & performance', priority: 0, instagram_url: IG('mayyasofficial') },
  { id: 'a4', name: 'Citizen Kain', slug: 'citizen-kain', image_url: `${ARTISTS_LIST}/Citizen-Kain.webp`, bio: 'Producer · DJ. Minimal techno and stripped-back grooves with a sharp, underground edge.', genre: 'Minimal techno', priority: 0, instagram_url: IG('citizenkain') },
  { id: 'a5', name: 'Keine Music', slug: 'keine-music', image_url: `${ARTISTS_LIST}/KeineMusic01.webp`, bio: 'Berlin collective · Label · DJ crew. House and techno from the Keinemusik family; Rampa, &ME, Adam Port and friends.', genre: 'House & techno', priority: 0, instagram_url: IG('keinemusik') },
  { id: 'a6', name: 'MRAK', slug: 'mrak', image_url: `${ARTISTS_LIST}/MRAK.webp`, bio: 'Producer · DJ. Tech house with punchy basslines and peak-time energy.', genre: 'Tech house', priority: 0, instagram_url: IG('mrak') },
  { id: 'a7', name: 'Massano', slug: 'massano', image_url: `${ARTISTS_LIST}/Massano.webp`, bio: 'Producer · DJ. Melodic techno with sweeping synths and driving rhythms; Afterlife and beyond.', genre: 'Melodic techno', priority: 0, instagram_url: IG('massanomusic') },
  { id: 'a8', name: 'Nicole Moudaber', slug: 'nicole-moudaber', image_url: `${ARTISTS_LIST}/Nicole_Moudaber.webp`, bio: 'Producer · DJ · MOOD Records founder. Techno powerhouse; In The Mood Radio host and Carl Cox’s Intec alumna.', genre: 'Techno', priority: 0, instagram_url: IG('nicolemoudaber') },
  { id: 'a9', name: "Sama' Abdulhadi", slug: 'sama-abdulhadi', image_url: `${ARTISTS_LIST}/Sama'-Abdulhadi.webp`, bio: 'Producer · DJ · Palestinian techno pioneer. Berlin-style techno from a Middle Eastern perspective; Boiler Room Ramallah and Union, Ramallah.', genre: 'Techno', priority: 0, instagram_url: IG('samaabdulhadiofficial') },
  { id: 'a10', name: 'Tia', slug: 'tia', image_url: `${ARTISTS_LIST}/Tia.webp`, bio: 'Producer · DJ. House music with soul and groove for clubs and festivals.', genre: 'House music', priority: 0, instagram_url: IG('tia_961') },
  { id: 'a11', name: 'Adriatique', slug: 'adriatique', image_url: `${ARTISTS_LIST}/adriatique.webp`, bio: 'Producer · DJ duo · Siamese label. Zurich-based melodic techno; grand emotions and drama on the dancefloor.', genre: 'Melodic techno', priority: 0, instagram_url: IG('adriatique') },
  { id: 'a12', name: 'Agents of Time', slug: 'agents-of-time', image_url: `${ARTISTS_LIST}/agentsOftime.webp`, bio: 'Producer · DJ duo. Italian melodic techno with cinematic builds and Afterlife-style depth.', genre: 'Melodic techno', priority: 0, instagram_url: IG('agentsoftime') },
  { id: 'a13', name: 'Ahmed Spins', slug: 'ahmed-spins', image_url: `${ARTISTS_LIST}/ahmed-spins.webp`, bio: 'Producer · DJ. Afro house with African rhythms and warm, infectious grooves.', genre: 'Afro house', priority: 0, instagram_url: IG('ahmedspins') },
  { id: 'a14', name: 'Allen Behlok', slug: 'allen-behlok', image_url: `${ARTISTS_LIST}/allen-behlok.webp`, bio: 'Producer · DJ. Tech house with tight production and dancefloor focus.', genre: 'Electronic music', priority: 0, instagram_url: IG('allenbehlok') },
  { id: 'a15', name: 'Âme', slug: 'ame', image_url: `${ARTISTS_LIST}/ame.webp`, bio: 'Producer · DJ · Innervisions co-founder. Deep house with vocals, emotion and grand arrangements; Kristian Beyer and Frank Wiedemann.', genre: 'Deep house', priority: 0, instagram_url: IG('ame_international') },
  { id: 'a17', name: 'Anyma', slug: 'anyma', image_url: `${ARTISTS_LIST}/anyma01.webp`, bio: 'Producer · Digital artist · Tale of Us’ Matteo Milleri. Melodic techno meets immersive visuals and the Genesys universe on Afterlife.', genre: 'Melodic techno', priority: 0, instagram_url: IG('anyma') },
  { id: 'a18', name: 'Aridi', slug: 'aridi', image_url: `${ARTISTS_LIST}/aridi.webp`, bio: 'Producer · DJ. House music with groove and character for the floor.', genre: 'House music', priority: 0, instagram_url: IG('aridi') },
  { id: 'a19', name: 'Artbat', slug: 'artbat', image_url: `${ARTISTS_LIST}/artbat.webp`, bio: 'Producer · DJ duo. Melodic house and techno with stadium-sized drops and emotional peaks.', genre: 'Melodic techno', priority: 0, instagram_url: IG('artbatmusic') },
  { id: 'a20', name: 'Bedouin', slug: 'bedouin', image_url: `${ARTISTS_LIST}/bedouin.webp`, bio: 'Producer · DJ duo. Melodic house with Middle Eastern textures and hypnotic, desert-inspired soundscapes.', genre: 'Melodic house', priority: 0, instagram_url: IG('bedouin_official') },
  { id: 'a21', name: 'Carl Cox', slug: 'carl-cox', image_url: `${ARTISTS_LIST}/carlcox.webp`, bio: 'Producer · DJ · Legend. Techno titan, Intec label boss and “three decks” innovator; 40+ years moving the world’s dancefloors.', genre: 'Techno', priority: 0, instagram_url: IG('carlcoxofficial') },
  { id: 'a22', name: 'Dash Berlin', slug: 'dash-berlin', image_url: `${ARTISTS_LIST}/dashberlin.webp`, bio: 'Producer · DJ · Live act. Trance and vocal anthem specialist; festival main stages and emotional peaks.', genre: 'Trance music', priority: 0, instagram_url: IG('dashberlin') },
  { id: 'a23', name: 'Dixon', slug: 'dixon', image_url: `${ARTISTS_LIST}/dixon.webp`, bio: 'Producer · DJ · Innervisions visionary. Four-time RA #1; deep house with vocals, drama and grand emotions from Berlin.', genre: 'Deep house', priority: 0, instagram_url: IG('dixon_') },
  { id: 'a24', name: 'Eli Atala', slug: 'eli-atala', image_url: `${ARTISTS_LIST}/eli-atala.webp`, bio: 'Producer · DJ. Tech house with driving bass and peak-time energy.', genre: 'Tech house', priority: 0, instagram_url: IG('eli_atala') },
  { id: 'a25', name: 'Francis Mercier', slug: 'francis-mercier', image_url: `${ARTISTS_LIST}/francis-mercier.webp`, bio: 'Producer · DJ. Afro house with organic percussion and soulful, sun-soaked grooves.', genre: 'Afro house', priority: 0, instagram_url: IG('francismercier') },
  { id: 'a26', name: 'Gordo', slug: 'gordo', image_url: `${ARTISTS_LIST}/gordo.webp`, bio: 'Producer · DJ. Tech house and crossover cuts; Dirtybird alum and festival heavyweight.', genre: 'Tech house', priority: 0, instagram_url: IG('gordoszn') },
  { id: 'a27', name: 'John Achkar', slug: 'john-achkar', image_url: `${ARTISTS_LIST}/john-achkar.webp?v=4`, bio: 'Producer · DJ · Live performer. Beirut-rooted electronic artist crafting melodic house and driving club grooves for regional dancefloors and festival lineups.', genre: 'Melodic house', priority: 0, instagram_url: IG('johnachkar') },
  { id: 'a28', name: 'HUGEL', slug: 'hugel', image_url: `${ARTISTS_LIST}/hugelThug01.webp`, bio: 'Producer · DJ. House with French flair, catchy hooks and festival-ready energy.', genre: 'Latin house', priority: 0, instagram_url: IG('hugel') },
  { id: 'a29', name: 'Innellea', slug: 'innellea', image_url: `${ARTISTS_LIST}/inellea.webp`, bio: 'Producer · DJ. Melodic techno with hypnotic patterns and Afterlife-style depth.', genre: 'Melodic techno', priority: 0, instagram_url: IG('innellea') },
  { id: 'a30', name: 'Jade', slug: 'jade', image_url: `${ARTISTS_LIST}/jade.webp`, bio: 'Producer · DJ. Melodic house with emotional builds and memorable hooks.', genre: 'Electronic music', priority: 0, instagram_url: IG('jademusic') },
  { id: 'a31', name: 'Nemr', slug: 'nemr', image_url: `${ARTISTS_LIST}/nemr.webp?v=4`, bio: 'Comedian · Performer · Storyteller. Lebanese stand-up icon known for fearless wit, cross-cultural tours and specials that pack venues from Beirut to diaspora capitals.', genre: 'Comedy', priority: 0, instagram_url: IG('nemrcomedy') },
  { id: 'a32', name: 'Jomnterry', slug: 'jomnterry', image_url: `${ARTISTS_LIST}/jomnterry.webp`, bio: 'Producer · DJ. Tech house with punchy kicks and driving arrangements.', genre: 'Breakbeat', priority: 0, instagram_url: IG('jomnterrymusic') },
  { id: 'a33', name: 'Loco Dice', slug: 'loco-dice', image_url: `${ARTISTS_LIST}/locodice.webp`, bio: 'Producer · DJ · Desolat founder. Minimal techno royalty; Ibiza residencies and raw, groove-led sets.', genre: 'Minimal techno', priority: 0, instagram_url: IG('locodice') },
  { id: 'a34', name: 'Luciano', slug: 'luciano', image_url: `${ARTISTS_LIST}/luciano.webp`, bio: 'Producer · DJ · Cadenza boss. Minimal and tech house pioneer; Chilean-Swiss sound that shaped Ibiza and beyond.', genre: 'Minimal techno', priority: 0, instagram_url: IG('magikluciano') },
  { id: 'a35', name: 'Maceo Plex', slug: 'maceo-plex', image_url: `${ARTISTS_LIST}/maceoplex.webp`, bio: 'Producer · DJ · Mosaic founder. Deep house, techno and electro from Eric Estornel; Pacha Ibiza and global stages.', genre: 'Techno', priority: 0, instagram_url: IG('maceoplex') },
  { id: 'a36', name: 'Madjam', slug: 'madjam', image_url: `${ARTISTS_LIST}/madjam.webp`, bio: 'Producer · DJ. House music with groove and dancefloor focus.', genre: 'House music', priority: 0, instagram_url: IG('djmadjam') },
  { id: 'a37', name: 'Marco Carola', slug: 'marco-carola', image_url: `${ARTISTS_LIST}/marcocarola.webp`, bio: 'Producer · DJ · Legend. Naples-born minimal techno icon; Music On Ibiza and decades of groove.', genre: 'Minimal techno', priority: 0, instagram_url: IG('marcocarola') },
  { id: 'a38', name: 'Mathame', slug: 'mathame', image_url: `${ARTISTS_LIST}/mathame.webp`, bio: 'Producer · DJ duo. Italian melodic techno brothers; Mount Etna to Afterlife with emotional, cinematic sound.', genre: 'Melodic techno', priority: 0, instagram_url: IG('mathame') },
  { id: 'a39', name: 'Max Vangeli', slug: 'max-vangeli', image_url: `${ARTISTS_LIST}/maxvangeli.webp`, bio: 'Producer · DJ. Progressive house and anthems; Size Records and festival main stages.', genre: 'Progressive house', priority: 0, instagram_url: IG('maxvangeli') },
  { id: 'a40', name: 'Mind Against', slug: 'mind-against', image_url: `${ARTISTS_LIST}/mind-against.webp`, bio: 'Producer · DJ duo. Italian melodic techno with techno, house and IDM shades; Afterlife and HABITAT.', genre: 'Melodic techno', priority: 0, instagram_url: IG('mindagainst') },
  { id: 'a41', name: 'Monolink', slug: 'monolink', image_url: `${ARTISTS_LIST}/monolink.webp`, bio: 'Producer · Singer · Live act. Berlin’s Steffen Linck; live guitar and vocals over hypnotic electronic beats—Amniotic to The Beauty Of It All.', genre: 'Indie electronic', priority: 0, instagram_url: IG('monolinkmusic') },
  { id: 'a42', name: 'Mont Rouge', slug: 'mont-rouge', image_url: `${ARTISTS_LIST}/mont-rouge.webp`, bio: 'Producer · DJ. Melodic techno with driving energy and emotional layers.', genre: 'Melodic techno', priority: 0, instagram_url: IG('montrouge.music') },
  { id: 'a43', name: 'Nic Merheb', slug: 'nic-merheb', image_url: `${ARTISTS_LIST}/nic-merheb.webp`, bio: 'Producer · DJ. Techno with driving kicks and underground attitude.', genre: 'Techno', priority: 0, instagram_url: IG('nicmerheb') },
  { id: 'a44', name: 'Peggy Gou', slug: 'peggy-gou', image_url: `${ARTISTS_LIST}/peggyGou01.webp`, bio: 'Producer · DJ · Gudu Records founder. House and disco from Seoul via Berlin; “Nanana,” Starry Night and Pleasure Gardens.', genre: 'House music', priority: 0, instagram_url: IG('peggygou_') },
  { id: 'a45', name: 'Rampa', slug: 'rampa', image_url: `${ARTISTS_LIST}/rampa.webp`, bio: 'Producer · DJ · Keinemusik · TEILE founder. Berlin melodic house; Keinemusik co-founder and hardware innovator.', genre: 'Melodic house', priority: 0, instagram_url: IG('rampa_keinemusik') },
  { id: 'a46', name: 'Rolbac', slug: 'rolbac', image_url: `${ARTISTS_LIST}/rolbac.webp`, bio: 'Producer · DJ. House music with groove and club-ready energy.', genre: 'House music', priority: 0, instagram_url: IG('rolbac') },
  { id: 'a47', name: 'Ronin', slug: 'ronin', image_url: `${ARTISTS_LIST}/ronin.webp`, bio: 'Producer · DJ. Techno with driving rhythms and dark, peak-time energy.', genre: 'Techno', priority: 0, instagram_url: IG('roninmusic') },
  { id: 'a48', name: 'Rony Seikaly', slug: 'rony-seikaly', image_url: `${ARTISTS_LIST}/ronyseikaly.webp`, bio: 'Producer · DJ · Former NBA star. House music from Miami; Ibiza residencies, Stride label and Beatport chart regular.', genre: 'House music', priority: 0, instagram_url: IG('ronyseikaly') },
  { id: 'a49', name: 'Seth Troxler', slug: 'seth-troxler', image_url: `${ARTISTS_LIST}/seth_troxler.webp`, bio: 'Producer · DJ · Taste-maker. House and techno with personality; Visionquest, Play It Say It and global residencies.', genre: 'House music', priority: 0, instagram_url: IG('stroxler') },
  { id: 'a50', name: 'Shimza', slug: 'shimza', image_url: `${ARTISTS_LIST}/shimza.webp`, bio: 'Producer · DJ · “Effect Master”. South African Afro-tech and house; One Man Show, Tembisa and connecting SA to the world.', genre: 'Afro house', priority: 0, instagram_url: IG('djshimza') },
  { id: 'a51', name: 'Shkoon', slug: 'shkoon', image_url: `${ARTISTS_LIST}/shkoon.webp`, bio: 'Producer · DJ duo. Melodic house with Middle Eastern and Mediterranean influences; organic and electronic fusion.', genre: 'Organic house', priority: 0, instagram_url: IG('shkoonmusic') },
  { id: 'a52', name: 'Steve Angello', slug: 'steve-angello', image_url: `${ARTISTS_LIST}/steve-angello.webp`, bio: 'Producer · DJ · Swedish House Mafia. Progressive house and stadium EDM; Size Records and arena headliner.', genre: 'Progressive house', priority: 0, instagram_url: IG('steveangello') },
  { id: 'a53', name: 'The Blaze', slug: 'the-blaze', image_url: `${ARTISTS_LIST}/theblaze.webp`, bio: 'Producer · Visual duo. Indie electronic with cinematic videos and emotional, song-led sound.', genre: 'Indie electronic', priority: 0, instagram_url: IG('theblaze') },
  { id: 'a54', name: 'Tiësto', slug: 'tiesto', image_url: `${ARTISTS_LIST}/tiesto01.webp`, bio: 'Producer · DJ · Icon. Trance turned EDM superstar; Las Vegas residencies, Olympics and 30M+ social following.', genre: 'EDM', priority: 0, instagram_url: IG('tiesto') },
  { id: 'a55', name: 'Trikk', slug: 'trikk', image_url: `${ARTISTS_LIST}/trikk.webp`, bio: 'Producer · DJ. House and techno from Portugal; Innervisions, Trikk/XON and refined dancefloor grooves.', genre: 'Melodic house', priority: 0, instagram_url: IG('trikk') },
  { id: 'a56', name: 'Whoisbibz', slug: 'whoisbibz', image_url: `${ARTISTS_LIST}/whoisbibz.webp`, bio: 'Producer · DJ. House music with groove and character for the floor.', genre: 'House music', priority: 0, instagram_url: IG('whoisbibz') },
  { id: 'a57', name: 'WhoMadeWho', slug: 'whomadewho', image_url: `${ARTISTS_LIST}/whomadewho.webp`, bio: 'Band · Live act. Danish indie electronic trio; vocals, guitars and danceable, festival-ready anthems.', genre: 'Indie electronic', priority: 0, instagram_url: IG('whomadewhoofficial') },
  { id: 'a58', name: 'Wooyork', slug: 'wooyork', image_url: `${ARTISTS_LIST}/wooyork.webp`, bio: 'Producer · DJ. Techno with driving energy and underground edge.', genre: 'Techno', priority: 0, instagram_url: IG('wooyork') },
  { id: 'a59', name: 'Ziad Ghosn', slug: 'ziad-ghosn', image_url: `${ARTISTS_LIST}/ziad-ghosn.webp`, bio: 'Producer · DJ. Techno from the Middle East; peak-time grooves and regional flair.', genre: 'Techno', priority: 0, instagram_url: IG('ziadghosn') },
  { id: 'a60', name: 'Adam', slug: 'adam', image_url: `${ARTISTS_LIST}/adam.webp`, bio: 'Singer · Performer. Romantic Arabic pop with warm vocals and heartfelt ballads.', genre: 'Arabic pop', priority: 0, instagram_url: IG('adamofficiallb') },
  { id: 'a61', name: 'Al Shami', slug: 'al-shami', image_url: `${ARTISTS_LIST}/alShami.webp`, bio: 'Singer · Songwriter. Arabic pop blending modern production with emotive Levantine melodies.', genre: 'Arabic pop', priority: 0, instagram_url: IG('alshami.music') },
  { id: 'a62', name: 'Amelie Lens', slug: 'amelie-lens', image_url: `${ARTISTS_LIST}/amelie-Lens.webp`, bio: 'Producer · DJ. Peak-time techno with hypnotic grooves and relentless warehouse energy.', genre: 'Techno', priority: 0, instagram_url: IG('amelie_lens') },
  { id: 'a63', name: 'Amr Diab', slug: 'amr-diab', image_url: `${ARTISTS_LIST}/amr-diab.webp`, bio: 'Singer · Songwriter. Arabic pop with Mediterranean rhythms and polished crossover hooks.', genre: 'Arabic pop', priority: 0, instagram_url: IG('amrdiab') },
  { id: 'a64', name: 'ANOTR', slug: 'anotr', image_url: `${ARTISTS_LIST}/Anotr.webp`, bio: 'Producer · DJ duo. House music with rolling grooves, funk touches and club-first energy.', genre: 'House music', priority: 0, instagram_url: IG('anotr.music') },
  { id: 'a65', name: 'Argy', slug: 'argy', image_url: `${ARTISTS_LIST}/argy.webp`, bio: 'Producer · DJ. Melodic techno with dark synths, tension and Afterlife-ready drive.', genre: 'Melodic techno', priority: 0, instagram_url: IG('argy') },
  { id: 'a66', name: 'Armin van Buuren', slug: 'armin-van-buuren', image_url: `${ARTISTS_LIST}/Armin-Van-Buuren.webp`, bio: 'Producer · DJ. Trance music with euphoric builds, big melodies and festival emotion.', genre: 'Trance music', priority: 0, instagram_url: IG('arminvanbuuren') },
  { id: 'a67', name: 'Black Coffee', slug: 'black-coffee', image_url: `${ARTISTS_LIST}/black-coffee.webp`, bio: 'Producer · DJ. Afro house with elegant percussion, soulful textures and deep global grooves.', genre: 'Afro house', priority: 0, instagram_url: IG('realblackcoffee') },
  { id: 'a68', name: 'BLOND:ISH', slug: 'blondish', image_url: `${ARTISTS_LIST}/BLONDISH.webp`, bio: 'Producer · DJ. Afro house with organic rhythms, sunlit melodies and playful club energy.', genre: 'Afro house', priority: 0, instagram_url: IG('blondish') },
  { id: 'a69', name: 'Boris Brejcha', slug: 'boris-brejcha', image_url: `${ARTISTS_LIST}/Boris-Brejcha.webp`, bio: 'Producer · DJ. Minimal techno with sharp grooves, high-tech precision and driving tension.', genre: 'Minimal techno', priority: 0, instagram_url: IG('borisbrejcha') },
  { id: 'a70', name: 'CamelPhat', slug: 'camelphat', image_url: `${ARTISTS_LIST}/camelphat.webp`, bio: 'Producer · DJ duo. House music with melodic drops, cinematic builds and crossover appeal.', genre: 'House music', priority: 0, instagram_url: IG('camelphatmusic') },
  { id: 'a71', name: 'Charlotte de Witte', slug: 'charlotte-de-witte', image_url: `${ARTISTS_LIST}/charlotte-de-witte.webp`, bio: 'Producer · DJ. Techno with pounding kicks, acid edges and peak-time intensity.', genre: 'Techno', priority: 0, instagram_url: IG('charlottedewittemusic') },
  { id: 'a72', name: 'Chris Avantgarde', slug: 'chris-avantgarde', image_url: `${ARTISTS_LIST}/Chris-Avantgarde.webp`, bio: 'Producer · DJ. Melodic techno with cinematic tension, dark synths and soaring payoffs.', genre: 'Melodic techno', priority: 0, instagram_url: IG('chrisavantgarde') },
  { id: 'a73', name: 'Chris Stussy', slug: 'chris-stussy', image_url: `${ARTISTS_LIST}/chris-stussy.webp`, bio: 'Producer · DJ. Minimal house with crisp drums, stripped grooves and understated swing.', genre: 'Minimal house', priority: 0, instagram_url: IG('chrisstussydj') },
  { id: 'a74', name: 'Colyn', slug: 'colyn', image_url: `${ARTISTS_LIST}/colyn.webp`, bio: 'Producer · DJ. Melodic techno with emotional builds, layered atmospheres and late-night drive.', genre: 'Melodic techno', priority: 0, instagram_url: IG('colynmusic') },
  { id: 'a75', name: 'Deborah de Luca', slug: 'deborah-de-luca', image_url: `${ARTISTS_LIST}/deborah-de-luca.webp`, bio: 'Producer · DJ. Techno with dark grooves, heavy momentum and uncompromising warehouse energy.', genre: 'Techno', priority: 0, instagram_url: IG('deborahdeluca') },
  { id: 'a76', name: 'Dennis Cruz', slug: 'dennis-cruz', image_url: `${ARTISTS_LIST}/Dennis-Cruz.webp`, bio: 'Producer · DJ. Tech house with rolling basslines, punchy drums and infectious groove.', genre: 'Tech house', priority: 0, instagram_url: IG('denniscruzdj') },
  { id: 'a77', name: 'Haifa Wehbe', slug: 'haifa-wehbe', image_url: `${ARTISTS_LIST}/haifa-wehbe.webp`, bio: 'Singer · Performer. Arabic pop with glossy production, bold charisma and dancefloor flair.', genre: 'Arabic pop', priority: 0, instagram_url: IG('haifawehbe') },
  { id: 'a78', name: 'Hot Since 82', slug: 'hot-since-82', image_url: `${ARTISTS_LIST}/hotSince82.webp`, bio: 'Producer · DJ. Deep house with warm grooves, subtle tension and marathon-set flow.', genre: 'Deep house', priority: 0, instagram_url: IG('hotsince82') },
  { id: 'a79', name: 'Jack Sleiman', slug: 'jack-sleiman', image_url: `${ARTISTS_LIST}/jack-sleiman.webp`, bio: 'DJ · Producer. Hip hop and mash-up sets with club energy and crossover flair.', genre: 'Hip hop', priority: 0, instagram_url: IG('jacksleiman') },
  { id: 'a80', name: 'Jamie Jones', slug: 'jamie-jones', image_url: `${ARTISTS_LIST}/jamie-Jones.webp`, bio: 'Producer · DJ. Tech house with playful grooves, punchy basslines and party-starting energy.', genre: 'Tech house', priority: 0, instagram_url: IG('jamiejonesmusic') },
  { id: 'a81', name: 'Jimi Jules', slug: 'jimi-jules', image_url: `${ARTISTS_LIST}/jimi-jules.webp`, bio: 'Producer · DJ. House music with left-field textures, groove and melodic depth.', genre: 'House music', priority: 0, instagram_url: IG('jimi_jules') },
  { id: 'a82', name: 'Joris Voorn', slug: 'joris-voorn', image_url: `${ARTISTS_LIST}/jorisVoorn.webp`, bio: 'Producer · DJ. Techno with melodic detail, driving rhythm and refined late-night energy.', genre: 'Techno', priority: 0, instagram_url: IG('jorisvoorn') },
  { id: 'a83', name: 'Joseph Capriati', slug: 'joseph-capriati', image_url: `${ARTISTS_LIST}/joseph-Capriato.webp`, bio: 'Producer · DJ. Techno with powerful drums, sleek tension and big-room momentum.', genre: 'Techno', priority: 0, instagram_url: IG('josephcapriati') },
  { id: 'a84', name: 'Kevin de Vries', slug: 'kevin-de-vries', image_url: `${ARTISTS_LIST}/kevinDeVries.webp`, bio: 'Producer · DJ. Melodic techno with dark emotion, cinematic synths and festival drive.', genre: 'Melodic techno', priority: 0, instagram_url: IG('kevindevriesmusic') },
  { id: 'a85', name: 'Kölsch', slug: 'kolsch', image_url: `${ARTISTS_LIST}/Kölsch.webp`, bio: 'Producer · DJ. Melodic techno with uplifting chords, emotional hooks and polished detail.', genre: 'Melodic techno', priority: 0, instagram_url: IG('kolschofficial') },
  { id: 'a86', name: 'Lost Frequencies', slug: 'lost-frequencies', image_url: `${ARTISTS_LIST}/Lost-Frequencies.webp`, bio: 'Producer · DJ. Dance pop with radio-ready hooks, bright melodies and festival warmth.', genre: 'Dance pop', priority: 0, instagram_url: IG('lostfrequencies') },
  { id: 'a87', name: 'Maya Diab', slug: 'maya-diab', image_url: `${ARTISTS_LIST}/maya-diab.webp`, bio: 'Singer · Performer. Arabic pop with glossy production, confident vocals and modern flair.', genre: 'Arabic pop', priority: 0, instagram_url: IG('mayadiab') },
  { id: 'a88', name: 'Myriam Fares', slug: 'myriam-fares', image_url: `${ARTISTS_LIST}/myriamFares.webp`, bio: 'Singer · Performer. Arabic pop with dance rhythms, theatrical energy and bold stage presence.', genre: 'Arabic pop', priority: 0, instagram_url: IG('myriamfares') },
  { id: 'a89', name: 'Nancy Ajram', slug: 'nancy-ajram', image_url: `${ARTISTS_LIST}/nancy-ajram.webp`, bio: 'Singer · Performer. Arabic pop with catchy hooks, polished melodies and wide crossover appeal.', genre: 'Arabic pop', priority: 0, instagram_url: IG('nancyajram') },
  { id: 'a90', name: 'Orhan', slug: 'orhan', image_url: `${ARTISTS_LIST}/orhan.webp`, bio: 'Producer · DJ. Deep house with eastern melodies, organic textures and smooth club grooves.', genre: 'Deep house', priority: 0, instagram_url: IG('mahmutorhan') },
  { id: 'a91', name: 'PAWSA', slug: 'pawsa', image_url: `${ARTISTS_LIST}/pawsa.webp`, bio: 'Producer · DJ. Tech house with chunky basslines, minimal hooks and relentless floor energy.', genre: 'Tech house', priority: 0, instagram_url: IG('pawsaofficial') },
  { id: 'a92', name: 'Ragheb Alama', slug: 'ragheb-alama', image_url: `${ARTISTS_LIST}/Ragheb-Alama.webp`, bio: 'Singer · Performer. Arabic pop with classic melodies, polished production and romantic warmth.', genre: 'Arabic pop', priority: 0, instagram_url: IG('raghebalama') },
  { id: 'a93', name: 'RÜFÜS DU SOL', slug: 'rufus-du-sol', image_url: `${ARTISTS_LIST}/RÜFÜS-DU-SOL.webp`, bio: 'Band · Live act. Indie electronic with emotive vocals, atmospheric builds and festival-ready catharsis.', genre: 'Indie electronic', priority: 0, instagram_url: IG('rufusdusol') },
  { id: 'a94', name: 'Saint Levant', slug: 'saint-levant', image_url: `${ARTISTS_LIST}/saint-levant.webp`, bio: 'Singer · Rapper. Alternative R&B blending Arabic lyricism, rap and smooth modern production.', genre: 'Alternative R&B', priority: 0, instagram_url: IG('saintlevant') },
  { id: 'a95', name: 'Sherine', slug: 'sherine', image_url: `${ARTISTS_LIST}/sherine.webp`, bio: 'Singer · Performer. Arabic pop with emotional ballads, powerful vocals and mainstream appeal.', genre: 'Arabic pop', priority: 0, instagram_url: IG('sherineibrahimm') },
  { id: 'a96', name: 'Solomun', slug: 'solomun', image_url: `${ARTISTS_LIST}/solomun.webp`, bio: 'Producer · DJ. Deep house with moody grooves, emotional builds and long-form club tension.', genre: 'Deep house', priority: 0, instagram_url: IG('solomun') },
  { id: 'a97', name: 'Stephan Jolk', slug: 'stephan-jolk', image_url: `${ARTISTS_LIST}/stephan-jolk.webp`, bio: 'Producer · DJ. Melodic techno with euphoric synths, tension and dramatic late-night flow.', genre: 'Melodic techno', priority: 0, instagram_url: IG('stephanjolk') },
  { id: 'a98', name: 'Swedish House Mafia', slug: 'swedish-house-mafia', image_url: `${ARTISTS_LIST}/Swedish_House_Mafia.webp`, bio: 'Producer · DJ trio. Progressive house with huge melodies, arena-sized drops and festival drama.', genre: 'Progressive house', priority: 0, instagram_url: IG('swedishhousemafia') },
  { id: 'a99', name: 'Tamer Hosny', slug: 'tamer-hosny', image_url: `${ARTISTS_LIST}/tamer-hosny.webp`, bio: 'Singer · Performer. Arabic pop with romantic hooks, polished production and mainstream appeal.', genre: 'Arabic pop', priority: 0, instagram_url: IG('tamerhosny') },
  { id: 'a100', name: 'Vintage Culture', slug: 'vintage-culture', image_url: `${ARTISTS_LIST}/Vintage-Culture.webp`, bio: 'Producer · DJ. House music with catchy grooves, festival energy and crossover warmth.', genre: 'House music', priority: 0, instagram_url: IG('vintageculture') },
  { id: 'a101', name: 'Wael Kfoury', slug: 'wael-kfoury', image_url: `${ARTISTS_LIST}/wael-kfoury.webp`, bio: 'Singer · Performer. Arabic pop with romantic ballads and rich, emotive vocals.', genre: 'Arabic pop', priority: 0, instagram_url: IG('waelkfouury') },
];

// /artists page order: priority ASC (1 = top). Matches curated list Tiësto → … → &ME.
const ARTISTS_DISPLAY_ORDER = [
  'a54', 'a17', 'a77', 'a3', 'a28', 'a67', 'a69', 'a63', 'a97', 'a11',
  'a79', 'a92', 'a101', 'a94', 'a30', 'a87', 'a93', 'a31', 'a90', 'a91',
  'a37', 'a27', 'a99', 'a88', 'a81', 'a83', 'a61', 'a80', 'a38', 'a25',
  'a84', 'a78', 'a72', 'a96', 'a60', 'a44', 'a98', 'a68', 'a66', 'a65',
  'a73', 'a45', 'a5', 'a85', 'a35', 'a48', 'a29', 'a46', 'a89', 'a64',
  'a82', 'a62', 'a71', 'a76', 'a74', 'a100', 'a57', 'a56', 'a55', 'a58',
  'a12', 'a6', 'a7', 'a14', 'a18', 'a21', 'a53', 'a8', 'a10', 'a15',
  'a95', 'a4', 'a41', 'a51', 'a59', 'a43', 'a50', 'a47', 'a49', 'a20',
  'a9', 'a13', 'a39', 'a40', 'a36', 'a86', 'a19', 'a42', 'a34', 'a24',
  'a2', 'a75', 'a33', 'a32', 'a22', 'a70', 'a52', 'a26', 'a23', 'a1',
];
const _artistPriorityById = Object.fromEntries(ARTISTS_DISPLAY_ORDER.map((id, idx) => [id, idx + 1]));
for (const a of SEED_ARTISTS) {
  a.priority = _artistPriorityById[a.id] ?? 999;
}

const SEED_EVENTS = [
  {
    id: '1',
    title: 'Summer Music Festival 2025',
    description:
      'Join us for an unforgettable evening of music under the city skyline, featuring top artists from around the world. Gates open at 6pm with food trucks, craft vendors, and a silent disco warm-up before the main stage goes live at sunset. We have curated two stages—one for live bands and one for DJs—so you can wander between energy and atmosphere all night. VIP includes a raised viewing deck, express bar lanes, and a meet-and-greet lottery for select performers. General admission is standing room closest to the stage; arrive early for the best sightlines. This is a rain-or-shine outdoor event: ponchos will be on sale at merch, and covered lounge areas are marked on the site map. Accessibility services include reserved viewing, companion tickets, and step-free routes from every entrance. Bags are subject to search; small clear bags are encouraged. Children under twelve are welcome with a guardian; ear protection is recommended. After the headliner, stay for the late-night wind-down set and a fireworks finale over the reservoir. Photography is allowed for personal use; professional rigs need a media pass. Parking is limited—public transit and rideshare drop-off on the east side are strongly recommended. See you in the park.',
    image: heroEventImage(1),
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
    description:
      'Annual tech conference bringing together founders, engineers, and product leaders for two packed days of keynotes, workshops, and hallway conversations. Day one focuses on infrastructure at scale and pragmatic AI adoption; day two doubles down on design systems, security culture, and shipping velocity without burning out teams. Every ticket includes breakfast, lunch, and access to the evening mixer with lightning talks. Hands-on labs seat fifty per session—reserve your slot in the attendee app after checkout. Sponsors will run demo pods on the expo floor; bring a portable charger. Code of conduct is strictly enforced so everyone can learn comfortably. Dress is business-casual; layers recommended for aggressively air-conditioned ballrooms. Wi-Fi is enterprise-grade but please avoid large downloads during sessions. Keynotes are live-captioned and recordings unlock thirty days after the event for all pass holders. Whether you are hiring, pivoting, or leveling up your stack, you will leave with a notebook full of decisions—not just buzzwords.',
    image: heroEventImage(2),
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
    image: heroEventImage(3),
    date: '2025-06-10 19:00:00',
    venue: 'Zaitunay Bay',
    city: 'Beirut, Lebanon',
    organizer: 'Jazz Masters',
    category: 'concerts',
    starting_price: 45,
    ticket_types: JSON.stringify([{ id: '1', name: 'Standard', price: 45, available: 80, capacity: 100 }]),
  },
  {
    id: '4',
    title: 'Anyma Live',
    description:
      'Step into a full-spectrum electronic music experience where sound, light, and narrative merge into one continuous journey. The show opens with a slow-build ambient corridor—think mirrored haze and low sub pressure—before the room locks into driving melodic techno peaks and vocal textures that feel almost cinematic. Visuals are synced frame-accurate to the set; strobe and intense motion sequences appear in the second half, so take breaks at the mezzanine bar if you need a softer sightline. The warehouse is climate-controlled but body heat stacks fast on the floor; hydration stations are free all night. Coat check closes ninety minutes after the last record. Merch drops are limited; one item per person on the signed poster run. Earplugs are complimentary at every bar. This is an 18+ event; government ID required. Re-entry is allowed until midnight with a wristband scan. Respect the space, look out for each other, and let the night stretch long after the kick drum fades.',
    image: heroEventImage(4),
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
    image: heroEventImage(5),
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
    description:
      'Open-air electronic music festival stretching from golden hour past midnight along the riverfront. We programmed three floating dance floors connected by lantern paths—house on the pier, techno in the meadow, and breaks-plus-downtempo in the birch grove for when you need to reset your ears. Food is global street style with plenty of vegetarian and gluten-free options; cashless wristbands work at every vendor. Lockers are near the north gate; bring your own padlock or rent one on site. The family chill zone runs until 10pm with lower volume and picnic blankets. Bike valet is free; car parking is paid and fills by 5pm. Weather policy: if lightning enters the radius we pause music and shelter everyone under the grandstands—updates go out on the official app. Artists are listed in set-time order; surprise back-to-backs are not announced in advance. Leave no trace: compost, recycle, and pack out what you pack in. Sunrise acoustic set is optional but legendary if you can still stand.',
    image: heroEventImage(1),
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
    description:
      'Three-day jazz and soul celebration across Grant Park with rotating main-stage headliners, intimate tent sessions, and late-night jam circles that spill onto the lawn. Friday skews classic hard bop and organ trio energy; Saturday leans soul-funk fusion with horn sections that could peel paint; Sunday winds down with ballads, spoken-word interludes, and a gospel brunch finale. Lawn seating is BYO blanket; low-profile chairs allowed only in marked rows. Coolers are permitted with factory-sealed water and snacks—no glass, no hard liquor. Kids twelve and under are free on Sunday with a paying adult. Instrument petting zoo and youth workshops run Saturday morning. Merch tent accepts cards only. Rain plan moves acoustic sets into the pavilion while electric acts compress schedule—follow SMS alerts. Volunteers get a tee and a meal voucher; sign up on the community page. However you like your swing, your shuffle, or your slow burn, there is a pocket of shade and a groove waiting for you.',
    image: heroEventImage(2),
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
    await query(CREATE_BUYER_USERS);
    console.log('Buyer users table ready.');
    await query(CREATE_BUYER_SESSIONS);
    console.log('Buyer sessions table ready.');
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
         ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description), image = VALUES(image), date = VALUES(date), venue = VALUES(venue), city = VALUES(city), organizer = VALUES(organizer), category = VALUES(category), starting_price = VALUES(starting_price), ticket_types = VALUES(ticket_types)`,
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
    const DEMO_EMAIL = 'demo@tazaker.com';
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
