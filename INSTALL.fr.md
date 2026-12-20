# Installation de Ianseo Mobile View

[English](INSTALL.md) · **Français**

Les commandes sont en PowerShell, avec IANSEO installé dans `C:\ianseo`. Adapte le chemin si besoin.

## Prérequis

- Un serveur IANSEO qui fonctionne (version testée : 2026-10-26 rev 16).
- Un téléphone connecté au même réseau que le serveur.

## 1. Copier le module

Depuis la racine de ce dépôt :

```powershell
New-Item -ItemType Directory -Force C:\ianseo\htdocs\Modules\Custom\Mobile
```

```powershell
Copy-Item .\Mobile\* C:\ianseo\htdocs\Modules\Custom\Mobile\ -Force
```

Le dossier doit rester à cet emplacement : les chemins vers IANSEO sont relatifs.

## 2. Définir le code d'accès

Tout se consulte sans code. Le code est demandé pour modifier (placements, scores, duels). Il n'est pas dans le dépôt : crée-le sur le serveur, en remplaçant `123456` par ton code (4 caractères au minimum).

```powershell
Set-Content C:\ianseo\htdocs\Modules\Custom\Mobile\pin.php "<?php return '123456';" -Encoding ascii
```

Après 5 codes faux, la saisie est bloquée pendant une minute.

## 3. Ouvrir l'application

Le plus simple : sur le serveur, ouvre le menu **Modules** de IANSEO puis **Ianseo Mobile View (QR code)** (ou `http://localhost/Modules/Custom/Mobile/qr.php`), et scanne le code avec le téléphone. Choisis **Read only** pour un QR code qui permet seulement de consulter, ou **Read write** pour un QR code qui contient aussi le code d'accès : le téléphone n'a plus à le saisir. Ne montre le code Read write qu'aux personnes autorisées à modifier. Sinon, saisis l'adresse à la main.

Cherche l'adresse IP du serveur :

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Select-Object IPAddress, InterfaceAlias
```

Puis ouvre sur le téléphone, en remplaçant l'adresse :

```
http://192.168.x.x/Modules/Custom/Mobile/
```

Ajoute le port si ton serveur n'utilise pas le port 80. Depuis le menu du navigateur, « Ajouter à l'écran d'accueil » crée une icône.

## Installer comme application (PWA)

L'installation en application et le service worker demandent une connexion **HTTPS avec un certificat reconnu par le téléphone**. En HTTP, l'application fonctionne normalement, mais « Ajouter à l'écran d'accueil » ne crée qu'un raccourci. Le certificat fourni avec XAMPP n'est pas reconnu.

Une fois le serveur en HTTPS, ouvre `https://<nom-du-serveur>/Modules/Custom/Mobile/`, puis :

- **Android (Chrome)** : menu, puis « Installer l'application ».
- **iPhone (Safari)** : Partager, puis « Sur l'écran d'accueil ».

Seule l'interface est gardée hors ligne. Les données viennent toujours du serveur.

## Langue

L'application suit la langue du téléphone. Pour la changer, ouvre **Réglages** puis **Langue**. La page du QR code sur le serveur suit la langue choisie dans IANSEO.

## Mise à jour

Recopie les fichiers (étape 1) puis actualise la page. `pin.php` n'est pas écrasé.

## Désinstallation

Supprime le dossier `C:\ianseo\htdocs\Modules\Custom\Mobile`. Les scores et les placements saisis restent dans IANSEO.

## En cas de problème

| Symptôme | À vérifier |
|---|---|
| La page ne s'ouvre pas depuis le téléphone | Même réseau Wi-Fi, et pare-feu Windows qui autorise Apache |
| « Aucun code n'est défini » | Le fichier `pin.php` (étape 2) |
| L'onglet Scores n'affiche pas l'état des tablettes | La saisie électronique doit être activée dans IANSEO pour la compétition |
| L'ancienne version reste affichée | Actualiser la page ; le fichier `.htaccess` du module a bien été copié |
