# Ianseo Mobile View

**English** · [Français](README.fr.md)

A custom module for [IANSEO](https://www.ianseo.net): a web interface designed for the phone, to follow and run an archery competition from the shooting line.

It does not modify any IANSEO file.

## Features

| Tab | What it does | Access code |
|---|---|---|
| **Schedule** | Shows the schedule of the competition | no |
| **Rankings** | Follows the results live | no |
| **Archers** | Finds an entry, their target and club | no |
| **Targets** | Shows which face (trispot or single) goes on which target, in qualifications and finals; places and moves archers | to make changes |
| **Scores** | Shows the tablets that have not sent the current end; enters and corrects qualification scores | to make changes |
| **Finals** | Shows the matches to go and check; enters ends and shoot-offs, confirms a match, sets it live | to make changes |

The tabs open from the menu at the top left. The **Settings** page lets you choose the competition, the language (English or French), the appearance and the refresh rate, share the app by QR code, forget the access code and install the app.

The interface follows the language of the phone until a language is chosen in Settings. The QR code page on the server follows the language of IANSEO.

## Installation

See [INSTALL.md](INSTALL.md).

## How it works

- Schedule, Rankings and Archers read the IANSEO JSON API (`Api/JSON/`), which is also used to confirm matches and set them live.
- Targets, Scores and Finals go through the PHP files of the module (`targets.php`, `scores.php`, `finals.php`), which read and write the IANSEO database. Scores are calculated by IANSEO's own functions.
- The interface is plain HTML, CSS and JavaScript, with no dependency and no build step.
- Until a competition is chosen, the one that is current or coming next is opened.

```
Mobile/
├── index.html      single page
├── app.js          navigation, Schedule, Rankings, Archers
├── shared.js       protected calls, access code, moving an archer
├── plan.js         Targets tab
├── scores.js       Scores tab
├── finals.js       Finals tab
├── settings.js     Settings tab
├── i18n.js         languages (English / French): dictionary of the texts
├── sw.js           service worker (PWA), with manifest.json and the icons
├── qr.php          QR code page (menu.php adds it to the Modules menu)
├── qrlib.php       addresses and QR code, shared by qr.php and share.php
├── share.php       QR code for sharing (Settings page)
├── common.php      foundation of the protected APIs
├── targets.php     target plan API
├── scores.php      qualification API
└── finals.php      finals API
```

## Known limits

- Developed and tested with **IANSEO 2026-10-26 (rev 16)** on XAMPP for Windows. Direct database access may break with another version: test again after each update.
- Entering finals has only been tried on individual events, not team events.
- The tablet view has been tried with simulated data, not with a real tablet.

## Security

The access code only protects the APIs of the module. If IANSEO has no access control, anyone on the same network can open IANSEO and its API. Use a network reserved for the organisation, and never expose the server on the Internet.
