'use strict';

// Finals tab. Uses secureCall, button and askPin (shared.js).
const finals = { slot: '', open: '', busy: false };

const finalsUrl = () => 'finals.php?CompCode=' + encodeURIComponent(state.comp) +
  '&slot=' + encodeURIComponent(finals.slot);

const matchKey = m => [m.team, m.event, m.matchNo].join('|');
// "X" is worth 10, "M" is worth 0.
const arrowSum = values => values.reduce((s, v) => s + (v.startsWith('X') ? 10 : parseInt(v, 10) || 0), 0);

const endArrows = (match, side, end) => end < match.ends
  ? side.arrows.slice(end * match.perEnd, (end + 1) * match.perEnd)
  : padded(side.tie.slice((end - match.ends) * match.so, (end - match.ends + 1) * match.so), match.so);
const padded = (values, size) => Array.from({ length: size }, (_, i) => values[i] || '');

function sideState(match, side, end) {
  if (endArrows(match, side, end).every(v => v !== '')) return 'saved';
  return side.waiting.includes(end) ? 'waiting' : 'missing';
}

// Current end of a match: the furthest one either archer has started.
function matchEnd(match) {
  let end = 0;
  for (const side of match.sides) {
    const started = side.arrows.filter(v => v !== '').length;
    end = Math.max(end, Math.ceil(started / match.perEnd) - 1, ...side.waiting);
  }
  return end;
}

// Shoot-off: all the ends shot and a tie.
function needsShootOff(match) {
  const [a, b] = match.sides;
  if (a.tie.length || b.tie.length) return true;
  const complete = match.sides.every(s => s.arrows.every(v => v !== ''));
  return complete && a.score === b.score;
}

const endLabel = (match, end) => end < match.ends ? t('End {0}', end + 1) : t('Shoot-off');

// Expected end of a match. All the matches of a time slot shoot together: a match
// with nothing sent yet is compared with the furthest end of the others (slotEnd).
function expectedEnd(match, slotEnd) {
  if (!needsShootOff(match)) return Math.min(match.ends - 1, Math.max(slotEnd, matchEnd(match)));
  let series = 0;
  for (const side of match.sides) {
    const shotSo = side.tie.filter(v => v !== '').length;
    series = Math.max(series, Math.ceil(shotSo / match.so) - 1, ...side.waiting.map(e => e - match.ends));
  }
  return match.ends + series;
}

// What is missing or waiting for import, match by match.
function matchStates(matches) {
  const slotEnd = Math.max(0, ...matches.map(matchEnd));
  return matches.map(match => {
    const end = expectedEnd(match, slotEnd);
    const sides = wanted => match.finished ? [] : match.sides.filter(s => sideState(match, s, end) === wanted);
    return { match, end, missing: sides('missing'), waiting: sides('waiting') };
  });
}

// All the ends an archer has never sent, up to the expected end.
function missingLabel(match, side, end) {
  const missing = [...Array(end + 1).keys()]
    .filter(e => e === end || (e < match.ends && sideState(match, side, e) === 'missing'));
  return missing.map(e => endLabel(match, e)).join(', ');
}

function openMatch(match) {
  finals.open = matchKey(match);
  draw();
  scrollTo(0, 0);
}

// The list of tablets to go and check, at the top of the screen.
function renderToCheck(states, view) {
  if (!states.some(s => !s.match.finished)) return;
  const card = el('div', 'card');
  let count = 0;
  for (const { match, end, missing } of states) {
    for (const side of missing) {
      const line = button('', 'target-line', () => openMatch(match));
      line.append(el('span', 'lead', side.target), el('span', 'body', el('div', '', side.name),
        el('div', 'sub due', missingLabel(match, side, end) + ' · ' + match.event + ' ' + tr(match.phase))));
      card.append(line);
      count++;
    }
  }
  if (!count) return view.append(el('p', 'summary', t('All expected scores have arrived.')));
  view.append(el('h2', '', t('To check ({0})', count)), card, el('h2', '', t('Matches')));
}

async function finalsSave(body) {
  if (finals.busy) return;
  finals.busy = true;
  const request = ++state.request;
  try {
    const data = await secureCall(finalsUrl(), body);
    if (request === state.request) {
      state.data = data;
      draw();
      setStatus(t('Saved at {0}', new Date().toLocaleTimeString(locale())));
    }
  } catch (error) {
    { alert(t('Not saved: {0}', error.message)); load(true); }
  } finally {
    finals.busy = false;
  }
}

// Confirmations and going live: these are IANSEO's JSON functions.
async function finalsCommand(script, match, extra, refused) {
  if (finals.busy) return;
  finals.busy = true;
  try {
    await secureCall(finalsUrl(), { action: 'check' });
  } catch (error) {
    finals.busy = false;
    return alert(t('Not saved: {0}', error.message));
  }
  try {
    const url = API + script + '.php?CompCode=' + encodeURIComponent(state.comp) + '&Type=' + match.team +
      '&Event=' + encodeURIComponent(match.event) + '&MatchId=' + match.matchNo + extra;
    const response = await fetch(url, { credentials: 'omit', cache: 'no-store' });
    const json = await response.json();
    if (json.data.Error) alert(refused);
  } catch (error) {
    alert(t('Cannot connect to IANSEO: {0}', error.message));
  } finally {
    finals.busy = false;
    await load(true);
  }
}

function editMatchEnd(match, side, end) {
  if (match.confirmed && !confirm(t('This match is confirmed. Correcting it cancels the confirmation. Continue?'))) return;
  const previous = endArrows(match, side, end);
  const arrows = [...previous];
  let cursor = Math.max(0, arrows.indexOf(''));
  const values = state.data.faces[match.face] || [];

  const boxes = el('div', 'arrows');
  const total = el('p', 'sub');
  const show = () => {
    boxes.replaceChildren(...arrows.map((value, i) => {
      const box = button(value || '·', i === cursor ? 'current' : '', () => { cursor = i; show(); });
      box.setAttribute('aria-label', t('Arrow {0}', i + 1));
      return box;
    }));
    total.textContent = t('End total: {0}', arrowSum(arrows));
  };
  const put = value => {
    arrows[cursor] = value;
    cursor = Math.min(cursor + 1, arrows.length - 1);
    show();
  };

  const dialog = $('move');
  dialog.replaceChildren(
    el('h2', '', side.name + ' · ' + (end < match.ends ? t('end {0}', end + 1) : t('shoot-off'))),
    boxes, total,
    el('div', 'keys', ...values.map(v => button(v, '', () => put(v))),
      button(t('Clear'), '', () => { arrows[cursor] = ''; show(); })),
    el('div', 'actions',
      button(t('Cancel'), '', () => dialog.close()),
      button(t('Save'), 'primary', () => {
        dialog.close();
        if (arrows.join() === previous.join()) return;
        finalsSave({ team: match.team, event: match.event, matchNo: side.matchNo, end, arrows, previous });
      })));
  show();
  dialog.showModal();
}

function matchCard({ match, end, missing, waiting }) {
  const card = button('', 'card match', () => openMatch(match));

  card.append(el('div', 'sub', match.event + ' · ' + tr(match.phase) +
    (match.confirmed ? t(' · confirmed') : match.finished ? t(' · to confirm') : match.live ? t(' · live') : '')));
  for (const side of match.sides) {
    card.append(el('div', 'duel' + (side.winner ? ' winner' : ''),
      el('span', 'place', side.target), el('span', 'body', side.name), el('strong', '', side.score)));
  }
  if (missing.length) {
    card.append(el('div', 'sub due', t('{0}: {1} missing', endLabel(match, end), missing.map(s => s.name).join(t(' and ')))));
  } else if (waiting.length) {
    card.append(el('div', 'sub', t('{0}: received, waiting for import', endLabel(match, end))));
  }
  return card;
}

function renderMatch(match, view) {
  view.append(button(t('← All matches'), 'back', () => { finals.open = ''; draw(); scrollTo(0, 0); }),
    el('h2', '', match.eventName + ' · ' + tr(match.phase)));
  view.append(el('div', 'card person', ...match.sides.map(side =>
    el('div', 'duel big' + (side.winner ? ' winner' : ''),
      el('span', 'place', side.target),
      el('span', 'body', side.name, el('div', 'sub', side.club)),
      el('strong', '', side.score)))));

  // Show the ends started, and the next one while the match is not finished.
  const started = Math.max(...match.sides.map(s => Math.ceil(s.arrows.filter(v => v !== '').length / match.perEnd)));
  const shown = Math.min(match.ends, match.finished ? started : matchEnd(match) + 2);
  const rows = [...Array(shown).keys()];
  if (needsShootOff(match)) {
    const series = Math.max(1, ...match.sides.map(s => Math.ceil(s.tie.length / match.so)));
    for (let i = 0; i < series; i++) rows.push(match.ends + i);
  }

  for (const end of rows) {
    const card = el('div', 'card person');
    card.append(el('div', 'sub end-title', endLabel(match, end)));
    for (const side of match.sides) {
      const values = endArrows(match, side, end);
      const waiting = sideState(match, side, end) === 'waiting';
      const line = button('', 'end-line', () => editMatchEnd(match, side, end));
      const points = end < match.ends ? (match.sets ? side.setPoints[end] : '') : '';
      line.append(el('span', 'sub place', side.target),
        el('span', 'values', waiting ? t('received, waiting for import') : values.map(v => v || '·').join('  ')),
        el('strong', '', values.some(v => v !== '') ? arrowSum(values) + (points ? ' · ' + points : '') : ''));
      line.disabled = match.blocked;
      card.append(line);
    }
    view.append(card);
  }

  if (match.blocked) return view.append(el('p', 'sub', t('Finals locked in IANSEO: read only.')));

  const [a, b] = match.sides;
  const tied = a.tie.length && a.tie.length === b.tie.length && !match.finished;
  if (tied) {
    view.append(el('p', 'sub', t('Shoot-off tied: which arrow is closest to the centre?')),
      el('div', 'actions', ...match.sides.map(side => button(side.target + ' · ' + side.name, '', () =>
        finalsSave({ team: match.team, event: match.event, matchNo: side.matchNo, action: 'closest' })))));
  }

  const actions = el('div', 'actions wrap');
  if (!match.finished) {
    actions.append(button(t('Confirm the end'), 'primary', () => finalsCommand('MatchSetConfirmation', match, '&ConfirmEnd=1',
      t('End refused: arrows are missing, or an arrow is doubtful.'))));
    if (!match.live) actions.append(button(t('Set live'), '', () => finalsCommand('SetLiveMatch', match, '',
      t('Unable to set this match live.'))));
  } else if (!match.confirmed) {
    actions.append(button(t('Confirm the match'), 'primary', () => {
      const winner = match.sides.find(s => s.winner);
      if (!confirm(t('Confirm the win of {0}? The winner moves on to the next round.', winner ? winner.name : '?'))) return;
      finalsCommand('MatchSetConfirmation', match, '&ConfirmMatch=1', t('Match refused: an end is incomplete or doubtful.'));
    }));
  }
  view.append(actions);
}

tabs.finals = {
  fetch: () => secureCall(finalsUrl()),
  filters(data, box) {
    finals.slot = data.slot;
    finals.open = '';
    if (!data.slots.length) return;
    const select = el('select');
    select.setAttribute('aria-label', t('Time slot'));
    for (const slot of data.slots) {
      const [day, time] = slot.split(' ');
      select.append(new Option(formatDay(day) + ' · ' + time.slice(0, 5), slot));
    }
    select.value = data.slot;
    select.onchange = () => { finals.slot = select.value; load(); };
    box.append(select);
  },
  render(data, view) {
    if (!data.slots.length) return view.append(empty(t('No match scheduled in IANSEO.')));
    const open = data.matches.find(m => matchKey(m) === finals.open);
    if (open) return renderMatch(open, view);
    const states = matchStates(data.matches);
    renderToCheck(states, view);
    for (const s of states) view.append(matchCard(s));
    if (data.pendingPlaces) {
      view.append(empty(t('{0} match(es) in this time slot are still waiting for their archers.', data.pendingPlaces)));
    }
  },
};

setInterval(() => {
  if (state.tab === 'finals' && state.data && !document.hidden && !$('move').open) load(true);
}, LIVE_REFRESH_MS);
