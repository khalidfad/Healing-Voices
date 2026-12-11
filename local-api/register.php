<?php
require_once __DIR__ . '/common.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(405, ['error' => 'Method not allowed.']);
$body = json_decode(file_get_contents('php://input'), true) ?: [];
if (!empty($body['_honey'])) respond(400, ['error' => 'Registration could not be accepted.']);
$name = trim((string)($body['name'] ?? ''));
$email = strtolower(trim((string)($body['email'] ?? '')));
$phone = trim((string)($body['phone'] ?? ''));
$consent = ($body['consent'] ?? '') === 'yes';
if (mb_strlen($name) < 2 || mb_strlen($name) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254 || strlen($phone) < 6 || strlen($phone) > 40 || !$consent) {
    respond(400, ['error' => 'Please provide a valid name, email, phone number, and consent.']);
}
try {
    $pdo = database($config);
    $registrationOpen = $pdo->query("SELECT setting_value FROM settings WHERE setting_key = 'registration_open'")->fetchColumn();
    if ($registrationOpen !== 'true') respond(403, ['error' => 'Registration is limited for now and we can’t accept registrations at the moment. Please check back soon.', 'registrationOpen' => false]);
    $lock = $pdo->query("SELECT GET_LOCK('healing_voices_participant_number', 10)")->fetchColumn();
    if ((int)$lock !== 1) respond(503, ['error' => 'Registration is busy. Please try again.']);
    try {
        $duplicate = $pdo->prepare('SELECT 1 FROM attendees WHERE LOWER(email) = :email LIMIT 1');
        $duplicate->execute(['email' => $email]);
        if ($duplicate->fetchColumn()) respond(409, ['error' => 'This email is already registered. Please use a different email address or contact the organisers if you need help.']);

        $expected = 1;
        foreach ($pdo->query('SELECT participant_number FROM attendees ORDER BY participant_number ASC') as $row) {
            $current = (int)$row['participant_number'];
            if ($current > $expected) break;
            if ($current === $expected) $expected++;
        }
        $statement = $pdo->prepare('INSERT INTO attendees (participant_number, full_name, email, phone, consent_given) VALUES (:number, :name, :email, :phone, 1)');
        $statement->execute(['number' => $expected, 'name' => $name, 'email' => $email, 'phone' => $phone]);
        $number = participant_number($expected);
    } finally {
        $pdo->query("SELECT RELEASE_LOCK('healing_voices_participant_number')");
    }
    $notificationSent = send_registration_email(['name' => $name, 'email' => $email, 'phone' => $phone, 'number' => $number]);
    respond(201, ['success' => true, 'notificationSent' => $notificationSent, 'attendee' => ['number' => $number, 'name' => $name]]);
} catch (Throwable $error) {
    error_log('Healing Voices local registration failed: ' . $error->getMessage());
    respond(500, ['error' => 'We could not save your registration. Please try again.']);
}
