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
    $statement = $pdo->prepare('INSERT INTO attendees (full_name, email, phone, consent_given) VALUES (:name, :email, :phone, 1)');
    $statement->execute(['name' => $name, 'email' => $email, 'phone' => $phone]);
    $number = participant_number((int)$pdo->lastInsertId());
    $notificationSent = send_registration_email(['name' => $name, 'email' => $email, 'phone' => $phone, 'number' => $number]);
    respond(201, ['success' => true, 'notificationSent' => $notificationSent, 'attendee' => ['number' => $number, 'name' => $name]]);
} catch (Throwable $error) {
    error_log('Healing Voices local registration failed: ' . $error->getMessage());
    respond(500, ['error' => 'We could not save your registration. Please try again.']);
}
