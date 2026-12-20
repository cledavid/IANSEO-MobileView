<?php
/**
 * QR code to share the app from a phone (Settings page).
 * GET: read-only access. POST with the right code: the QR code contains the code.
 */
require_once(__DIR__ . '/common.php');
require_once(__DIR__ . '/qrlib.php');

$pin = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    checkPin();
    $pin = strval(include __DIR__ . '/pin.php');
}

$codes = array();
foreach (appUrls() as $url) $codes[] = array('url' => $url, 'svg' => qrSvg($url, $pin));
answer(array('codes' => $codes));
