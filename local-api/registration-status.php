<?php
require_once __DIR__ . '/common.php';
$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) respond(405, ['error' => 'Method not allowed.']);
if ($method === 'POST') require_admin($config);
try {
    $pdo = database($config);
    if ($method === 'POST') {
        $body = json_decode(file_get_contents('php://input'), true) ?: [];
        if (!is_bool($body['open'] ?? null)) respond(400, ['error' => 'Choose whether registration should be open or paused.']);
        $update = $pdo->prepare("UPDATE settings SET setting_value = :value WHERE setting_key = 'registration_open'");
        $update->execute(['value' => $body['open'] ? 'true' : 'false']);
    }
    $open = $pdo->query("SELECT setting_value FROM settings WHERE setting_key = 'registration_open'")->fetchColumn() === 'true';
    respond(200, ['open' => $open]);
} catch (Throwable $error) {
    error_log('Healing Voices local registration status failed: ' . $error->getMessage());
    respond(500, ['error' => 'Could not update registration status.']);
}
