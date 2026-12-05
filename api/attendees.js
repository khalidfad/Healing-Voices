const { getSql, ensureSchema, participantNumber, adminAuthorized, json } = require('./_db');

module.exports = async function attendees(req, res) {
  if (!['GET', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, DELETE');
    return json(res, 405, { error: 'Method not allowed.' });
  }
  if (!process.env.ADMIN_PASSWORD) return json(res, 503, { error: 'Admin access is not configured. Add ADMIN_PASSWORD in Vercel.' });
  if (!adminAuthorized(req)) return json(res, 401, { error: 'Incorrect admin password.' });

  try {
    const sql = getSql();
    await ensureSchema(sql);
    if (req.method === 'DELETE') {
      await sql`TRUNCATE TABLE healing_voices_attendees RESTART IDENTITY`;
      return json(res, 200, { success: true, count: 0 });
    }

    const rows = await sql`
      SELECT id::text AS id, full_name, email, phone, consent_given, created_at
      FROM healing_voices_attendees
      ORDER BY id ASC
    `;
    const records = rows.map(row => ({
      number: participantNumber(row.id),
      name: row.full_name,
      email: row.email,
      phone: row.phone,
      registeredAt: row.created_at,
      consentGiven: row.consent_given,
    }));
    return json(res, 200, { attendees: records, count: records.length });
  } catch (error) {
    console.error('Attendee list failed:', error.message);
    return json(res, error.statusCode || 500, { error: error.statusCode ? error.message : 'Could not load the attendee list.' });
  }
};
