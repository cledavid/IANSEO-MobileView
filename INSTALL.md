# Installing Ianseo Mobile View

**English** · [Français](INSTALL.fr.md)

The commands are PowerShell, with IANSEO installed in `C:\ianseo`. Adapt the path if needed.

## Requirements

- A working IANSEO server (tested version: 2026-10-26 rev 16).
- A phone connected to the same network as the server.

## 1. Copy the module

From the root of this repository:

```powershell
New-Item -ItemType Directory -Force C:\ianseo\htdocs\Modules\Custom\Mobile
```

```powershell
Copy-Item .\Mobile\* C:\ianseo\htdocs\Modules\Custom\Mobile\ -Force
```

The folder must stay at this location: the paths to IANSEO are relative.

## 2. Set the access code

Everything can be read without a code. The code is asked for to make changes (placing archers, scores, matches). It is not in the repository: create it on the server, replacing `123456` with your code (4 characters at least).

```powershell
Set-Content C:\ianseo\htdocs\Modules\Custom\Mobile\pin.php "<?php return '123456';" -Encoding ascii
```

After 5 wrong codes, entry is blocked for one minute.

## 3. Open the app

The simplest way: on the server, open the **Modules** menu of IANSEO then **Ianseo Mobile View (QR code)** (or `http://localhost/Modules/Custom/Mobile/qr.php`), and scan the code with the phone. Choose **Read only** for a QR code that only allows reading, or **Read write** for a QR code that also carries the access code, so that the phone does not have to type it. Only show the Read write code to people allowed to make changes. Otherwise, type the address by hand.

Find the IP address of the server:

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Select-Object IPAddress, InterfaceAlias
```

Then open this on the phone, replacing the address:

```
http://192.168.x.x/Modules/Custom/Mobile/
```

Add the port if your server does not use port 80. From the browser menu, "Add to Home screen" creates an icon.

## Installing as an app (PWA)

Installing as an app and the service worker need an **HTTPS connection with a certificate the phone trusts**. Over HTTP the app works normally, but "Add to Home screen" only creates a shortcut. The certificate shipped with XAMPP is not trusted.

Once the server is on HTTPS, open `https://<server-name>/Modules/Custom/Mobile/`, then:

- **Android (Chrome)**: menu, then "Install app".
- **iPhone (Safari)**: Share, then "Add to Home Screen".

Only the interface is kept offline. The data always comes from the server.

## Language

The app follows the language of the phone. To change it, open **Settings** then **Language**. The QR code page on the server follows the language selected in IANSEO.

## Updating

Copy the files again (step 1), then refresh the page. `pin.php` is not overwritten.

## Uninstalling

Delete the folder `C:\ianseo\htdocs\Modules\Custom\Mobile`. The scores and placements entered stay in IANSEO.

## Troubleshooting

| Symptom | What to check |
|---|---|
| The page does not open from the phone | Same Wi-Fi network, and the Windows firewall allows Apache |
| "No code is set" | The `pin.php` file (step 2) |
| The Scores tab does not show the state of the tablets | Electronic scoring must be enabled in IANSEO for the competition |
| The old version stays displayed | Refresh the page; check that the `.htaccess` file of the module was copied |
