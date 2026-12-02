<?php
require_once __DIR__ . '/common.php';
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'DELETE'], true)) respond(405, ['error' => 'Method not allowed.']);
require_admin($config);
try {
    $pdo = database($config);
    if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
        $pdo->exec('TRUNCATE TABLE attendees');
        respond(200, ['success' => true, 'count' => 0]);
    }
    $rows = $pdo->query('SELECT id, full_name, email, phone, consent_given, registered_at FROM attendees ORDER BY id ASC')->fetchAll();
    $attendees = array_map(static function (array $row): array {
        return [
            'number' => participant_number((int)$row['id']),
            'name' => $row['full_name'],
            'email' => $row['email'],
            'phone' => $row['phone'],
            'registeredAt' => date(DATE_ATOM, strtotime($row['registered_at'])),
            'consentGiven' => (bool)$row['consent_given'],
        ];
    }, $rows);
    respond(200, ['attendees' => $attendees, 'count' => count($attendees)]);
} catch (Throwable $error) {
    error_log('Healing Voices local attendee list failed: ' . $error->getMessage());
    respond(500, ['error' => 'Could not load the attendee list.']);
}
