'use strict';

// Scores tab. Uses secureCall, button and askPin (shared.js).
const scores = { session: 1, dist: 1, target: 0, view: 'live', end: null, onlyIssues: false, busy: false };
const LIVE_REFRESH_MS = 5000;

const scoresUrl = () => 'scores.php?CompCode=' + encodeURIComponent(state.comp) +
  '&session=' + scores.session + '&dist=' + scores.dist;

const STATUS = {
  none: 'Nothing entered',
  partial: 'Incomplete',
  late: 'Late',
  ok: 'Up to date',
};

// Number of arrows entered.
const shot = archer => archer.arrows.filter(a => a !== '').length;

// Same logic as the ScoreCibles module: the targets are compared with each other.
function targetStates(data) {
  const targets = new Map();
  for (const archer of data.archers) {
    if (!targets.has(archer.target)) targets.set(archer.target, []);
    targets.get(archer.target).push(archer);
  }
  const counts = data.archers.filter(a => !a.out).map(shot);
  const expected = Math.floor(Math.max(0, ...counts) / data.perEnd) * data.perEnd;
  return [...targets].map(([number, archers]) => {
    const present = archers.filter(a => !a.out).map(shot);
    const max = Math.max(0, ...present);
    let status = 'ok';
    if (present.some(n => n % data.perEnd || n !== max)) status = 'partial';
    else if (max === 0) status = 'none';
    else if (max < expected) status = 'late';
    return { number, archers, status, ends: Math.floor(max / data.perEnd) };
  });
}

// State of an end: saved, sent (waiting for import) or missing.
function endState(archer, end, perEnd) {
  const values = archer.arrows.slice(end * perEnd, (end + 1) * perEnd);
  if (values.every(v => v !== '')) return 'saved';
  return archer.waiting.includes(end) ? 'waiting' : 'missing';
}

// The current end is the furthest one that at least one archer has started.
function currentEnd(data) {
  let end = 0;
  for (const a of data.archers) {
    end = Math.max(end, Math.ceil(shot(a) / data.perEnd) - 1, ...a.waiting);
  }
  return Math.min(end, data.ends - 1);
}

function renderLive(data, view) {
  const end = scores.end === null ? currentEnd(data) : Math.min(scores.end, data.ends - 1);
  const move = step => { scores.end = Math.max(0, Math.min(data.ends - 1, end + step)); draw(); };
  view.append(el('div', 'stepper',
    button('−', '', () => move(-1)),
    el('strong', '', t('End {0} / {1}', end + 1, data.ends)),
    button('+', '', () => move(1))));
  if (scores.end !== null) view.append(button(t('Back to the current end'), 'back', () => { scores.end = null; draw(); }));

  const groups = { missing: [], waiting: [], saved: [] };
  for (const ts of targetStates(data)) {
    const archers = ts.archers.filter(a => !a.out);
    if (!archers.length) continue;
    const by = wanted => archers.filter(a => endState(a, end, data.perEnd) === wanted);
    const earlier = [];
    for (let e = 0; e < end; e++) {
      if (archers.some(a => endState(a, e, data.perEnd) === 'missing')) earlier.push(t('E{0}', e + 1));
    }
    const missing = by('missing');
    const waiting = by('waiting');
    const key = missing.length ? 'missing' : waiting.length ? 'waiting' : 'saved';
    groups[key].push({ number: ts.number, total: archers.length, missing, waiting, earlier });
  }

  const count = groups.missing.length + groups.waiting.length + groups.saved.length;
  view.append(el('p', 'summary', t('Targets that have sent: {0} / {1}', count - groups.missing.length, count)));
  const list = (title, items, describe) => {
    if (!items.length) return;
    const card = el('div', 'card');
    for (const item of items) {
      const line = button('', 'target-line', () => { scores.target = item.number; draw(); scrollTo(0, 0); });
      line.append(el('span', 'lead', item.number), el('span', 'body',
        el('div', '', describe(item)),
        item.earlier.length ? el('div', 'sub due', t('Also missing: {0}', item.earlier.join(', '))) : ''));
      card.append(line);
    }
    view.append(el('h2', '', title + ' (' + items.length + ')'), card);
  };
  const names = archers => archers.map(a => a.letter + ' ' + a.name).join(', ');
  list(t('Haven\'t sent'), groups.missing,
    item => item.missing.length === item.total ? t('Whole target') : names(item.missing));
  list(t('Sent, waiting for import'), groups.waiting, item => names(item.waiting));
  list(t('Saved'), groups.saved, () => t('End saved'));
}

async function scoresSave(body) {
  if (scores.busy) return;
  scores.busy = true;
  const request = ++state.request;
  try {
    const data = await secureCall(scoresUrl(), body);
    if (request === state.request) {
      state.data = data;
      draw();
      setStatus(t('Saved at {0}', new Date().toLocaleTimeString(locale())));
    }
  } catch (error) {
    { alert(t('Not saved: {0}', error.message)); load(true); }
  } finally {
    scores.busy = false;
  }
}

function editEnd(archer, end) {
  const data = state.data;
  const first = end * data.perEnd;
  const previous = archer.arrows.slice(first, first + data.perEnd);
  const arrows = [...previous];
  let cursor = Math.max(0, arrows.indexOf(''));

  const boxes = el('div', 'arrows');
  const total = el('p', 'sub');
  const show = () => {
    boxes.replaceChildren(...arrows.map((value, i) => {
      const box = button(value || '·', i === cursor ? 'current' : '', () => { cursor = i; show(); });
      box.setAttribute('aria-label', t('Arrow {0}', i + 1));
      return box;
    }));
    // "X" is worth 10, "M" is worth 0.
    const sum = arrows.reduce((s, v) => s + (v.startsWith('X') ? 10 : parseInt(v, 10) || 0), 0);
    total.textContent = t('End total: {0}', sum);
  };
  const put = value => {
    arrows[cursor] = value;
    cursor = Math.min(cursor + 1, arrows.length - 1);
    show();
  };

  const dialog = $('move');
  const keys = el('div', 'keys', ...(data.faces[archer.face] || []).map(v => button(v, '', () => put(v))),
    button(t('Clear'), '', () => { arrows[cursor] = ''; show(); }));
  dialog.replaceChildren(
    el('h2', '', t('{0} · end {1}', archer.name, end + 1)),
    boxes, total, keys,
    data.faces[archer.face]?.length ? '' : el('p', 'sub due', t('No face is assigned to this archer in IANSEO.')),
    archer.signed ? el('p', 'sub due', t('Signed sheet: correcting it cancels the signature.')) : '',
    el('div', 'actions',
      button(t('Cancel'), '', () => dialog.close()),
      button(t('Save'), 'primary', () => {
        dialog.close();
        if (arrows.join() === previous.join()) return;
        scoresSave({ id: archer.id, dist: data.dist, end, arrows, previous });
      })));
  show();
  dialog.showModal();
}

function scoreCard(archer, data) {
  const ends = el('div', 'ends');
  // Show the ends started and the next one.
  const last = Math.min(data.ends, Math.ceil(shot(archer) / data.perEnd) + 1);
  for (let end = 0; end < data.ends; end++) {
    const values = archer.arrows.slice(end * data.perEnd, (end + 1) * data.perEnd);
    if (end >= last && values.every(v => v === '')) continue;
    const filled = values.filter(v => v !== '').length;
    const line = button('', 'end-line' + (filled && filled < data.perEnd ? ' incomplete' : ''), () => editEnd(archer, end));
    const waiting = endState(archer, end, data.perEnd) === 'waiting';
    line.append(el('span', 'sub', t('E{0}', end + 1)),
      el('span', 'values', waiting ? t('received, waiting for import') : values.map(v => v || '·').join('  ')),
      el('strong', '', filled ? archer.endScores[end] : ''));
    line.disabled = data.blocked;
    ends.append(line);
  }
  return el('div', 'card person',
    el('div', 'row',
      el('div', 'lead', archer.target + archer.letter),
      el('div', 'body', el('div', 'heading', archer.name),
        el('div', 'sub', archer.category + (archer.out ? t(' · unranked') : '') + (archer.signed ? t(' · signed') : ''))),
      el('div', 'end', archer.score, el('div', 'sub', t('total {0}', archer.total)))),
    ends);
}

tabs.scores = {
  fetch: () => secureCall(scoresUrl()),
  filters(data, box) {
    scores.session = data.session;
    scores.dist = data.dist;
    const session = el('select');
    session.setAttribute('aria-label', t('Session'));
    for (const s of data.sessions) session.append(new Option(tr(s.name), s.n));
    session.value = data.session;
    session.onchange = () => { scores.session = Number(session.value); scores.target = 0; scores.end = null; load(); };
    box.append(session);
    if (data.distances > 1) {
      const dist = el('select');
      dist.setAttribute('aria-label', t('Distance'));
      for (let d = 1; d <= data.distances; d++) dist.append(new Option(t('Distance {0}', d), d));
      dist.value = data.dist;
      dist.onchange = () => { scores.dist = Number(dist.value); scores.end = null; load(); };
      box.append(dist);
    }
  },
  render(data, view) {
    if (data.blocked) view.append(el('p', 'sub', t('Qualifications locked in IANSEO: read only.')));
    if (!data.archers.length) return view.append(empty(t('No archer placed in this session.')));
    const targets = targetStates(data);
    if (!scores.target) {
      const tab = (name, label) => button(label, scores.view === name ? 'primary' : '', () => { scores.view = name; draw(); });
      view.append(el('div', 'actions switch', tab('live', t('Current end')), tab('all', t('Whole distance'))));
      if (scores.view === 'live') return renderLive(data, view);
    }
    const open = targets.find(x => x.number === scores.target);
    if (open) {
      view.append(button(t('← All targets'), 'back', () => { scores.target = 0; draw(); scrollTo(0, 0); }),
        el('h2', '', t('Target {0} · {1}', open.number, t(STATUS[open.status]))));
      for (const archer of open.archers) view.append(scoreCard(archer, data));
      return;
    }
    const issues = targets.filter(x => x.status !== 'ok');
    view.append(el('p', 'summary', t('Targets up to date: {0} / {1}', targets.length - issues.length, targets.length)));
    view.append(button(scores.onlyIssues ? t('Show all targets') : t('Show only those to check'), 'back',
      () => { scores.onlyIssues = !scores.onlyIssues; draw(); }));
    const grid = el('div', 'grid');
    for (const ts of scores.onlyIssues ? issues : targets) {
      const tile = button('', 'tile ' + ts.status, () => { scores.target = ts.number; draw(); scrollTo(0, 0); });
      tile.append(el('strong', '', ts.number), el('span', '', ts.ends + ' / ' + data.ends), el('span', '', t(STATUS[ts.status])));
      grid.append(tile);
    }
    view.append(grid);
  },
};

// The current end refreshes more often than the rest.
setInterval(() => {
  if (state.tab === 'scores' && scores.view === 'live' && state.data && !document.hidden && !$('move').open) load(true);
}, LIVE_REFRESH_MS);
