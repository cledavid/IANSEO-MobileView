<?php
/**
 * Foundation of the mobile app APIs: JSON responses, access code (pin.php)
 * and the requested competition.
 */
ob_start();
require_once(dirname(__FILE__, 4) . '/config.php');

const MAX_FAILS = 5;
const LOCK_SECONDS = 60;

function answer($data, $status = 200) {
    // Any PHP warning must not break the JSON.
    while (ob_get_level()) ob_end_clean();
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: no-store');
    echo json_encode($data);
    die();
}

function fail($message, $status = 400) {
    answer(array('error' => $message), $status);
}

function checkPin() {
    $file = __DIR__ . '/pin.php';
    if (!is_file($file)) fail('No code is set (pin.php).', 403);
    $pin = strval(include $file);

    $lockFile = sys_get_temp_dir() . '/ianseo_mobile_pin.json';
    $lock = is_file($lockFile) ? json_decode(file_get_contents($lockFile), true) : null;
    if (!is_array($lock)) $lock = array('fails' => 0, 'until' => 0);
    if ($lock['until'] > time()) fail('Too many attempts. Try again in a minute.', 429);

    // No code sent: ask for it, without counting a failed attempt.
    if (empty($_SERVER['HTTP_X_PIN'])) fail('Enter the code.', 401);

    if (strlen($pin) < 4 or !hash_equals($pin, strval($_SERVER['HTTP_X_PIN']))) {
        $lock['fails']++;
        if ($lock['fails'] >= MAX_FAILS) $lock = array('fails' => 0, 'until' => time() + LOCK_SECONDS);
        file_put_contents($lockFile, json_encode($lock), LOCK_EX);
        fail('Wrong code.', 401);
    }
    if ($lock['fails']) @unlink($lockFile);
}

function requestedTournament() {
    $code = strval($_GET['CompCode'] ?? '');
    $TourId = preg_match('/^[a-z0-9_.-]+$/i', $code) ? intval(getIdFromCode($code)) : 0;
    if (!$TourId) fail('Unknown competition.', 404);
    return $TourId;
}

function requestBody() {
    $in = json_decode(file_get_contents('php://input'), true);
    if (!is_array($in)) fail('Invalid request.');
    return $in;
}

// Values allowed on a face, from the highest to the lowest.
// Requires Common/Lib/ArrTargets.inc.php.
function faceValues($face) {
    global $LetterPoint;
    $values = array();
    foreach (GetGoodLettersFromTgtId($face) as $letter) {
        if (isset($LetterPoint[$letter])) $values[$LetterPoint[$letter]['P']] = $LetterPoint[$letter]['N'];
    }
    arsort($values);
    return array_map('strval', array_keys($values));
}

function isBlockedFor($TourId, $bit) {
    $r = safe_fetch(safe_r_sql("SELECT ToBlock FROM Tournament WHERE ToId=$TourId"));
    return (bool)($r->ToBlock & $bit);
}
