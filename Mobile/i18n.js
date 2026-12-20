'use strict';

// Interface language: English (the language of the source) or French, kept on the device.
// Texts in the code are English: t('text {0}', value) returns the French version when the
// language is French and the text is in FR, otherwise the English text.
// {0}, {1}... are replaced by the values.
const LANGS = [['fr', 'Français'], ['en', 'English']];

// Without a saved choice, follow the language of the browser.
const lang = () => {
  const saved = store('lang');
  if (saved === 'fr' || saved === 'en') return saved;
  return /^fr/i.test(navigator.language || '') ? 'fr' : 'en';
};
const locale = () => (lang() === 'fr' ? 'fr-FR' : 'en-GB');

// French translations, keyed by the English text.
const FR = {
  'Schedule': 'Planning',
  'Rankings': 'Classements',
  'Archers': 'Archers',
  'Targets': 'Cibles',
  'Scores': 'Scores',
  'Finals': 'Finales',
  'Settings': 'Réglages',
  'Refresh': 'Actualiser',
  'No schedule entered in IANSEO.': 'Aucun planning saisi dans IANSEO.',
  'Delay: {0} min': 'Retard : {0} min',
  'Category': 'Catégorie',
  'All categories': 'Toutes les catégories',
  ' (teams)': ' (équipes)',
  'No results yet.': 'Pas encore de résultats.',
  ' · target {0}': ' · cible {0}',
  '{0} arr.': '{0} fl.',
  'Name, club, licence or target': 'Nom, club, licence ou cible',
  'No entries yet.': 'Aucun inscrit pour l\'instant.',
  'No matching archer.': 'Aucun archer ne correspond.',
  'Session {0}': 'Départ {0}',
  'Loading…': 'Chargement…',
  'Updated at {0}': 'Mis à jour à {0}',
  'Saved at {0}': 'Enregistré à {0}',
  'Unable to load the data.': 'Impossible de charger les données.',
  'Cannot connect to IANSEO ({0})': 'Connexion à IANSEO impossible ({0})',
  'Cannot connect to IANSEO: {0}': 'Connexion à IANSEO impossible : {0}',
  'Access code': 'Code d\'accès',
  'The access code is required to make changes.': 'Le code d\'accès est nécessaire pour modifier.',
  'access code not entered.': 'code d\'accès non saisi.',
  'Cancel': 'Annuler',
  'Confirm': 'Valider',
  'Save': 'Enregistrer',
  'Close': 'Fermer',
  'Place': 'Placer',
  'Not saved: {0}': 'Non enregistré : {0}',
  'No target': 'Sans cible',
  'Target {0}': 'Cible {0}',
  'Session': 'Départ',
  'Free place': 'Place libre',
  'Arrows have been entered: the session can no longer change.': 'Des flèches sont saisies : le départ ne peut plus changer.',
  'SINGLE': 'UNIQUE',
  '{0} archers from {1}': '{0} archers de {1}',
  'Different faces: {0}': 'Blasons différents : {0}',
  'Archer without a target': 'Archer sans cible',
  'Every archer in this session has a target. To move one, tap their name.': 'Tous les archers de ce départ ont une cible. Pour en déplacer un, touche son nom.',
  'free': 'libre',
  'No archer placed: the faces will appear as soon as targets are assigned.': 'Aucun archer placé : les blasons s\'afficheront dès que les cibles seront attribuées.',
  'Face not set': 'Blason non défini',
  'To prepare for this session': 'À préparer pour ce départ',
  'To prepare for this time slot': 'À préparer pour ce créneau',
  'Target by target': 'Cible par cible',
  'nothing': 'rien',
  'Finals · {0} · {1}': 'Finales · {0} · {1}',
  'No session defined in IANSEO.': 'Aucun départ défini dans IANSEO.',
  'Faces': 'Blasons',
  '{0} archer(s) without a target, not counted.': '{0} archer(s) sans cible, non comptés.',
  'Participants locked in IANSEO: read only.': 'Participants verrouillés dans IANSEO : lecture seule.',
  'Placed: {0} / {1} · {2} places': 'Placés : {0} / {1} · {2} places',
  'No target ({0})': 'Sans cible ({0})',
  'Two archers on the same place': 'Deux archers à la même place',
  'Target {0} ({1} / {2})': 'Cible {0} ({1} / {2})',
  'Hide empty targets': 'Masquer les cibles vides',
  'Show the {0} empty targets': 'Voir les {0} cibles vides',
  'Nothing entered': 'Rien de saisi',
  'Incomplete': 'Incomplète',
  'Late': 'En retard',
  'Up to date': 'À jour',
  'End {0} / {1}': 'Volée {0} / {1}',
  'Back to the current end': 'Revenir à la volée en cours',
  'E{0}': 'V{0}',
  'Also missing: {0}': 'Manque aussi : {0}',
  'Targets that have sent: {0} / {1}': 'Cibles ayant envoyé : {0} / {1}',
  'Haven\'t sent': 'N\'ont pas envoyé',
  'Whole target': 'Toute la cible',
  'Sent, waiting for import': 'Envoyé, en attente d\'import',
  'Saved': 'Enregistré',
  'End saved': 'Volée enregistrée',
  'Arrow {0}': 'Flèche {0}',
  'End total: {0}': 'Total de la volée : {0}',
  'Clear': 'Effacer',
  '{0} · end {1}': '{0} · volée {1}',
  'No face is assigned to this archer in IANSEO.': 'Aucun blason n\'est attribué à cet archer dans IANSEO.',
  'Signed sheet: correcting it cancels the signature.': 'Feuille signée : la corriger annule la signature.',
  'received, waiting for import': 'reçue, en attente d\'import',
  ' · unranked': ' · hors classement',
  ' · signed': ' · signée',
  'total {0}': 'total {0}',
  'Distance': 'Série',
  'Distance {0}': 'Série {0}',
  'Qualifications locked in IANSEO: read only.': 'Qualifications verrouillées dans IANSEO : lecture seule.',
  'No archer placed in this session.': 'Aucun archer placé sur ce départ.',
  'Current end': 'Volée en cours',
  'Whole distance': 'Toute la série',
  '← All targets': '← Toutes les cibles',
  'Target {0} · {1}': 'Cible {0} · {1}',
  'Targets up to date: {0} / {1}': 'Cibles à jour : {0} / {1}',
  'Show all targets': 'Voir toutes les cibles',
  'Show only those to check': 'Voir seulement à vérifier',
  'End {0}': 'Volée {0}',
  'Shoot-off': 'Tir de barrage',
  'All expected scores have arrived.': 'Tous les scores attendus sont arrivés.',
  'To check ({0})': 'À aller voir ({0})',
  'Matches': 'Duels',
  'This match is confirmed. Correcting it cancels the confirmation. Continue?': 'Ce match est validé. Le corriger annule la validation. Continuer ?',
  'end {0}': 'volée {0}',
  'shoot-off': 'barrage',
  ' · confirmed': ' · validé',
  ' · to confirm': ' · à valider',
  ' · live': ' · en direct',
  '{0}: {1} missing': '{0} : il manque {1}',
  ' and ': ' et ',
  '{0}: received, waiting for import': '{0} : reçu, en attente d\'import',
  '← All matches': '← Tous les duels',
  'Finals locked in IANSEO: read only.': 'Finales verrouillées dans IANSEO : lecture seule.',
  'Shoot-off tied: which arrow is closest to the centre?': 'Barrage à égalité : quelle flèche est la plus près du centre ?',
  'Confirm the end': 'Valider la volée',
  'End refused: arrows are missing, or an arrow is doubtful.': 'Volée refusée : il manque des flèches, ou une flèche est douteuse.',
  'Set live': 'Mettre en direct',
  'Unable to set this match live.': 'Impossible de mettre ce duel en direct.',
  'Confirm the match': 'Valider le match',
  'Confirm the win of {0}? The winner moves on to the next round.': 'Valider la victoire de {0} ? Le vainqueur passe au tour suivant.',
  'Match refused: an end is incomplete or doubtful.': 'Match refusé : une volée est incomplète ou douteuse.',
  'Time slot': 'Créneau',
  'No match scheduled in IANSEO.': 'Aucun duel programmé dans IANSEO.',
  '{0} match(es) in this time slot are still waiting for their archers.': '{0} duel(s) de ce créneau attendent encore leurs tireurs.',
  'Language': 'Langue',
  'Competition': 'Compétition',
  'Appearance': 'Apparence',
  'Like the phone': 'Comme le téléphone',
  'Light': 'Claire',
  'Dark': 'Sombre',
  'Automatic refresh': 'Actualisation automatique',
  'Every 15 seconds': 'Toutes les 15 secondes',
  'Every 30 seconds': 'Toutes les 30 secondes',
  'Every minute': 'Toutes les minutes',
  'Off': 'Désactivée',
  'The current end and the finals are still refreshed every 5 seconds.': 'La volée en cours et les finales restent actualisées toutes les 5 secondes.',
  'Forget the access code': 'Oublier le code d\'accès',
  'No code saved': 'Aucun code enregistré',
  'Install Ianseo Mobile View': 'Installer Ianseo Mobile View',
  'The app is installed on this device.': 'L\'application est installée sur cet appareil.',
  'Android (Chrome): ⋮ menu, "Add to Home screen", then "Install" or "Create shortcut".': 'Android (Chrome) : menu ⋮, « Ajouter à l\'écran d\'accueil », puis « Installer » ou « Créer un raccourci ».',
  'iPhone (Safari): Share, then "Add to Home Screen".': 'iPhone (Safari) : Partager, puis « Sur l\'écran d\'accueil ».',
  'PC (Chrome or Edge): install icon on the right of the address bar.': 'PC (Chrome ou Edge) : icône d\'installation à droite de la barre d\'adresse.',
  'This server uses HTTP: only a shortcut is possible.': 'Ce serveur est en HTTP : seul le raccourci est possible.',
  'Share the app': 'Partager l\'application',
  'No code on this phone: you cannot share write access.': 'Pas de code sur ce téléphone : tu ne peux pas partager l\'accès en écriture.',
  'This QR code contains the access code: only show it to people allowed to make changes.': 'Ce QR code contient le code d\'accès : ne le montre qu\'aux personnes autorisées à modifier.',
  'View only: the code will be asked to make changes.': 'Consultation seule : le code sera demandé pour modifier.',
  'QR code unavailable: {0}': 'QR code indisponible : {0}',
  'QR code of {0}': 'QR code de {0}',
  'Entry not found. Refresh the list.': 'Inscription introuvable. Actualise la liste.',
  'Unknown session.': 'Départ inconnu.',
  'Arrows are already entered: cannot change session.': 'Des flèches sont déjà saisies : impossible de changer de départ.',
  'Invalid target.': 'Cible invalide.',
  'This place does not exist in this session.': 'Cette place n\'existe pas dans ce départ.',
  'This session is full.': 'Ce départ est complet.',
  'Participants are locked in IANSEO.': 'Les participants sont verrouillés dans IANSEO.',
  'Unknown action.': 'Action inconnue.',
  'No code is set (pin.php).': 'Aucun code n\'est défini (pin.php).',
  'Too many attempts. Try again in a minute.': 'Trop d\'essais. Réessaie dans une minute.',
  'Enter the code.': 'Saisis le code.',
  'Wrong code.': 'Code incorrect.',
  'Unknown competition': 'Compétition inconnue',
  'Unknown competition.': 'Compétition inconnue.',
  'Invalid request.': 'Requête invalide.',
  'Invalid match.': 'Duel invalide.',
  'Finals are locked in IANSEO.': 'Les finales sont verrouillées dans IANSEO.',
  'Match not found. Refresh the list.': 'Duel introuvable. Actualise la liste.',
  'No shoot-off arrow entered.': 'Aucune flèche de barrage saisie.',
  'Invalid end.': 'Volée invalide.',
  'This end has just changed elsewhere. Check before trying again.': 'Cette volée vient de changer ailleurs. Vérifie avant de recommencer.',
  'The number of ends is not set in IANSEO for this session.': 'Le nombre de volées n\'est pas défini dans IANSEO pour ce départ.',
  'Archer not found. Refresh the list.': 'Archer introuvable. Actualise la liste.',
  'Qualifications are locked in IANSEO.': 'Les qualifications sont verrouillées dans IANSEO.',
  'Invalid distance.': 'Distance invalide.',
  'Final': 'Finale',
  'Bronze match': 'Petite finale',
};

// Server messages that contain a name or a value, or that are built on the server.
const FR_PATTERNS = [
  [/^Session (\d+)$/, 'Départ $1'],
  [/^Place already taken by (.*)\.$/, 'Place déjà prise par $1.'],
  [/^Impossible value on this face: (.*)$/, 'Valeur impossible sur ce blason : $1'],
  [/^1\/(\d+) final$/, '1/$1 de finale'],
];

function t(text, ...values) {
  let out = lang() === 'fr' ? (FR[text] ?? text) : text;
  values.forEach((value, i) => { out = out.split('{' + i + '}').join(value); });
  return out;
}

// Translates a message or a label coming from the server (written in English).
function tr(message) {
  message = String(message);
  if (lang() !== 'fr') return message;
  if (FR[message]) return FR[message];
  for (const [pattern, text] of FR_PATTERNS) if (pattern.test(message)) return message.replace(pattern, text);
  return message;
}

// Texts of index.html: data-t (content) and data-t-aria (aria-label), written in English.
function translateStatic() {
  document.documentElement.lang = lang();
  for (const node of document.querySelectorAll('[data-t]')) {
    node.dataset.en = node.dataset.en ?? node.textContent;
    node.textContent = t(node.dataset.en);
  }
  for (const node of document.querySelectorAll('[data-t-aria]')) {
    node.setAttribute('aria-label', t(node.dataset.tAria));
  }
}

function setLanguage(value) {
  store('lang', value === 'fr' ? 'fr' : 'en');
  translateStatic();
  showTab(state.tab);
}

addEventListener('DOMContentLoaded', translateStatic);