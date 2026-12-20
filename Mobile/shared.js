'use strict';

// Functions shared by the tabs that can change IANSEO.
const moving = { busy: false };
const planCall = body => secureCall('targets.php?CompCode=' + encodeURIComponent(state.comp), body);

// Everything can be read without a code. The server requires it to make changes: ask for it then.
async function secureCall(url, body) {
  for (;;) {
    const response = await fetch(url, {
      method: body ? 'POST' : 'GET',
      credentials: 'omit',
      cache: 'no-store',
      headers: body ? { 'X-Pin': store('pin') || '' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json().catch(() => ({}));
    if (response.ok) return json;
    if (response.status !== 401) throw new Error(tr(json.error || 'HTTP ' + response.status));
    const wrong = Boolean(store('pin'));
    store('pin', '');
    const pin = await askPin(wrong ? tr(json.error) : '');
    if (!pin) throw new Error(t('access code not entered.'));
    store('pin', pin);
  }
}

function button(label, cls, onclick) {
  const node = el('button', 'btn ' + cls, label);
  node.type = 'button';
  node.onclick = onclick;
  return node;
}

// Returns the code typed, or '' if the window is closed.
function askPin(message) {
  const dialog = $('code');
  const input = el('input', 'field');
  input.type = 'password';
  input.inputMode = 'numeric';
  input.autocomplete = 'off';
  input.placeholder = t('Access code');
  input.setAttribute('aria-label', t('Access code'));
  const form = el('form', 'pin', el('p', '', message || t('The access code is required to make changes.')), input,
    el('div', 'actions', button(t('Cancel'), '', () => dialog.close()), el('button', 'btn primary', t('Confirm'))));
  return new Promise(resolve => {
    let pin = '';
    form.onsubmit = event => {
      event.preventDefault();
      pin = input.value.trim();
      dialog.close();
    };
    dialog.addEventListener('close', () => resolve(pin), { once: true });
    dialog.replaceChildren(form);
    dialog.showModal();
  });
}

// Sends a change, then shows again the list returned by the server.
async function planSend(body) {
  if (moving.busy) return false;
  moving.busy = true;
  const request = ++state.request;
  try {
    const data = await planCall(body);
    if (request === state.request) {
      state.data = data;
      draw();
      setStatus(t('Saved at {0}', new Date().toLocaleTimeString(locale())));
    }
    return true;
  } catch (error) {
    { alert(t('Not saved: {0}', error.message)); load(true); }
    return false;
  } finally {
    moving.busy = false;
  }
}

const position = entry => (entry.target ? entry.target + entry.letter : '');

function openMove(person, entry) {
  const data = state.data;
  const sessionSelect = el('select', 'field');
  const placeSelect = el('select', 'field');
  for (const s of data.sessions) sessionSelect.append(new Option(tr(s.name), s.n));
  sessionSelect.value = entry.session;
  sessionSelect.disabled = entry.shot;

  const fillPlaces = () => {
    const session = data.sessions.find(s => s.n === Number(sessionSelect.value));
    const taken = new Set();
    for (const p of data.people) {
      for (const e of p.entries) {
        if (e.id !== entry.id && e.session === session?.n && e.target) taken.add(position(e));
      }
    }
    placeSelect.replaceChildren(new Option(t('No target'), ''));
    for (let n = session?.first; session && n < session.first + session.targets; n++) {
      for (let l = 0; l < session.places; l++) {
        const place = n + String.fromCharCode(65 + l);
        if (!taken.has(place)) placeSelect.append(new Option(t('Target {0}', place), place));
      }
    }
    placeSelect.value = session?.n === entry.session ? position(entry) : '';
  };
  sessionSelect.onchange = fillPlaces;
  fillPlaces();

  const dialog = $('move');
  dialog.replaceChildren(
    el('h2', '', person.name),
    el('label', '', t('Session'), sessionSelect),
    el('label', '', t('Free place'), placeSelect),
    entry.shot ? el('p', 'sub', t('Arrows have been entered: the session can no longer change.')) : '',
    el('div', 'actions',
      button(t('Cancel'), '', () => dialog.close()),
      button(t('Save'), 'primary', async () => {
        dialog.close();
        await planSend({ action: 'move', id: entry.id, session: Number(sessionSelect.value), position: placeSelect.value });
      })),
  );
  dialog.showModal();
}
