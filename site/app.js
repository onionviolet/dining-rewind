import {entryKey, keys, localDate, totals} from './model.mjs';
const $ = id => document.getElementById(id);
const f = $('entry-form'), editor = $('editor'), dateInput = $('date');
const storageKey = 'dining-rewind-log-v1';
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const requested = new URLSearchParams(location.search).get('date');
const validDate = d => isoDate.test(d || '') && new Date(d + 'T12:00:00Z').toISOString().slice(0,10) === d;
let archive, sourceError, editing, originalLabel, dateTouched = validDate(requested), selected = validDate(requested) ? requested : localDate(-1), logs = {};
let venue = '', seen = new Map(), days = [];
const format = new Intl.NumberFormat('en-US', {maximumFractionDigits:1});
try { logs = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch {}
function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, fn, label, cls) {
  const el = element('button', text, cls); el.type = 'button'; el.addEventListener('click', fn);
  if (label) el.setAttribute('aria-label',label);
  return el;
}
const names = {kcal:'Calories',protein:'Protein',carbs:'Carbs',fat:'Fat'};
const short = {kcal:'kcal', protein:'P', carbs:'C', fat:'F'};
const fmt = (date, opts) => new Intl.DateTimeFormat('en-US', {...opts, timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
const niceDate = date => fmt(date, {dateStyle:'full'});
const dayNum = date => Math.round(Date.parse(date + 'T12:00:00Z') / 864e5);
const shift = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 864e5).toISOString().slice(0,10);
const getEntries = () => Array.isArray(logs[selected]) ? logs[selected] : [];
const itemCount = day => Object.values(day.menu || {}).reduce((n, st) => n + Object.values(st).reduce((m, items) => m + items.length, 0), 0);
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

function indexArchive() {
  days = Object.keys(archive.days).sort();
  seen = new Map();
  for (const date of days) {
    const here = new Set();
    for (const [group, stations] of Object.entries(archive.days[date].menu || {}))
      for (const items of Object.values(stations)) for (const name of items) here.add(group + '\u0000' + name);
    for (const key of here) seen.set(key, (seen.get(key) || new Set()).add(date));
  }
}

function setDate(date, explicit = true, fromCalendar = false) {
  if (explicit) dateTouched = true;
  if (!date || !Number.isFinite(Date.parse(date))) return;
  selected = date; venue = '';
  dateInput.value = date;
  $('date-title').textContent = fmt(date, {weekday:'short', month:'short', day:'numeric', year:'numeric'});
  $('today').setAttribute('aria-pressed', String(date === localDate()));
  $('yesterday').setAttribute('aria-pressed', String(date === localDate(-1)));
  $('search').value = '';
  $('search').disabled = !archive?.days[date];
  if (fromCalendar && matchMedia('(max-width:1099px)').matches) $('cal-wrap').open = false;
  renderCalendar(); renderMenu(); renderLog(); renderLogged();
}

function renderCalendar() {
  const cal = $('cal'), sum = $('cov-sum');
  cal.replaceChildren();
  if (!archive) { sum.textContent = sourceError ? 'The archive could not be loaded.' : 'Loading archive…'; return; }
  const today = localDate(), first = days[0], last = days[days.length - 1];
  if (!first) { sum.textContent = 'The archive has no snapshots.'; return; }
  let start = first, end = today > last ? today : last;
  if (selected < start && dayNum(start) - dayNum(selected) <= 120) start = selected;
  if (selected > end && dayNum(selected) - dayNum(end) <= 120) end = selected;
  const mondayOffset = date => (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7;
  start = shift(start, -mondayOffset(start));
  const total = dayNum(end) - dayNum(first) + 1;
  const covered = days.length;
  const gapDays = today > last ? dayNum(today) - dayNum(last) : 0;
  sum.textContent = plural(covered, 'day') + ' archived, ' + fmt(first, {month:'short', day:'numeric'}) + ' to ' + fmt(last, {month:'short', day:'numeric'}) + '.' +
    (gapDays ? ' None saved in the ' + plural(gapDays, 'day') + ' since.' : '') + ' Nothing exists before ' + fmt(first, {month:'short', day:'numeric'}) + '.';
  const max = Math.max(...days.map(d => itemCount(archive.days[d])), 1);
  let lastMonth = '';
  const lastCell = shift(end, 6 - mondayOffset(end)), plain = d => !archive.days[d] && !(Array.isArray(logs[d]) && logs[d].length) && d !== selected && d !== today;
  const weeks = [];
  for (let w = start; w <= lastCell; w = shift(w, 7)) weeks.push(Array.from({length:7}, (_, i) => shift(w, i)));
  for (let i = 0; i < weeks.length;) {
    const run = [];
    while (i + run.length < weeks.length && weeks[i + run.length][0] >= first && weeks[i + run.length].every(plain) && weeks[i + run.length][6] <= end) run.push(weeks[i + run.length]);
    if (run.length) {
      const row = element('p', 'No snapshots ' + fmt(run[0][0], {month:'short', day:'numeric'}) + ' to ' + fmt(run[run.length - 1][6], {month:'short', day:'numeric'}), 'skip');
      cal.append(row); i += run.length; continue;
    }
    for (const d of weeks[i++]) {
      const day = archive.days[d], logged = Array.isArray(logs[d]) && logs[d].length > 0;
      const month = fmt(d, {month:'short'}), inRange = d >= first && d <= end || d === selected;
      const cell = element('button', undefined, 'cell' + (day ? ' has' : ' gap') + (d === selected ? ' on' : '') + (d === today ? ' now' : '') + (inRange ? '' : ' out'));
      cell.type = 'button'; cell.dataset.date = d;
      const label = fmt(d, {weekday:'long', month:'long', day:'numeric'}) + (day ? ': archived, ' + plural(itemCount(day), 'item') : d < first ? ': before the archive begins' : d > today ? ': in the future, no menu saved' : ': no snapshot') + (logged ? ', has a log' : '') + (d === today ? ', today' : '');
      cell.setAttribute('aria-label', label);
      if (d === selected) cell.setAttribute('aria-current', 'date');
      cell.append(element('i', month !== lastMonth || d.endsWith('-01') ? month : '', 'mo'), element('b', String(Number(d.slice(8))), 'dn'));
      lastMonth = month;
      if (day) { const bar = element('span', undefined, 'bar'); bar.style.setProperty('--w', Math.max(8, Math.round(100 * itemCount(day) / max)) + '%'); cell.append(bar); }
      if (logged) cell.append(element('span', undefined, 'mk'));
      cell.addEventListener('click', () => setDate(d, true, true));
      cal.append(cell);
    }
  }
}

function renderLogged() {
  const out = $('logged'); out.replaceChildren();
  const dates = Object.keys(logs).filter(d => Array.isArray(logs[d]) && logs[d].length).sort().reverse();
  if (!dates.length) { out.append(element('p', 'Nothing logged yet. Totals for each day you log will chart here.', 'empty')); return; }
  const rows = dates.map(d => ({d, t: totals(logs[d]), n: logs[d].length}));
  const max = Math.max(...rows.map(r => r.t.kcal.sum), 1);
  const list = element('ol', undefined, 'logged');
  for (const {d, t, n} of rows) {
    const k = t.kcal, li = element('li'), b = button('', () => setDate(d, true, true), undefined, 'lrow');
    if (d === selected) b.setAttribute('aria-current', 'date');
    const track = element('span', undefined, 'track');
    if (k.known) { const fill = element('i'); fill.style.width = Math.max(2, 100 * k.sum / max) + '%'; if (k.missing) fill.className = 'part'; track.append(fill); }
    const val = k.known ? format.format(k.sum) + ' kcal' + (k.missing ? '+' : '') : 'kcal n/a';
    b.append(element('span', fmt(d, {month:'short', day:'numeric'}), 'ld'), track, element('span', val, 'lv'));
    b.setAttribute('aria-label', fmt(d, {month:'long', day:'numeric'}) + ': ' + n + (n === 1 ? ' entry' : ' entries') + ', ' + val + (k.missing && k.known ? ' known so far, some values missing' : ''));
    li.append(b); list.append(li);
  }
  out.append(list, element('p', 'Bars show known calories only. A hatched tail and + mean some entries have no calorie value.', 'hint'));
}

function renderMenu() {
  const out = $('results'), day = archive?.days[selected], venues = $('venues'), stats = $('stats');
  const labelCount = Object.keys(day?.labels || {}).length;
  out.replaceChildren(); venues.replaceChildren(); venues.hidden = true; stats.hidden = true;
  $('count').textContent = '';
  const status = $('coverage');
  status.className = 'status ' + (day ? 'ok' : 'none');
  status.textContent = sourceError ? 'The archive could not be loaded.' :
    !archive ? 'Loading archived menus…' :
    day ? (selected > localDate() ? 'Planned menu, items may change.' : 'Published menu, captured ' + fmt(day.capturedAt.slice(0,10), {month:'short', day:'numeric'}) + '. Actual offerings may have changed.') + (labelCount ? ' ' + plural(labelCount, 'item') + ' with archived NetNutrition labels.' : ' No nutrition labels archived for this date.') :
    'No menu snapshot for this date.';
  if (!day) {
    if (!archive && !sourceError) return;
    const message = element('div', undefined, 'empty gapnote');
    if (sourceError) message.append(element('p', 'Try reloading the page. Your meal log is still available.'));
    else {
      const first = days[0], last = days[days.length - 1];
      message.append(element('p', selected < first ? 'Nothing was saved before ' + niceDate(first) + '. W&L publishes only the current week, so earlier menus cannot be recovered here.' : 'The archive has no snapshot for this date. Its last saved menu is ' + niceDate(last) + (selected > last ? ' (' + plural(dayNum(selected) - dayNum(last), 'day') + ' earlier)' : '') + '. Menus are imported by hand each week.'));
      message.append(element('p', 'You can still log food manually for this date.'));
      const nearest = days.slice().sort((a,b) => Math.abs(dayNum(a) - dayNum(selected)) - Math.abs(dayNum(b) - dayNum(selected)))[0];
      if (nearest) message.append(button('Open ' + fmt(nearest, {month:'short', day:'numeric'}) + ', nearest snapshot', () => setDate(nearest, true, true)));
    }
    out.append(message);
    return;
  }
  const venueNames = Object.keys(day.menu);
  const perVenue = Object.fromEntries(venueNames.map(v => [v, Object.values(day.menu[v]).reduce((n, items) => n + items.length, 0)]));
  const total = itemCount(day), stationCount = venueNames.reduce((n, v) => n + Object.keys(day.menu[v]).length, 0);
  stats.replaceChildren(...[['Items', total], ['Stations', stationCount], ['Venues', venueNames.length], ['NetNutrition labels', labelCount]].map(([k, v]) => { const d = element('div'); d.append(element('dt', k), element('dd', String(v))); return d; }));
  stats.hidden = false;
  venues.hidden = false;
  for (const [name, n] of [['', total], ...Object.entries(perVenue)]) {
    const b = element('button', undefined, 'venue'); b.type = 'button'; b.setAttribute('aria-pressed', String(venue === name));
    b.append(element('span', name || 'All menus'), element('b', String(n)));
    b.addEventListener('click', () => { venue = name; renderMenu(); $('venues').querySelector('[aria-pressed=true]')?.focus(); });
    venues.append(b);
  }
  const q = $('search').value.trim().toLowerCase();
  let count = 0;
  for (const [group, stations] of Object.entries(day.menu)) {
    if (venue && group !== venue) continue;
    const section = element('section', undefined, 'group'), table = element('table'), head = element('thead');
    const hr = element('tr'); const heads = [['Item', 'item'], ['Days seen', 'seen'], ...keys.map(k => [short[k], 'num'])];
    for (const [h, c] of heads) hr.append(element('th', h, c));
    hr.append(element('th', 'Log', 'act')); head.append(hr); table.append(head);
    const body = element('tbody'); let rows = 0;
    for (const [station, items] of Object.entries(stations)) {
      const matches = items.filter(name => (name+' '+group+' '+station).toLowerCase().includes(q));
      if (!matches.length) continue;
      const sr = element('tr', undefined, 'station'), sh = element('th', station); sh.colSpan = 7; sh.scope = 'colgroup'; sr.append(sh); body.append(sr);
      for (const name of matches) {
        count++; rows++;
        const label = day.labels?.[entryKey(group,station,name)], tr = element('tr');
        const info = element('td', undefined, 'item'); info.append(element('span', name, 'nm'));
        if (label) info.append(element('small', label.serving + ' · NetNutrition', 'src'));
        const when = seen.get(group + '\u0000' + name) || new Set(), seenCell = element('td', undefined, 'seen');
        seenCell.append(element('span', when.size + '/' + days.length, 'frac'));
        if (days.length <= 14) { const pips = element('span', undefined, 'pips'); pips.setAttribute('aria-hidden', 'true'); for (const d of days) pips.append(element('i', undefined, (when.has(d) ? 'on' : '') + (d === selected ? ' cur' : ''))); seenCell.append(pips); }
        seenCell.title = 'Listed on ' + when.size + ' of ' + days.length + ' archived ' + (days.length === 1 ? 'day' : 'days');
        const sr1 = element('span', seenCell.title, 'sr'); seenCell.append(sr1);
        tr.append(info, seenCell);
        if (label) for (const k of keys) {
          const known = label[k] != null, td = element('td', undefined, 'num' + (known ? '' : ' na'));
          if (known) td.textContent = format.format(label[k]); else td.append(element('span', 'n/a', 'sr'));
          td.dataset.k = short[k];
          tr.append(td);
        } else { const td = element('td', 'Nutrition not archived', 'nolabel'); td.colSpan = 4; tr.append(td); }
        const act = element('td', undefined, 'act'); act.append(button('Log', () => openEditor({name, group, station, ...label}, null, label), 'Log ' + name, 'logbtn'));
        tr.append(act); body.append(tr);
      }
    }
    if (!rows) continue;
    table.append(body);
    const h3 = element('h3'); h3.append(element('span', group), element('small', plural(rows, 'item') + (q ? ' matching' : '')));
    section.append(h3, table); out.append(section);
  }
  $('count').textContent = count + (count === 1 ? ' item shown' : ' items shown');
  if (!count) out.append(element('div','No items match this search.','empty'));
}

function renderLog() {
  const entries = getEntries(), aggregate = totals(entries), out = $('entries');
  $('totals').replaceChildren(...keys.map(k => {
    const {known, sum, missing} = aggregate[k], metric = element('div', undefined, entries.length && !known ? 'unk' : '');
    metric.append(element('dt', names[k]), element('dd', entries.length && !known ? 'n/a' : format.format(sum) + (k === 'kcal' ? '' : ' g') + (known && missing ? '+' : '')));
    return metric;
  }));
  $('plate-link').textContent = entries.length ? 'My plate (' + entries.length + ')' : 'My plate';
  const unknown = entries.filter(e => keys.some(k => e[k] == null)).length;
  $('total-note').textContent = unknown ? unknown + (unknown === 1 ? ' entry has' : ' entries have') + ' missing values. Totals show known amounts only.' : '';
  out.replaceChildren();
  if (!entries.length) out.append(element('p','Nothing logged for this date yet. Pick a menu item or add your own.','empty'));
  for (const [i,e] of entries.entries()) {
    const row = element('div',undefined,'entry'), info = element('div', undefined, 'einfo'), controls = element('div',undefined,'entry-controls');
    info.append(element('span', e.name, 'nm'));
    info.append(element('small',format.format(e.quantity) + (e.quantity === 1 ? ' portion' : ' portions') + (e.serving ? ' · '+e.serving : '') + (e.group ? ' · '+e.group : '')));
    info.append(element('span', e.source === 'NetNutrition' ? 'NetNutrition' : 'Manual', 'badge ' + (e.source === 'NetNutrition' ? 'nn' : 'man')));
    const macros = element('p', undefined, 'macros');
    for (const k of keys) { const v = e[k] == null ? null : e[k] * e.quantity; macros.append(element('span', (v == null ? 'n/a' : format.format(v)) + ' ' + short[k], v == null ? 'na' : '')); }
    macros.setAttribute('aria-label', 'Totals for this entry: ' + keys.map(k => names[k] + ' ' + (e[k] == null ? 'unknown' : format.format(e[k] * e.quantity))).join(', '));
    controls.append(button('Edit',()=>openEditor(e,i,e.source === 'NetNutrition' ? e : null),'Edit '+e.name),
      button('Remove',()=>{ entries.splice(i,1); save(entries); ($('entries').querySelector('button') || $('custom')).focus(); },'Remove '+e.name));
    row.append(info,macros,controls); out.append(row);
  }
}
function save(entries) {
  logs[selected] = entries;
  let failed = false;
  try { localStorage.setItem(storageKey, JSON.stringify(logs)); } catch { failed = true; }
  renderLog(); renderLogged(); renderCalendar();
  if (failed) $('total-note').textContent += ' This browser could not save the log. Changes will be lost on reload.';
}
function openEditor(item = {}, index = null, label = null) {
  editing = {item, index}; originalLabel = label;
  $('editor-title').textContent = index == null ? 'Log food' : 'Edit food';
  const note = $('editor-note');
  note.replaceChildren(document.createTextNode((item.group ? item.group+' · '+item.station+' · ' : '')+niceDate(selected)+'. '));
  const link = element('a', 'Look up NetNutrition ↗');
  link.href = 'https://netnutrition.cbord.com/nn-prod/WLU'; link.target='_blank'; link.rel='noopener';
  if (label) note.append('Archived NetNutrition label. ');
  note.append(link);
  for (const key of ['name','quantity','serving',...keys]) f.elements[key].value = item[key] ?? (key === 'quantity' ? 1 : '');
  editor.showModal();
}
f.addEventListener('submit',e => {
  e.preventDefault();
  const {item,index} = editing, fd = new FormData(f), data = {...item, name: fd.get('name').trim(), serving: fd.get('serving').trim(), quantity: Number(fd.get('quantity'))};
  if (!data.name) { f.elements.name.setCustomValidity('Enter a food name.'); f.reportValidity(); return; }
  for (const key of keys) data[key] = fd.get(key) === '' ? null : Number(fd.get(key));
  data.source = originalLabel && data.name === item.name && data.serving === originalLabel.serving && keys.every(k=>data[k] === (originalLabel[k] ?? null)) ? 'NetNutrition' : 'Manual';
  const entries = getEntries();
  if (index == null) entries.push(data); else entries[index] = data;
  editor.close();
  save(entries);
  if (index != null) $('entries').querySelectorAll('button')[index * 2]?.focus();
});
f.elements.name.addEventListener('input', () => f.elements.name.setCustomValidity(''));
$('cancel').onclick = () => editor.close();
$('custom').onclick = () => openEditor();
$('today').onclick = () => setDate(localDate());
$('yesterday').onclick = () => setDate(localDate(-1));
$('prev').onclick = () => setDate(shift(selected, -1));
$('next').onclick = () => setDate(shift(selected, 1));
dateInput.onchange = () => setDate(dateInput.value);
$('search').oninput = renderMenu;
matchMedia('(min-width:1100px)').onchange = e => { if (e.matches) $('cal-wrap').open = true; };
setDate(selected, false);
try {
  const response = await fetch('./data/archive.json');
  if (!response.ok) throw new Error('Archive request failed');
  archive = await response.json();
  if (archive.version !== 1 || !archive.days) throw new Error('Invalid archive');
  indexArchive();
} catch {
  archive = undefined; sourceError = true;
}
setDate(!dateTouched && archive && !archive.days[selected] && !getEntries().length && archive.days[localDate()] ? localDate() : selected, false);
