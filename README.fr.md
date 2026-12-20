# Ianseo Mobile View

[English](README.md) · **Français**

Module personnalisé pour [IANSEO](https://www.ianseo.net) : une interface web pensée pour le téléphone, pour suivre et piloter une compétition de tir à l'arc depuis le pas de tir.

Il ne modifie aucun fichier de IANSEO.

## Fonctions

| Onglet | Ce qu'on y fait | Code d'accès |
|---|---|---|
| **Planning** | Voir l'horaire de la compétition | non |
| **Classements** | Suivre les résultats en direct | non |
| **Archers** | Rechercher un inscrit, sa cible, son club | non |
| **Cibles** | Savoir quel blason (trispot ou unique) accrocher sur quelle cible, en qualifications et en finales ; placer et déplacer les archers | pour modifier |
| **Scores** | Voir les tablettes qui n'ont pas envoyé la volée en cours ; saisir et corriger les scores de qualification | pour modifier |
| **Finales** | Voir les duels à aller vérifier ; saisir les volées et les barrages, valider un match, le mettre en direct | pour modifier |

Les onglets s'ouvrent depuis le menu en haut à gauche. La page **Réglages** permet de choisir la compétition, la langue (français ou anglais), l'apparence et la fréquence d'actualisation, de partager l'application par QR code, d'oublier le code d'accès et d'installer l'application.

L'interface suit la langue du téléphone tant qu'aucune langue n'est choisie dans les Réglages. La page du QR code sur le serveur suit la langue de IANSEO.

## Installation

Voir [INSTALL.fr.md](INSTALL.fr.md).

## Fonctionnement

- Planning, Classements et Archers lisent l'API JSON de IANSEO (`Api/JSON/`), qui sert aussi à valider les duels et à les mettre en direct.
- Cibles, Scores et Finales passent par les fichiers PHP du module (`targets.php`, `scores.php`, `finals.php`), qui lisent et écrivent dans la base IANSEO. Les scores sont calculés par les fonctions de IANSEO.
- L'interface est en HTML, CSS et JavaScript sans dépendance ni étape de compilation.
- Tant qu'aucune compétition n'est choisie, c'est la compétition en cours, ou la prochaine, qui s'ouvre.

```
Mobile/
├── index.html      page unique
├── app.js          navigation, Planning, Classements, Archers
├── shared.js       appels protégés, code d'accès, déplacement d'un archer
├── plan.js         onglet Cibles
├── scores.js       onglet Scores
├── finals.js       onglet Finales
├── settings.js     onglet Réglages
├── i18n.js         langues (anglais / français) : dictionnaire des textes
├── sw.js           service worker (PWA), avec manifest.json et les icônes
├── qr.php          page du QR code (menu.php l'ajoute au menu Modules)
├── qrlib.php       adresses et QR code, partagés par qr.php et share.php
├── share.php       QR code de partage (page Réglages)
├── common.php      socle des API protégées
├── targets.php     API du plan de cibles
├── scores.php      API des qualifications
└── finals.php      API des finales
```

## Limites connues

- Développé et testé avec **IANSEO 2026-10-26 (rev 16)** sous XAMPP pour Windows. Les accès directs à la base peuvent casser avec une autre version : à retester après chaque mise à jour.
- La saisie des finales n'a été essayée que sur des épreuves individuelles, pas par équipes.
- La vue des tablettes a été essayée avec des données simulées, pas avec une vraie tablette.

## Sécurité

Le code d'accès ne protège que les API du module. Si IANSEO n'a pas de contrôle d'accès, toute personne connectée au même réseau peut ouvrir IANSEO et son API. Utilise un réseau réservé à l'organisation, et n'expose jamais le serveur sur Internet.
