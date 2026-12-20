<?php
/** Addresses of the app and QR code, shared by qr.php and share.php. */
require_once(dirname(__FILE__, 4) . '/Common/tcpdf/tcpdf_barcodes_2d.php');

function appUrls() {
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $port = intval($_SERVER['SERVER_PORT']);
    $suffix = ($port === ($scheme === 'https' ? 443 : 80)) ? '' : ':' . $port;
    $path = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';

    // "localhost" means nothing to a phone: use the network addresses of the server.
    $host = strval($_SERVER['HTTP_HOST'] ?? '');
    $hosts = array();
    if (!preg_match('/^(localhost|127\.|\[::1\])/i', $host) and preg_match('/^[a-z0-9.-]+(:\d+)?$/i', $host)) {
        $hosts[] = $host;
    } else {
        foreach (gethostbynamel(gethostname()) ?: array() as $ip) {
            if (!preg_match('/^(127\.|169\.254\.)/', $ip)) $hosts[] = $ip . $suffix;
        }
    }
    return array_map(function ($h) use ($scheme, $path) { return $scheme . '://' . $h . $path; }, $hosts);
}

// SVG of the QR code. $pin, if given, is placed after the "#": it stays in the phone
// that scans, and is neither sent to the server nor logged.
function qrSvg($url, $pin = '') {
    $barcode = new TCPDF2DBarcode($url . ($pin === '' ? '' : '#pin=' . rawurlencode($pin)), 'QRCODE,M');
    $svg = $barcode->getBarcodeSVGcode(8, 8, 'black');
    $w = $barcode->getBarcodeArray()['num_cols'] * 8;
    $svg = preg_replace('/^.*?(?=<svg)/s', '', $svg);
    // TCPDF copies the encoded content into <desc>: remove it so the code is not written in clear.
    $svg = preg_replace('#<desc>.*?</desc>#s', '', $svg);
    // White margin around the code, needed to read it, and scaling.
    return preg_replace('/<svg width="[^"]*" height="[^"]*"/',
        '<svg viewBox="-32 -32 ' . ($w + 64) . ' ' . ($w + 64) . '"', $svg);
}
