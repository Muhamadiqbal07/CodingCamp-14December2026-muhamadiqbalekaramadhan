# Todo Life Dashboard

A personal productivity dashboard built with pure HTML, CSS, and vanilla JavaScript — no frameworks, no build tools, no backend. Open `index.html` directly in your browser and start using it.

## Features

- **Greeting Panel** — Displays your name, the current time (hours, minutes, and seconds), today's date, and a time-based greeting (Good Morning / Afternoon / Evening / Night). The clock updates every second.
- **Focus Timer** — A configurable Pomodoro countdown timer with Start, Stop, and Reset controls. The session duration defaults to 25 minutes and can be changed and saved. An in-page banner notifies you when the session ends.
- **To-Do List** — Add, edit, complete, and delete tasks. Duplicate and empty inputs are rejected with inline validation. Tasks can be sorted by date, alphabetically, or by completion status.
- **Quick Links** — Save labeled URL shortcuts and launch them in a new tab with a single click. URLs without a scheme are automatically prefixed with `https://`.
- **Light / Dark Mode** — Toggle between themes at any time. The selection is remembered across sessions and defaults to your OS color-scheme preference if none has been saved.
- **Persistent Storage** — All data (tasks, links, timer duration, name, and theme) is stored in `localStorage`. Everything survives a page reload or browser restart with no server required.

## Project Structure

```
index.html        # Single HTML page (all markup)
css/
  style.css       # All styles, including light/dark theme variables
js/
  app.js          # All application logic (no dependencies)
```

## Getting Started

1. Clone or download the repository.
2. Open `index.html` in any modern browser (Chrome, Firefox, Edge, or Safari 15.4+).
3. Enter your name and start tracking your day.

No `npm install`, no build step, no server.

## Browser Compatibility

Tested against the latest stable versions of Chrome, Firefox, Edge, and Safari (Safari 15.4+ minimum). The app works over the `file://` protocol without a local server.

## Author

**Muhamad Iqbal Eka Ramadhan** — CodingCamp, December 2026
