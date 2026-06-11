import mysql from 'mysql2/promise';

// Use env vars when set (e.g. production); otherwise fallback to dev defaults.
// To make artist data (bio, instagram, image path) reflect on your domain, run: npm run seed
// on the server that hosts the API, with env pointing to that environment's database.
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'tazaker_app',
  password: process.env.DB_PASSWORD || 'Goodies9',
  database: process.env.DB_NAME || 'tazaker_dev',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // DECIMAL columns (buyer_orders totals, venue lat/lng) come back as numbers, not strings.
  decimalNumbers: true,
};

let pool = null;

export async function getPool() {
  if (!pool) {
    pool = mysql.createPool(DB_CONFIG);
  }
  return pool;
}

export async function query(sql, params = []) {
  const p = await getPool();
  const [rows] = await p.execute(sql, params);
  return rows;
}
