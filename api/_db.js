const { neon } = require('@neondatabase/serverless');

function getSql() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) {
    const error = new Error('Database is not configured. Connect Neon or add DATABASE_URL in Vercel.');
    error.statusCode = 503;
    throw error;
  }
  return neon(connectionString);
}

async function ensureSchema(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS healing_voices_attendees (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      participant_number BIGINT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      consent_given BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  // Preserve existing attendee numbers, then make the permanent number unique.
  await sql`ALTER TABLE healing_voices_attendees ADD COLUMN IF NOT EXISTS participant_number BIGINT`;
  await sql`UPDATE healing_voices_attendees SET participant_number = id WHERE participant_number IS NULL`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS healing_voices_attendees_participant_number_idx ON healing_voices_attendees (participant_number)`;
  await sql`CREATE TABLE IF NOT EXISTS healing_voices_settings (setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL)`;
  await sql`INSERT INTO healing_voices_settings (setting_key, setting_value) VALUES ('registration_open', 'true') ON CONFLICT (setting_key) DO NOTHING`;
}

function participantNumber(id) {
  return String(id).padStart(2, '0');
}

function adminAuthorized(req) {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured) return false;
  const header = req.headers.authorization || '';
  if (!header.startsWith('Basic ')) return false;
  let credentials;
  try {
    credentials = Buffer.from(header.slice(6), 'base64').toString('utf8');
  } catch (_) {
    return false;
  }
  const separator = credentials.indexOf(':');
  if (separator < 0 || credentials.slice(0, separator) !== 'admin') return false;
  const supplied = Buffer.from(credentials.slice(separator + 1));
  const expected = Buffer.from(configured);
  return supplied.length === expected.length && require('node:crypto').timingSafeEqual(supplied, expected);
}

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

module.exports = { getSql, ensureSchema, participantNumber, adminAuthorized, json };
