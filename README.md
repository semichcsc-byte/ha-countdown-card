# Countdown Card & Timer for Home Assistant

[![Available in HACS](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://hacs.xyz/)

A clean, native-looking countdown card for Home Assistant. Track birthdays, holidays, vacations, and any important dates right on your dashboard. Now also includes a **Timer Card** for quick countdown timers and **Waze Travel Time** integration.

![Countdown Card](screenshot-countdown.png)

![Timer Card](screenshot-timer.png)

## Inspiration

The visual style of this card was inspired by the excellent [Countdown – Day Counter: Timer & Widget](https://apps.apple.com/us/app/countdown/id1403367428) iOS app by **Find Appiness LLC**. If you use iOS, go buy their app — it's fantastic and well worth supporting.

This is **not** a direct copy. The codebase is written entirely from scratch for Home Assistant, and many features are original to this project — including the inline visual editor, HA dashboard persistence via WebSocket, the format cycling tap interaction, recurring event logic (daily/weekly/monthly), and the year/month calendar picker. It's a free, open-source card that brings a similar aesthetic to your HA dashboard, with its own ideas on top.

## Features

- **Colored row backgrounds** — each event gets a vibrant full-width colored row
- **Countdown & count-up** — see days left or days since an event
- **Tap to cycle format** — tap the number to switch between days, weeks, months, years, and detailed breakdown (2y 3m 14d)
- **Add events directly from the card** — tap the + button, no need to edit YAML
- **Edit & delete** — tap any event to modify or remove it
- **Synced across devices** — events are saved to the dashboard config, visible on all devices
- **Recurring events** — daily, weekly, monthly, or yearly, with an optional interval (e.g. every 2 weeks)
- **Visual editor** — full GUI editor in HA edit mode (calendar picker, icon picker, color picker)
- **Year/month picker** — navigate the calendar quickly
- **Upcoming/Past sections** — clear visual separation
- **Material Design icons** — any `mdi:` icon from the [MDI library](https://pictogrammers.com/library/mdi/), with presets and a searchable Home Assistant picker (or free-text entry when the picker is unavailable)
- **"X years ago" display** — recurring events show years elapsed (e.g. "36 years ago" for birthdays)
- **Time support** — countdown to a specific hour (e.g. "7h 25m left")
- **Row styles** — solid (vibrant), soft (subtle tint), or minimal (accent bar only)
- **Progress bar** — optional visual progress indicator on each row (drain or fill mode)
- **Progress bar opacity** — adjustable opacity (5%–60%) for the progress bar
- **Show/hide date** — toggle the date line under event names
- **Customizable** — hide labels, hide add button, custom date format
- **Format persistence** — your chosen display format is remembered across reloads
- **Timer card included** — set quick countdown timers (30s to 2h or custom) with play/pause/reset
- **Waze travel time** — show live travel time, distance, and route on any event row
- **Lightweight** — single JS file, no external dependencies

<!-- ha-marketplace:exclude-start -->
## Installation

### Home Assistant Marketplace (2026.11 or newer)

[![Open Countdown Card & Timer in the Home Assistant Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=semichcsc-byte&repository=ha-countdown-card&category=plugin)

1. Open the repository with the button above, or search for **Countdown Card** in the Marketplace.
2. Install it and reload the Home Assistant page.
3. Go to any dashboard → Edit → **+ Add Card** → search for **Countdown Card** or **Countdown Timer Card**.
4. For Countdown Card, use **+ New Countdown** to start adding events.

The Marketplace uses the same default catalog as HACS. Existing HACS installations
migrate automatically; do not install a second copy. Both cards are bundled in
`countdown-card.js`, which is registered automatically as a JavaScript module.
For YAML-managed resources, use the URL shown in the install dialog:
`/local/community/ha-countdown-card/countdown-card.js`.

### HACS (Home Assistant 2026.10 and earlier)

[Open this repository in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=semichcsc-byte&repository=ha-countdown-card&category=plugin).

1. Open **HACS**
2. Search for **Countdown Card** and download it
3. Reload the Home Assistant page
4. Go to any dashboard → Edit → **+ Add Card** → search for **Countdown Card** or **Countdown Timer Card**
5. For Countdown Card, use the **+ New Countdown** button to start adding events

This repository is included in the default HACS catalog, so there is no need to add a custom repository. A Home Assistant restart is not required.

### Manual

1. Download `countdown-card.js` from the [latest release](../../releases/latest)
2. Copy it to your `config/www/` folder
3. Go to **Settings → Dashboards → Resources → Add Resource**
   - URL: `/local/countdown-card.js`
   - Type: JavaScript Module

<!-- ha-marketplace:exclude-end -->

## Usage

### Adding events

Just tap the **+ New Countdown** button on the card. Fill in the name, pick a date, choose a color and icon, and tap Save. Done — it's synced everywhere.

Tap any existing event to edit or delete it.

### YAML configuration

```yaml
type: custom:countdown-card
title: My Events
show_past: true
show_labels: true          # set false to hide Upcoming/Past headers
show_add: true             # set false to hide the + New Countdown button
show_date: true            # set false to hide the date line under event names
show_progress: false       # set true to show progress bar on upcoming events
progress_mode: drain       # drain (shrinks) or fill (grows as event approaches)
progress_opacity: 0.15     # progress bar opacity (0.05 to 0.6)
date_format: DD/MM/YYYY    # custom date format (leave empty for auto)
row_style: solid           # solid | soft | minimal
events:
  - name: Summer Vacation
    date: "2026-08-01"
    icon: airplane
    color: "#1565C0"
  - name: "Sarah's Birthday"
    date: "1990-03-15"
    icon: cake
    color: "#7B1FA2"
    recurring: yearly
  - name: Pay Rent
    date: "2026-05-01"
    icon: home
    color: "#6A1B9A"
    recurring: monthly
  - name: Garbage Collection
    date: "2026-04-06"
    icon: delete
    color: "#2E7D32"
    recurring: weekly
    interval: 2
  - name: Friday Lunch
    date: "2026-04-10 12:00"
    icon: food
    color: "#FF5722"
  - name: Go to Work
    date: "2026-04-10 09:00"
    icon: briefcase
    color: "#1565C0"
    recurring: daily
    waze_entity: sensor.waze_home_to_work
```

### Card options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `title` | string | `Countdowns` | Card header. Set to `false` to hide |
| `show_past` | boolean | `true` | Show events that have already passed |
| `show_labels` | boolean | `true` | Show Upcoming/Past section headers |
| `show_add` | boolean | `true` | Show the "+ New Countdown" button |
| `date_format` | string | auto | Custom date format (see below) |
| `row_style` | string | `solid` | Row background style: `solid`, `soft`, or `minimal` |
| `show_date` | boolean | `true` | Show the date line under event names |
| `show_progress` | boolean | `false` | Show a progress bar on upcoming event rows |
| `progress_mode` | string | `drain` | Progress bar mode: `drain` (shrinks) or `fill` (grows) |
| `progress_opacity` | number | `0.15` | Progress bar opacity (`0.05` to `0.6`) |
| `editable` | boolean | `true` | Allow adding/editing events from the card. Set `false` for read-only |
| `strings` | object | — | Override labels for localization (see below) |
| `events` | list | required | List of events |

### Event options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | string | required | Event name |
| `date` | string | required | Date in `YYYY-MM-DD` or `YYYY-MM-DD HH:MM` format |
| `icon` | string | `calendar` | Any [Material Design Icon](https://pictogrammers.com/library/mdi/) name (with or without `mdi:` prefix). The visual editor includes presets and a searchable picker, with a free-text fallback. |
| `color` | string | auto | Color as hex (e.g. `#C62828`) |
| `recurring` | string | `false` | `daily`, `weekly`, `monthly`, or `yearly` |
| `interval` | number | `1` | Repeat every N periods, e.g. `recurring: weekly` + `interval: 2` = every other week. The first occurrence is `date` |
| `waze_entity` | string | — | Waze Travel Time sensor entity (e.g. `sensor.waze_home_to_work`) |
| `calendar_entity` | string | — | Take the date from a Home Assistant calendar instead of `date` (see below) |
| `match` | string | — | With `calendar_entity`, only use events whose title contains this text (case-insensitive) |

Monthly and yearly events use the last day of the target month if it does not contain the original day (e.g. January 31 repeats on February 28 in a non-leap year).

### Calendar events

A row can count down to the next event in a Home Assistant calendar instead of a fixed date:

```yaml
- name: Garbage Collection
  calendar_entity: calendar.home
  match: Garbage   # optional, matches the event title
  icon: delete
  color: "#2E7D32"
```

- The row shows the next matching event that has not started yet; all-day events count until the end of their day
- Once it passes, the row moves on to the following one. Recurrence comes from the calendar, so `date`, `recurring` and `interval` are ignored
- The row is hidden while the calendar has no matching event in the next year
- The calendar is read when the card loads, when the calendar changes, and every 15 minutes
- In the form editor, fill in **Calendar** to switch a row to this mode

### Date format tokens

| Token | Output | Example |
|-------|--------|---------|
| `DD` | Day (zero-padded) | 07 |
| `D` | Day | 7 |
| `MM` | Month (zero-padded) | 04 |
| `M` | Month | 4 |
| `MMM` | Month (short) | Apr |
| `MMMM` | Month (full) | April |
| `YYYY` | Year (4-digit) | 2026 |
| `YY` | Year (2-digit) | 26 |
| `ddd` | Weekday (short) | Mon |

Examples: `DD/MM/YYYY` → 07/04/2026, `D MMM YYYY` → 7 Apr 2026, `YYYY-MM-DD` → 2026-04-07

Leave empty for automatic formatting based on browser locale.

### Waze Travel Time

You can link any event to a Waze Travel Time sensor to show live travel duration, distance, and route on the row:

```yaml
- name: Go to Work
  date: "2026-04-10 09:00"
  icon: briefcase
  color: "#1565C0"
  recurring: daily
  waze_entity: sensor.waze_home_to_microsoft
```

The row will display something like: **24 min · 26.6 km** via A16; IC19

- Requires the [Waze Travel Time](https://www.home-assistant.io/integrations/waze_travel_time/) integration
- The entity picker is available in the form editor (tap + or edit an event)
- Travel time updates automatically when HA updates the sensor
- Works with any row style (solid, soft, minimal)

### Time support

You can add a specific time to any event. When the event is less than 24 hours away, the card shows hours and minutes instead of "0 days":

```yaml
- name: Friday Lunch
  date: "2026-04-10 12:00"
  icon: food
  color: "#FF5722"
```

Shows: **7h 25m left** → **3h 10m left** → **45m left**

- The form editor includes an optional time picker (HH:MM)
- Events without a time work exactly as before
- Works with recurring events (e.g. daily standup at 9am)

### Row styles

| Style | Description |
|-------|-------------|
| `solid` (default) | Full colored background, white text |
| `soft` | Subtle colored tint (~20% opacity), theme text colors |
| `minimal` | Neutral background with colored accent bar |

Use `soft` or `minimal` to blend better with themes like Frosted Glass.

### Localization

Override any label to use your own language:

```yaml
type: custom:countdown-card
strings:
  today: "Hoje!"
  left: "restam"
  ago: "atrás"
  day: "dia"
  days: "dias"
  weeks: "semanas"
  month: "mês"
  months: "meses"
  year: "ano"
  years: "anos"
  turns: "faz"
  upcoming: "Próximos"
  past: "Passados"
  today_label: "hoje"
```

### Read-only mode

Set `editable: false` to disable inline editing — events can only be managed via the dashboard YAML editor:

```yaml
type: custom:countdown-card
editable: false
```

### Tap the countdown number

Tap the number on the right side of any event to cycle through display formats:

| # | Format | Example |
|---|--------|---------|
| 1 | Days | 107 days left |
| 2 | Weeks | 15.3 weeks left |
| 3 | Months | 3 months left |
| 4 | Years | 2 years left |
| 5 | Detail | 2y 3m 14d left |

---

## Timer Card

The package also includes a **Countdown Timer Card** — a quick-start timer you can use alongside or instead of the countdown card. No extra installation needed.

### Usage

```yaml
type: custom:countdown-timer-card
title: Timers
```

That's it! Add timers directly from the card UI:

- **Tap "+ New Timer"** to create a timer
- **Choose a duration** — manual input (h:m:s) or quick presets (30s, 1m, 2m, 5m, 10m, 15m, 30m, 45m, 1h, 2h)
- **Pick a color** for each timer
- **Play / Pause / Reset** controls on each timer
- **Progress bar** drains in real-time as the timer counts down
- **"Done!" blink** animation when a timer finishes
- **Persists across reloads** — timers are saved to localStorage
- **Tap name/time** to edit or delete a timer

### Timer card options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `title` | string | `Timers` | Card header. Set to `false` to hide |

---

## Development

```bash
git clone https://github.com/semichcsc-byte/ha-countdown-card.git
cd ha-countdown-card
npm install
npm run build       # build once
npm run watch       # rebuild on changes
node --test        # run the regression tests
```

The compiled card will be at `dist/countdown-card.js` (includes both countdown and timer cards).

## Credits

- **Design inspiration**: [Countdown](https://apps.apple.com/us/app/countdown/id1403367428) by Find Appiness LLC — an excellent iOS countdown app. The colored-row visual style comes from them; the rest is original.
- **Code**: Built entirely with [GitHub Copilot](https://github.com/features/copilot) (Claude). The human provided the ideas and vigorous button-clicking. The AI did the rest. 🤖

## License

MIT
