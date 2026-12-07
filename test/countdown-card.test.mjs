import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.TZ = 'Europe/Lisbon';
globalThis.window = {};
const elements = new Map();
globalThis.customElements = {
  define: (name, element) => elements.set(name, element),
  get: (name) => elements.get(name),
};
await import('../src/countdown-card.js');
const { _processEvents, _nextOccurrence, _onIconPicked, _renderIconField } =
  elements.get('countdown-card').prototype;

function nextOccurrence(t, now, event) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(now) });
  const [result] = _processEvents.call({
    config: {},
    _allEvents: () => [event],
    _nextOccurrence,
  });
  return result.targetDate;
}

test('future biweekly event starts on its configured date', (t) => {
  const next = nextOccurrence(t, '2026-12-07T08:00', {
    date: '2026-12-21', recurring: 'weekly', interval: 2,
  });
  assert.deepEqual(next, new Date('2026-12-21T00:00'));
});

test('a timed biweekly event advances a full interval once it has passed', (t) => {
  const next = nextOccurrence(t, '2026-12-07T09:01', {
    date: '2026-12-07 09:00', recurring: 'weekly', interval: 2,
  });
  assert.deepEqual(next, new Date('2026-12-21T09:00'));
});

test('monthly recurrence uses the last day of a short month', (t) => {
  const next = nextOccurrence(t, '2026-02-01T08:00', {
    date: '2026-01-31', recurring: 'monthly',
  });
  assert.deepEqual(next, new Date('2026-02-28T00:00'));
});

test('a recurrence keeps the configured local time after the DST shift', (t) => {
  const next = nextOccurrence(t, '2026-03-30T00:00', {
    date: '2026-03-29 01:30', recurring: 'daily',
  });
  assert.deepEqual(next, new Date('2026-03-30T01:30'));
});

test('the icon field falls back to text and accepts picker selections', () => {
  const form = { _formIcon: 'calendar', _onIconPicked };
  assert.match(_renderIconField.call(form).strings.join(''), /<input type="text"/);

  customElements.define('ha-icon-picker', class {});
  const picker = _renderIconField.call(form);
  assert.match(picker.strings.join(''), /<ha-icon-picker/);
  picker.values[1].call(form, { detail: { value: 'mdi:bike' } });
  assert.equal(_renderIconField.call(form).values[0], 'mdi:bike');

  picker.values[1].call(form, { detail: { value: 'mdi:' } });
  assert.equal(_renderIconField.call(form).values[0], 'mdi:calendar');
});

const card = elements.get('countdown-card').prototype;

function calendarRows(t, now, rows, events) {
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['Date'], now: new Date(now) });
  return card._allEvents.call({
    config: { events: rows },
    _calendars: { 'calendar.home': { events } },
  });
}

const BINS = [
  { summary: 'Garbage', start: { date: '2026-12-07' }, end: { date: '2026-12-08' } },
  { summary: 'Dentist', start: { dateTime: '2026-12-07T15:00:00+00:00' } },
  { summary: 'garbage collection', start: { date: '2026-12-21' } },
  { summary: 'Yoga', start: { dateTime: '2026-12-07T07:00:00+00:00' } },
];

test('a calendar row counts down to the next matching event, all-day today included', (t) => {
  const [row] = calendarRows(t, '2026-12-07T08:00',
    [{ name: 'Bins', calendar_entity: 'calendar.home', match: 'GARBAGE' }], BINS);
  assert.equal(row.date, '2026-12-07');
  assert.equal(row.recurring, false);
});

test('a calendar row skips events that have started and moves to the next one', (t) => {
  const [row] = calendarRows(t, '2026-12-07T08:00',
    [{ name: 'Next', calendar_entity: 'calendar.home', match: 'yoga' }], BINS);
  assert.equal(row.date, '');
  const [any] = calendarRows(t, '2026-12-08T00:00',
    [{ name: 'Next', calendar_entity: 'calendar.home' }], BINS);
  assert.equal(any.date, '2026-12-21');
});

test('a timed calendar event keeps its local time', (t) => {
  const [row] = calendarRows(t, '2026-12-07T08:00',
    [{ name: 'Dentist', calendar_entity: 'calendar.home', match: 'dentist' }], BINS);
  assert.equal(row.date, '2026-12-07 15:00');
});

test('saving a calendar row keeps the calendar and drops the fixed date', () => {
  const form = Object.create(card);
  form._resetForm();
  form._loadEventIntoForm({ name: 'Bins', calendar_entity: 'calendar.home', match: 'Garbage', icon: 'delete' });
  const evt = form._buildEventFromForm();
  assert.equal(evt.calendar_entity, 'calendar.home');
  assert.equal(evt.match, 'Garbage');
  assert.equal(evt.date, undefined);
  assert.equal(evt.recurring, undefined);
});

test('calendars are fetched once per entity and not again while fresh', async () => {
  const calls = [];
  const self = Object.assign(Object.create(card), {
    config: { events: [
      { name: 'A', calendar_entity: 'calendar.home' },
      { name: 'B', calendar_entity: 'calendar.home', match: 'x' },
      { name: 'C', date: '2026-12-25' },
    ] },
    _calendars: {},
    _hass: { callApi: async (method, path) => { calls.push(path); return BINS; } },
    requestUpdate() {},
  });
  self._refreshCalendars();
  self._refreshCalendars();
  await new Promise(r => setTimeout(r, 0));
  self._refreshCalendars();
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^calendars\/calendar\.home\?start=/);
  assert.equal(self._calendars['calendar.home'].events.length, 4);
  self._refreshCalendars(['calendar.home']);
  assert.equal(calls.length, 2);
});

test('a calendar row keeps its display format when it moves to the next event', (t) => {
  const row = { name: 'Bins', calendar_entity: 'calendar.home', match: 'garbage' };
  const [first] = calendarRows(t, '2026-12-07T08:00', [row], BINS);
  const [next] = calendarRows(t, '2026-12-08T08:00', [row], BINS);
  assert.notEqual(first.date, next.date);
  const self = { config: { card_id: 'c1' } };
  assert.equal(card._evtKey.call(self, first), card._evtKey.call(self, next));
});
