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
      const requestUrl = new URL(req.url, 'https://healing-voices.invalid');
      const attendeeId = requestUrl.searchParams.get('id');
      if (attendeeId !== null) {
        if (!/^\d+$/.test(attendeeId) || BigInt(attendeeId) < 1n) {
          return json(res, 400, { error: 'A valid attendee ID is required.' });
        }
        const deleted = await sql`
          DELETE FROM healing_voices_attendees
          WHERE id = ${attendeeId}
          RETURNING id::text AS id
        `;
        if (!deleted.length) return json(res, 404, { error: 'This attendee was not found. Refresh the list and try again.' });
        return json(res, 200, { success: true, id: deleted[0].id });
      }
      await sql`TRUNCATE TABLE healing_voices_attendees RESTART IDENTITY`;
      return json(res, 200, { success: true, count: 0 });
    }

    const rows = await sql`
      SELECT id::text AS id, participant_number::text AS participant_number, full_name, email, phone, consent_given, created_at
      FROM healing_voices_attendees
      ORDER BY id ASC
    `;
    const records = rows.map(row => ({
      id: row.id,
      number: participantNumber(row.participant_number),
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
