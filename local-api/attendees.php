<?php
require_once __DIR__ . '/common.php';
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'DELETE'], true)) respond(405, ['error' => 'Method not allowed.']);
require_admin($config);
try {
    $pdo = database($config);
    if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
        if (array_key_exists('id', $_GET)) {
            $attendeeId = filter_var($_GET['id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            if ($attendeeId === false) respond(400, ['error' => 'A valid attendee ID is required.']);
            $delete = $pdo->prepare('DELETE FROM attendees WHERE id = :id');
            $delete->execute(['id' => $attendeeId]);
            if ($delete->rowCount() === 0) respond(404, ['error' => 'This attendee was not found. Refresh the list and try again.']);
            respond(200, ['success' => true, 'id' => $attendeeId]);
        }
        $pdo->exec('TRUNCATE TABLE attendees');
        respond(200, ['success' => true, 'count' => 0]);
    }
    $rows = $pdo->query('SELECT id, participant_number, full_name, email, phone, consent_given, registered_at FROM attendees ORDER BY participant_number ASC')->fetchAll();
    $attendees = array_map(static function (array $row): array {
        return [
            'id' => (string)$row['id'],
            'number' => participant_number((int)$row['participant_number']),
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
