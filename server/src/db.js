import mysql from 'mysql2/promise';

// Dev database connection (hardcoded for test - do not use in production)
const DB_CONFIG = {
  host: 'localhost',
  port: 3306,
  user: 'tazaker_app',
  password: 'Goodies9',
  database: 'tazaker_dev',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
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
