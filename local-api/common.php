<?php
$configFile = __DIR__ . '/config.php';
if (!is_file($configFile)) {
    respond(503, ['error' => 'Copy local-api/config.example.php to config.php and set the local admin password.']);
}
$config = require $configFile;

function respond(int $status, array $data): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function database(array $config): PDO
{
    try {
        $databaseName = (string)($config['db_name'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_]+$/', $databaseName)) {
            throw new RuntimeException('Invalid local database name.');
        }
        $server = new PDO(
            'mysql:host=' . $config['db_host'] . ';charset=utf8mb4',
            $config['db_user'],
            $config['db_password'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
        );
        $server->exec("CREATE DATABASE IF NOT EXISTS `{$databaseName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $pdo = new PDO(
            'mysql:host=' . $config['db_host'] . ';dbname=' . $databaseName . ';charset=utf8mb4',
            $config['db_user'],
            $config['db_password'],
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
        );
        $pdo->exec("CREATE TABLE IF NOT EXISTS attendees (
            id INT UNSIGNED NOT NULL AUTO_INCREMENT,
            participant_number INT UNSIGNED NULL,
            full_name VARCHAR(100) NOT NULL,
            email VARCHAR(254) NOT NULL,
            phone VARCHAR(40) NOT NULL,
            consent_given TINYINT(1) NOT NULL DEFAULT 1,
            registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id)
        ) ENGINE=InnoDB AUTO_INCREMENT=1");
        $numberColumn = $pdo->query("SHOW COLUMNS FROM attendees LIKE 'participant_number'")->fetch();
        if (!$numberColumn) {
            $pdo->exec('ALTER TABLE attendees ADD COLUMN participant_number INT UNSIGNED NULL AFTER id');
        }
        $pdo->exec('UPDATE attendees SET participant_number = id WHERE participant_number IS NULL');
        $pdo->exec("CREATE TABLE IF NOT EXISTS settings (setting_key VARCHAR(64) PRIMARY KEY, setting_value VARCHAR(16) NOT NULL) ENGINE=InnoDB");
        $pdo->exec("INSERT INTO settings (setting_key, setting_value) VALUES ('registration_open', 'true') ON DUPLICATE KEY UPDATE setting_key = VALUES(setting_key)");
        $numberIndex = $pdo->query("SHOW INDEX FROM attendees WHERE Key_name = 'participant_number_unique'")->fetch();
        if (!$numberIndex) {
            $pdo->exec('ALTER TABLE attendees ADD UNIQUE KEY participant_number_unique (participant_number)');
        }
        return $pdo;
    } catch (Throwable $error) {
        respond(503, ['error' => 'Local database unavailable. Start MySQL in XAMPP.']);
    }
}

function require_admin(array $config): void
{
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $authorization = $headers['Authorization'] ?? $headers['authorization'] ?? ($_SERVER['HTTP_AUTHORIZATION'] ?? '');
    if (!str_starts_with($authorization, 'Basic ')) {
        respond(401, ['error' => 'Enter the admin password configured in local-api/config.php.']);
    }
    $decoded = base64_decode(substr($authorization, 6), true);
    if ($decoded === false || !str_starts_with($decoded, 'admin:')) {
        respond(401, ['error' => 'Incorrect admin password.']);
    }
    $provided = substr($decoded, 6);
    if (empty($config['admin_password']) || !hash_equals((string)$config['admin_password'], $provided)) {
        respond(401, ['error' => 'Incorrect admin password.']);
    }
}

function participant_number(int|string $id): string
{
    return str_pad((string)$id, 2, '0', STR_PAD_LEFT);
}

function send_registration_email(array $attendee): bool
{
    if (!function_exists('curl_init')) return false;
    $payload = [
        '_subject' => 'New Healing voices 2.0 - 2026 registration',
        '_cc' => 'olaideolaitan57@gmail.com',
        '_template' => 'table',
        'Name' => $attendee['name'],
        'Email' => $attendee['email'],
        'Phone' => $attendee['phone'],
        'Participant number' => $attendee['number'],
    ];
    $curl = curl_init('https://formsubmit.co/ajax/fadelemichael2@gmail.com');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 12,
    ]);
    $response = curl_exec($curl);
    $status = (int)curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    curl_close($curl);
    if ($response === false || $status < 200 || $status >= 300) return false;
    $result = json_decode($response, true);
    return is_array($result) && ($result['success'] ?? false) !== false && ($result['success'] ?? '') !== 'false';
}
