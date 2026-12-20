'use strict';

// Targets tab: the target plan of a session.
// (data and moves: targets.php, openMove in shared.js).
const plan = { session: 0, view: 'faces', showEmpty: false };

// Label readable from afar: trispot or single face.
function kind(face) {
  const tri = /tri[ -]?spot/i.test(face);
  return el('span', 'kind ' + (tri ? 'tri' : 'mono'), tri ? 'TRISPOT' : t('SINGLE'));
}

// Beyond this, the archers of the same club on a target are flagged.
const MAX_SAME_CLUB = 2;

const sessionEntries = (data, session) => data.people.flatMap(person =>
  person.entries.filter(e => e.session === session).map(entry => ({ person, entry })));

function targetWarnings(archers) {
  const warnings = [];
  const clubs = new Map();
  for (const { person } of archers) {
    if (person.club) clubs.set(person.club, (clubs.get(person.club) || 0) + 1);
  }
  for (const [club, count] of clubs) {
    if (count > MAX_SAME_CLUB) warnings.push(t('{0} archers from {1}', count, club));
  }
  const faces = [...new Set(archers.map(a => a.entry.face).filter(Boolean))];
  if (faces.length > 1) warnings.push(t('Different faces: {0}', faces.join(', ')));
  return warnings;
}

// Tapping a free place: choose an archer who still has no target.
function openPlace(session, place, waiting) {
  const dialog = $('move');
  const select = el('select', 'field');
  for (const { person, entry } of waiting) {
    select.append(new Option(person.name + ' · ' + entry.category + ' · ' + person.club, entry.id));
  }
  dialog.replaceChildren(
    el('h2', '', t('Target {0}', place)),
    waiting.length ? el('label', '', t('Archer without a target'), select)
      : el('p', 'sub', t('Every archer in this session has a target. To move one, tap their name.')),
    el('div', 'actions',
      button(waiting.length ? t('Cancel') : t('Close'), '', () => dialog.close()),
      waiting.length ? button(t('Place'), 'primary', () => {
        dialog.close();
        planSend({ action: 'move', id: Number(select.value), session, position: place });
      }) : ''));
  dialog.showModal();
}

function planLine(lead, person, entry, onclick) {
  const line = button('', 'target-line', onclick);
  line.append(el('span', 'lead', lead), el('span', 'body',
    el('div', person ? '' : 'sub', person ? person.name : t('free')),
    person ? el('div', 'sub', [entry.category, person.club].filter(Boolean).join(' · ')) : ''));
  return line;
}

// "Faces" view: what to pin on each boss (one face per place).
function renderFaces(session, all, view) {
  const placed = all.filter(a => a.entry.target);
  if (!placed.length) return view.append(empty(t('No archer placed: the faces will appear as soon as targets are assigned.')));
  const name = a => a.entry.face || t('Face not set');

  const totals = new Map();
  for (const a of placed) totals.set(name(a), (totals.get(name(a)) || 0) + 1);
  view.append(el('h2', '', t('To prepare for this session')), el('div', 'card',
    ...[...totals].sort().map(([face, count]) => row('', count + ' ×', [kind(face), el('div', 'heading', face)]))));

  view.append(el('h2', '', t('Target by target')));
  for (let number = session.first; number < session.first + session.targets; number++) {
    const here = placed.filter(a => a.entry.target === number);
    if (!here.length) continue;
    const cells = el('div', 'faces');
    for (let i = 0; i < session.places; i++) {
      const letter = String.fromCharCode(65 + i);
      const faces = here.filter(a => a.entry.letter === letter).map(name);
      cells.append(el('div', faces.length ? 'face' : 'face free',
        el('strong', '', letter), el('span', '', ...faces.map(kind), el('div', '', faces.join(' + ') || t('nothing')))));
    }
    view.append(el('div', 'card butt', el('div', 'lead', number), cells));
  }
}

// Finals: same layout, built from the schedule of the matches.
function renderFinalFaces(places, view) {
  const totals = new Map();
  for (const p of places) totals.set(p.face, (totals.get(p.face) || 0) + 1);
  view.append(el('h2', '', t('To prepare for this time slot')), el('div', 'card',
    ...[...totals].sort().map(([face, count]) => row('', count + ' ×', [kind(face), el('div', 'heading', face)]))));

  view.append(el('h2', '', t('Target by target')));
  for (const number of [...new Set(places.map(p => p.target))]) {
    const here = places.filter(p => p.target === number);
    // No letter: a single archer (or a team) on the boss.
    const letters = here.some(p => p.letter)
      ? [...new Set(['A', 'B', 'C', 'D', ...here.map(p => p.letter).filter(Boolean)])].sort()
      : [''];
    const cells = el('div', letters.length > 1 ? 'faces' : 'faces one');
    for (const letter of letters) {
      const found = here.filter(p => p.letter === letter);
      cells.append(el('div', found.length ? 'face' : 'face free', el('strong', '', letter),
        el('span', '', ...found.map(p => kind(p.face)), el('div', '', found.map(p => p.face).join(' + ') || t('nothing')),
          ...found.map(p => el('div', 'sub', p.events)))));
    }
    view.append(el('div', 'card butt', el('div', 'lead', number), cells));
  }
}

tabs.plan = {
  fetch: () => planCall(),
  filters(data, box) {
    if (!data.sessions.length) return;
    const finalSlot = data.finals.some(f => f.slot === plan.session);
    if (!finalSlot && !data.sessions.some(s => s.n === plan.session)) plan.session = data.sessions[0].n;
    const select = el('select');
    select.setAttribute('aria-label', t('Session'));
    for (const s of data.sessions) select.append(new Option(tr(s.name), s.n));
    for (const f of data.finals) {
      const [day, time] = f.slot.split(' ');
      select.append(new Option(t('Finals · {0} · {1}', formatDay(day), time.slice(0, 5)), f.slot));
    }
    select.value = plan.session;
    select.onchange = () => {
      plan.session = data.sessions.some(s => String(s.n) === select.value) ? Number(select.value) : select.value;
      draw();
    };
    box.append(select);
  },
  render(data, view) {
    const final = data.finals.find(f => f.slot === plan.session);
    if (final) return renderFinalFaces(final.places, view);
    const session = data.sessions.find(s => s.n === plan.session) || data.sessions[0];
    if (!session) return view.append(empty(t('No session defined in IANSEO.')));
    const all = sessionEntries(data, session.n);
    const waiting = all.filter(a => !a.entry.target).sort((a, b) => a.person.name.localeCompare(b.person.name, 'fr'));
    const blocked = data.blocked;
    const tab = (name, label) => button(label, plan.view === name ? 'primary' : '', () => { plan.view = name; draw(); });
    view.append(el('div', 'actions switch', tab('faces', t('Faces')), tab('archers', t('Archers'))));
    if (plan.view === 'faces') {
      if (waiting.length) view.append(el('p', 'sub due', t('{0} archer(s) without a target, not counted.', waiting.length)));
      return renderFaces(session, all, view);
    }
    if (blocked) view.append(el('p', 'sub', t('Participants locked in IANSEO: read only.')));
    view.append(el('p', 'summary', t('Placed: {0} / {1} · {2} places', all.length - waiting.length, all.length, session.targets * session.places)));

    const line = (lead, { person, entry }) => {
      const node = planLine(lead, person, entry, () => openMove(person, entry));
      node.disabled = blocked;
      return node;
    };
    if (waiting.length) {
      view.append(el('h2', '', t('No target ({0})', waiting.length)),
        el('div', 'card', ...waiting.map(a => line('–', a))));
    }

    let emptyTargets = 0;
    for (let number = session.first; number < session.first + session.targets; number++) {
      const archers = all.filter(a => a.entry.target === number);
      if (!archers.length && !plan.showEmpty) { emptyTargets++; continue; }
      const card = el('div', 'card');
      for (let i = 0; i < session.places; i++) {
        const letter = String.fromCharCode(65 + i);
        const here = archers.filter(a => a.entry.letter === letter);
        if (here.length) {
          for (const a of here) card.append(line(number + letter, a));
        } else {
          const free = planLine(number + letter, null, null, () => openPlace(session.n, number + letter, waiting));
          free.disabled = blocked;
          card.append(free);
        }
      }
      const warnings = targetWarnings(archers);
      const doubled = new Set(archers.map(a => a.entry.letter)).size < archers.length;
      if (doubled) warnings.unshift(t('Two archers on the same place'));
      view.append(el('h2', '', t('Target {0} ({1} / {2})', number, archers.length, session.places)),
        ...warnings.map(w => el('p', 'sub due', w)), card);
    }
    if (emptyTargets || plan.showEmpty) {
      view.append(button(plan.showEmpty ? t('Hide empty targets') : t('Show the {0} empty targets', emptyTargets),
        'back more', () => { plan.showEmpty = !plan.showEmpty; draw(); }));
    }
  },
};
