const { getSql, ensureSchema, adminAuthorized, json } = require('./_db');

module.exports = async function registrationStatus(req, res) {
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { error: 'Method not allowed.' });
  }
  if (req.method === 'POST') {
    if (!process.env.ADMIN_PASSWORD) return json(res, 503, { error: 'Admin access is not configured. Add ADMIN_PASSWORD in Vercel.' });
    if (!adminAuthorized(req)) return json(res, 401, { error: 'Incorrect admin password.' });
  }
  try {
    const sql = getSql();
    await ensureSchema(sql);
    if (req.method === 'POST') {
      if (typeof req.body?.open !== 'boolean') return json(res, 400, { error: 'Choose whether registration should be open or paused.' });
      await sql`UPDATE healing_voices_settings SET setting_value = ${String(req.body.open)} WHERE setting_key = 'registration_open'`;
    }
    const [setting] = await sql`SELECT setting_value FROM healing_voices_settings WHERE setting_key = 'registration_open'`;
    return json(res, 200, { open: setting?.setting_value === 'true' });
  } catch (error) {
    console.error('Registration status failed:', error.message);
    return json(res, error.statusCode || 500, { error: error.statusCode ? error.message : 'Could not update registration status.' });
  }
};
