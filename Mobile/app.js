'use strict';

// Path to the IANSEO JSON API, from Modules/Custom/Mobile/
const API = '../../../Api/JSON/';

const REFRESH_MS = 30000;

const $ = id => document.getElementById(id);

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch (e) { return null; }
}

// Access code carried by the QR code (#pin=...): keep it and remove it from the address.
const scanned = location.hash.match(/^#pin=([^&]+)$/);
if (scanned) {
  store('pin', decodeURIComponent(scanned[1]));
  history.replaceState(null, '', location.pathname + location.search);
}

const state = {
  comp: store('comp') || '',
  tab: store('tab') || 'schedule',
  event: '',
  search: '',
  data: null,
  request: 0,
  comps: [],
};

// Creates an element; text always goes through textContent (never HTML).
function el(tag, cls, ...children) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  for (const child of children) {
    if (child !== null && child !== undefined && child !== '') node.append(child);
  }
  return node;
}

// credentials: 'omit': no shared PHP session, so the app never changes the
// competition that is open in IANSEO on the PC.
async function api(name) {
  const url = API + name + '.php?CompCode=' + encodeURIComponent(state.comp);
  const response = await fetch(url, { credentials: 'omit', cache: 'no-store' });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const json = await response.json();
  if (json.error === true) throw new Error('Unknown competition');
  return json.data;
}

const empty = text => el('p', 'empty', text);
// Without accents or capitals, for searching.
const plain = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const row = (cls, lead, body, end) =>
  el('div', 'row ' + cls, el('div', 'lead', lead), el('div', 'body', ...body), end ? el('div', 'end', ...end) : null);

function formatDay(iso) {
  const date = new Date(iso + 'T12:00:00');
  return isNaN(date) ? iso : date.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
}

// IANSEO appends ": NAME (club) - (club) NAME" to medal matches: remove it.
const withoutFinalists = item => item.Type === 'I' || item.Type === 'T'
  ? item.Text.replace(/: [^:]*\([^()]*\) - \([^()]*\)[^:]*$/, '')
  : item.Text;

const tabs = {
  schedule: {
    endpoint: 'OvaGetSchedule',
    render(days, view) {
      const list = Array.isArray(days) ? days : Object.values(days || {});
      if (!list.length) return view.append(empty(t('No schedule entered in IANSEO.')));
      for (const day of list) {
        const card = el('div', 'card');
        let lastStart = '';
        for (const item of day.Items || []) {
          const start = item.Start === lastStart ? '' : item.Start;
          lastStart = item.Start;
          const delay = Number(item.Delay) ? t('Delay: {0} min', item.Delay) : '';
          card.append(row('', start, [
            el('div', item.Level < 2 ? 'heading pre' : 'pre', withoutFinalists(item)),
            delay ? el('div', 'sub', delay) : null,
          ]));
        }
        view.append(el('h2', '', formatDay(day.Day)), card);
      }
    },
  },

  ranking: {
    endpoint: 'OvaGetQualification',
    filters(sections, box) {
      const select = el('select');
      select.setAttribute('aria-label', t('Category'));
      select.append(new Option(t('All categories'), ''));
      for (const s of sections) {
        const id = s.Event + '|' + s.Type;
        select.append(new Option(s.Event + (s.Type === 'T' ? t(' (teams)') : ''), id));
      }
      select.value = state.event;
      if (select.selectedIndex < 0) { select.value = ''; state.event = ''; }
      select.onchange = () => { state.event = select.value; draw(); };
      box.append(select);
    },
    render(sections, view) {
      const shown = sections.filter(s => !state.event || state.event === s.Event + '|' + s.Type);
      if (!shown.some(s => s.Results.length)) return view.append(empty(t('No results yet.')));
      for (const section of shown) {
        if (!section.Results.length) continue;
        const card = el('div', 'card');
        for (const r of section.Results) {
          const team = section.Type === 'T';
          card.append(row(r.Rank <= 3 && r.Rank > 0 ? 'podium' : '', r.Rank || '-', [
            el('div', 'heading', team ? r.Nation : r.Athlete),
            el('div', 'sub', team
              ? (Array.isArray(r.Components) ? r.Components : Object.values(r.Components || {})).map(a => a.Athlete).join(', ')
              : r.Nation + (r.Target ? t(' · target {0}', r.Target) : '')),
          ], [r.Score, el('div', 'sub', t('{0} arr.', r.Arrows))]));
        }
        view.append(el('h2', '', section.Event + (section.Type === 'T' ? t(' (teams)') : '') + ' · ' + section.Header), card);
      }
    },
  },

  archers: {
    endpoint: 'OvaGetEntries',
    filters(entries, box) {
      const input = el('input');
      input.type = 'search';
      input.placeholder = t('Name, club, licence or target');
      input.value = state.search;
      input.oninput = () => { state.search = input.value; draw(); };
      box.append(input);
    },
    render(entries, view) {
      if (!entries.length) return view.append(empty(t('No entries yet.')));
      const words = plain(state.search).split(/\s+/).filter(Boolean);
      const found = entries
        .filter(a => {
          const hay = plain([a.Athlete, a.Nation, a.Code, a.Target, a.Event].join(' '));
          return words.every(w => hay.includes(w));
        })
        .sort((a, b) => a.TargetOrderBy - b.TargetOrderBy);
      if (!found.length) return view.append(empty(t('No matching archer.')));
      let session = null;
      let card;
      for (const a of found) {
        if (a.Session !== session) {
          session = a.Session;
          card = el('div', 'card');
          view.append(el('h2', '', a.SessionName || t('Session {0}', session)), card);
        }
        card.append(row('', a.TargetNo ? a.Target : '-', [
          el('div', 'heading', a.Athlete),
          el('div', 'sub', a.Nation + ' · ' + (a.EventName || a.DivisionName + ' ' + a.ClassName)),
        ]));
      }
    },
  },
};

function draw() {
  const view = $('view');
  view.replaceChildren();
  if (state.data) tabs[state.tab].render(state.data, view);
}

function setStatus(text, isError) {
  $('status').textContent = text;
  $('status').className = isError ? 'error' : '';
}

// keep = refresh: the screen and the filters stay in place.
async function load(keep) {
  // No refresh while the access code is being typed.
  // The Settings page does not refresh by itself: it would close a list being chosen from.
  if (keep && state.tab === 'settings') return;
  if (keep && $('code').open) return;
  const request = ++state.request;
  const tab = tabs[state.tab];
  if (!keep) {
    state.data = null;
    $('filters').replaceChildren();
    $('view').replaceChildren(empty(t('Loading…')));
  }
  try {
    const data = await (tab.fetch ? tab.fetch() : api(tab.endpoint));
    if (request !== state.request) return;
    state.data = data;
    if (!keep && tab.filters) tab.filters(data, $('filters'));
    draw();
    setStatus(t('Updated at {0}', new Date().toLocaleTimeString(locale())));
  } catch (error) {
    if (request !== state.request) return;
    if (!state.data) $('view').replaceChildren(empty(t('Unable to load the data.')));
    setStatus(t('Cannot connect to IANSEO ({0})', tr(error.message)), true);
  }
}

function showTab(name) {
  state.tab = tabs[name] ? name : 'schedule';
  store('tab', state.tab);
  for (const button of document.querySelectorAll('nav button')) {
    if (button.dataset.tab === state.tab) {
      button.setAttribute('aria-current', 'page');
      $('title').textContent = button.textContent;
    } else button.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
  load();
}

function showCompetition() {
  const found = state.comps.find(c => c.code === state.comp);
  $('compName').textContent = found ? found.name : state.comp;
}

// Competition opened until one is chosen: the current or next one, else the latest.
function defaultCompetition(comps) {
  const today = new Date().toISOString().slice(0, 10);
  const byStart = (a, b) => String(a.from).localeCompare(String(b.from));
  const next = comps.filter(c => c.to >= today).sort(byStart)[0];
  return (next || [...comps].sort(byStart).pop() || {}).code || '';
}

async function loadCompetitions() {
  try {
    const list = await api('Competitions');
    state.comps = list.map(c => ({ code: c.CompCode, name: c.ShortName || c.Name, from: c.DateFrom, to: c.DateTo }));
    if (!state.comps.some(c => c.code === state.comp)) state.comp = defaultCompetition(state.comps);
  } catch (error) {
    state.comps = [{ code: state.comp, name: state.comp }];
  }
  showCompetition();
}

function chooseCompetition(code) {
  state.comp = code;
  state.event = state.search = '';
  store('comp', code);
  showCompetition();
}

// Automatic refresh, adjustable (0 = off).
let refreshTimer;
function scheduleRefresh() {
  clearInterval(refreshTimer);
  const delay = Number(store('refresh') ?? REFRESH_MS);
  if (delay) refreshTimer = setInterval(() => { if (!document.hidden) load(Boolean(state.data)); }, delay);
}

$('burger').onclick = () => $('menu').showModal();
$('menu').onclick = e => {
  // A click outside the panel closes it.
  if (e.target === $('menu')) return $('menu').close();
  if (e.target.dataset.tab) {
    $('menu').close();
    showTab(e.target.dataset.tab);
  }
};
$('refresh').onclick = () => load(Boolean(state.data));
scheduleRefresh();
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(Boolean(state.data)); });

// shared.js is loaded after this file: wait for the end of the loading.
addEventListener('DOMContentLoaded', () => loadCompetitions().then(() => showTab(state.tab)));
