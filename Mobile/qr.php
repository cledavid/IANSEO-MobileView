<?php
/**
 * Page to open on the server: QR code of the address of the app,
 * to scan with the phone.
 * The access code is only added to the QR code if the page is opened on the server itself:
 * from the network, it must never reveal it. Locally, nothing is displayed until
 * "Read only" (?code=non) or "Read write" (?code=oui) is chosen.
 */
require_once(dirname(__FILE__, 4) . '/config.php');
require_once(__DIR__ . '/qrlib.php');

$urls = appUrls();
$pin = '';
$local = in_array($_SERVER['REMOTE_ADDR'] ?? '', array('127.0.0.1', '::1'), true);
$choice = $local ? strval($_GET['code'] ?? '') : 'non';
if ($local and $choice === 'oui' and is_file(__DIR__ . '/pin.php')) $pin = strval(include __DIR__ . '/pin.php');
header('Cache-Control: no-store');

// Language: the one of IANSEO (language menu of the banner). French if it starts with "fr", else English.
$french = strncasecmp(SelectLanguage(), 'fr', 2) === 0;
function tx($en, $fr) { global $french; return $french ? $fr : $en; }

// IANSEO template: banner and menus.
$PAGE_TITLE = 'Ianseo Mobile View - QR code';
$IncludeJquery = false;
include('Common/Templates/head.php');
?>
<style>
.mobileview { padding: 16px; text-align: center; }
.mobileview h1 { margin: 0 0 8px; }
.mobileview .choice a { display: inline-block; min-width: 180px; margin: 6px; padding: 14px 20px; border: 2px solid #12355b; border-radius: 10px; color: #12355b; font-weight: 700; text-decoration: none; }
.mobileview .choice a[aria-current] { background: #12355b; color: #fff; }
.mobileview figure { display: inline-block; margin: 16px; }
.mobileview figure svg { width: min(60vmin, 420px); height: auto; }
.mobileview figcaption { font-size: 20px; margin-top: 12px; word-break: break-all; }
</style>
<div class="mobileview">
<h1>Ianseo Mobile View</h1>
<p><?php echo tx('Connect the phone to the same network as the server, then scan the code with the camera.',
    "Connecte le téléphone au même réseau que le serveur, puis scanne le code avec l'appareil photo."); ?></p>
<?php if ($local) { ?>
<p class="choice">
<a href="?code=non"<?php if ($choice === 'non') echo ' aria-current="true"'; ?>>Read only</a>
<a href="?code=oui"<?php if ($choice === 'oui') echo ' aria-current="true"'; ?>>Read write</a>
</p>
<?php if ($choice === 'oui' and $pin !== '') { ?>
<p><strong><?php echo tx('This QR code contains the access code:', "Ce QR code contient le code d'accès :"); ?></strong>
<?php echo tx('only show it to people allowed to make changes.', "ne le montre qu'aux personnes autorisées à modifier."); ?></p>
<?php } else if ($choice === 'oui') { ?>
<p><strong><?php echo tx('No code is set on this server (pin.php).', "Aucun code n'est défini sur ce serveur (pin.php)."); ?></strong></p>
<?php } else if ($choice === 'non') { ?>
<p><?php echo tx('View only: the code will be asked to make changes.', 'Consultation seule : le code sera demandé pour modifier.'); ?></p>
<?php } else { ?>
<p><?php echo tx('Choose the QR code to display.', 'Choisis le QR code à afficher.'); ?></p>
<?php } } ?>
<?php if (!$urls) { ?>
<p><strong><?php echo tx('No network address found: check that the server is connected to the network.',
    'Aucune adresse réseau trouvée : vérifie que le serveur est connecté au réseau.'); ?></strong></p>
<?php } ?>
<?php
// No QR code before a choice is made, and no "with code" QR code if there is no code.
$show = $choice === 'non' || ($choice === 'oui' && $pin !== '');
foreach ($show ? $urls : array() as $url) {
    $svg = qrSvg($url, $pin);
?>
<figure>
    <?php echo $svg; ?>
    <figcaption><a href="<?php echo htmlspecialchars($url); ?>"><?php echo htmlspecialchars($url); ?></a></figcaption>
</figure>
<?php } ?>
<?php if (count($urls) > 1) { ?>
<p><?php echo tx('Several addresses: use the one of the network the phone is connected to.',
    'Plusieurs adresses : prends celle du réseau auquel le téléphone est connecté.'); ?></p>
<?php } ?>
</div>
<?php include('Common/Templates/tail.php'); ?>
