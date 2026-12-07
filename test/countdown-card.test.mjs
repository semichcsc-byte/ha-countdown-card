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
