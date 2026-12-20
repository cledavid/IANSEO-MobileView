'use strict';

// Settings tab: preferences kept on the device (localStorage).
function applyTheme() {
  const theme = store('theme');
  if (theme) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
}
applyTheme();

// Installation: a page cannot open the browser menu, so the steps are explained.
function installCard() {
  const card = el('div', 'card setting', el('div', 'heading', t('Install Ianseo Mobile View')));
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
    card.append(el('p', 'sub', t('The app is installed on this device.')));
    return card;
  }
  card.append(el('p', 'sub pre', [
    t('Android (Chrome): ⋮ menu, "Add to Home screen", then "Install" or "Create shortcut".'),
    t('iPhone (Safari): Share, then "Add to Home Screen".'),
    t('PC (Chrome or Edge): install icon on the right of the address bar.'),
    window.isSecureContext ? '' : t('This server uses HTTP: only a shortcut is possible.'),
  ].filter(Boolean).join('\n\n')));
  return card;
}

// Sharing by QR code: "Read write" is only offered if this phone has the code.
const share = { mode: '', codes: null };

async function showCode(mode) {
  if (share.mode === mode) { share.mode = ''; return draw(); }
  try {
    const data = await secureCall('share.php', mode === 'write' ? { share: true } : undefined);
    share.mode = mode;
    share.codes = data.codes;
  } catch (error) {
    share.mode = '';
    alert(t('QR code unavailable: {0}', error.message));
  }
  if (state.tab === 'settings') draw();
}

function shareCard() {
  const choice = (mode, label) => button(label, share.mode === mode ? 'primary' : '', () => showCode(mode));
  const write = choice('write', 'Read write');
  write.disabled = !store('pin');
  const card = el('div', 'card setting share', el('div', 'heading', t('Share the app')),
    el('div', 'actions', choice('read', 'Read only'), write),
    store('pin') ? '' : el('p', 'sub', t('No code on this phone: you cannot share write access.')));
  if (!share.mode) return card;
  card.append(el('p', share.mode === 'write' ? 'sub due' : 'sub', share.mode === 'write'
    ? t('This QR code contains the access code: only show it to people allowed to make changes.')
    : t('View only: the code will be asked to make changes.')));
  for (const { url, svg } of share.codes) {
    const image = el('img');
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    image.alt = t('QR code of {0}', url);
    card.append(image, el('p', 'sub', url));
  }
  return card;
}

function setting(label, choices, value, onchange) {
  const select = el('select', 'field');
  for (const [key, text] of choices) select.append(new Option(text, key));
  select.value = value;
  select.onchange = () => onchange(select.value);
  return el('label', 'card setting', el('span', 'heading', label), select);
}

tabs.settings = {
  // A displayed QR code does not stay displayed when coming back to the page.
  fetch: async () => { share.mode = ''; await loadCompetitions(); return state.comps; },
  render(comps, view) {
    view.append(
      setting(t('Competition'), comps.map(c => [c.code, c.name]), state.comp, chooseCompetition),
      setting(t('Language'), LANGS, lang(), setLanguage),
      setting(t('Appearance'), [['', t('Like the phone')], ['light', t('Light')], ['dark', t('Dark')]], store('theme') || '',
        value => { store('theme', value); applyTheme(); }),
      setting(t('Automatic refresh'), [['15000', t('Every 15 seconds')], ['30000', t('Every 30 seconds')],
        ['60000', t('Every minute')], ['0', t('Off')]], store('refresh') ?? String(REFRESH_MS),
        value => { store('refresh', value); scheduleRefresh(); }),
      el('p', 'sub', t('The current end and the finals are still refreshed every 5 seconds.')));

    const forget = button(store('pin') ? t('Forget the access code') : t('No code saved'), 'back', () => {
      store('pin', '');
      share.mode = '';
      draw();
    });
    forget.disabled = !store('pin');
    view.append(shareCard(), installCard(), forget);
  },
};
