const { getSql, ensureSchema, participantNumber, json } = require('./_db');

module.exports = async function register(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Method not allowed.' });
  }

  const body = req.body || {};
  if (body._honey) return json(res, 400, { error: 'Registration could not be accepted.' });
  const name = String(body.name || body['Full name'] || '').trim();
  const email = String(body.email || body.Email || '').trim().toLowerCase();
  const phone = String(body.phone || body.Phone || '').trim();
  const consent = body.consent === 'yes' || body.consent === true || body.consent === 'on';

  if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || phone.length < 6 || phone.length > 40 || !consent) {
    return json(res, 400, { error: 'Please provide a valid name, email, phone number, and consent.' });
  }

  try {
    const sql = getSql();
    await ensureSchema(sql);
    const [registrationSetting] = await sql`SELECT setting_value FROM healing_voices_settings WHERE setting_key = 'registration_open'`;
    if (registrationSetting?.setting_value !== 'true') {
      return json(res, 403, { error: 'Registration is limited for now and we can’t accept registrations at the moment. Please check back soon.', registrationOpen: false });
    }
    // Serialize registrations so duplicate emails and participant number allocation cannot race.
    const [attendee] = await sql`
      WITH registration_lock AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(72194026)
      ),
      next_number AS MATERIALIZED (
        SELECT MIN(candidate)::bigint AS participant_number
        FROM registration_lock,
          generate_series(
            1,
            COALESCE((SELECT MAX(participant_number) + 1 FROM healing_voices_attendees), 1)
          ) AS candidates(candidate)
        WHERE NOT EXISTS (
          SELECT 1 FROM healing_voices_attendees existing
          WHERE existing.participant_number = candidate
        )
      ),
      new_attendee AS (
        INSERT INTO healing_voices_attendees (participant_number, full_name, email, phone, consent_given)
        SELECT next_number.participant_number, ${name}, ${email}, ${phone}, TRUE
        FROM next_number
        WHERE NOT EXISTS (
          SELECT 1
          FROM healing_voices_attendees
          WHERE LOWER(email) = ${email}
        )
        RETURNING id::text AS id, participant_number::text AS participant_number, full_name, email, phone, created_at
      )
      SELECT * FROM new_attendee
    `;
    if (!attendee) {
      return json(res, 409, { error: 'This email is already registered. Please use a different email address or contact the organisers if you need help.' });
    }
    const number = participantNumber(attendee.participant_number);

    // Keep the existing email notification behavior, but do not undo a saved RSVP
    // if the notification provider is temporarily unavailable.
    let notificationSent = false;
    try {
      const notification = await fetch('https://formsubmit.co/ajax/fadelemichael2@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: 'New Healing Voices 2.0 - 2026 registration',
          _cc: 'olaideolaitan57@gmail.com',
          _template: 'table',
          Name: name,
          Email: email,
          Phone: phone,
          'Participant number': number,
          'Registered at': new Date(attendee.created_at).toISOString(),
        }),
      });
      const result = await notification.json();
      notificationSent = notification.ok && result.success !== false && result.success !== 'false';
    } catch (_) {
      notificationSent = false;
    }

    return json(res, 201, {
      success: true,
      notificationSent,
      attendee: { id: attendee.id, number, name: attendee.full_name },
    });
  } catch (error) {
    console.error('Registration failed:', error.message);
    return json(res, error.statusCode || 500, { error: error.statusCode ? error.message : 'We could not save your registration. Please try again.' });
  }
};
