# Design Document

## Overview

The Todo List Life Dashboard is a single HTML page (`index.html`) with one CSS file (`css/style.css`) and one JavaScript file (`js/app.js`). No build step, no server, no dependencies — the user opens `index.html` directly in their browser.

The page is divided into four widget panels arranged in a responsive CSS Grid layout. A fixed header carries the theme toggle. All state is held in a single in-memory `AppState` object and mirrored to `localStorage` on every mutation. On load, the app reads `localStorage` and rebuilds `AppState` before rendering.

### Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| State management | Single `AppState` object | No framework; one source of truth keeps sync simple |
| Persistence layer | `localStorage` with try/catch wrapper | Requirement 6.3 — graceful degradation if storage is blocked |
| Theme application | `data-theme` attribute on `<html>` | CSS custom properties scoped to `[data-theme="dark"]` avoid class-name collisions |
| Timer tick | `setInterval` at 1 000 ms, corrected against `Date.now()` | Prevents drift over long sessions |
| Duplicate detection | Case-insensitive, trimmed title match against incomplete tasks only | Requirement 3.2 — completed tasks may share a title when re-added |
| Sort | Computed view over `AppState.tasks` array; source array order unchanged | Requirement 3.9 — stored order is independent of display order |
| URL normalisation | Prepend `https://` when neither `http://` nor `https://` is present, then validate with `new URL()` | Requirement 4.3 |
| Quick Link anchor security | `rel="noopener noreferrer"` on every generated anchor | Requirement 4.4 |
| Session-complete notification | In-page dismissible banner via `showNotification` | Requirement 2.5 |

---

## Architecture

```mermaid
flowchart TD
    Browser -->|opens| index.html
    index.html -->|link| CSS[css/style.css]
    index.html -->|script| JS[js/app.js]

    subgraph js/app.js
        Boot[boot] --> Storage[StorageService]
        Boot --> AppState[AppState]
        Boot --> UI[UIController]

        AppState --> GreetingModule
        AppState --> TimerModule
        AppState --> TodoModule
        AppState --> LinksModule
        AppState --> ThemeModule

        GreetingModule --> UI
        TimerModule --> UI
        TodoModule --> UI
        LinksModule --> UI
        ThemeModule --> UI

        UI -->|reads/writes| AppState
        AppState -->|on change| Storage
        Storage -->|on load| AppState
    end

    Storage <-->|localStorage API| LocalStorage[(localStorage)]
```

The five feature modules are plain objects with init, render, and event-handler functions. They share `AppState` by reference — no event bus needed at this scale.

---

## File Structure

```
index.html
css/
  style.css
js/
  app.js
```

---

## Components and Interfaces

### StorageService

Wraps `localStorage` in a try/catch. All reads and writes go through here so the rest of the app never touches `localStorage` directly.

```
StorageService.load(key)          -> value | null
StorageService.save(key, value)   -> void
StorageService.isAvailable()      -> boolean
```

If `isAvailable()` returns `false`, `StorageService` falls back to an in-memory map and sets a flag that triggers the warning banner (Requirement 6.3).

### AppState

Single object holding all runtime state. Mutated only through setter functions that call `StorageService.save` after each change.

```js
AppState = {
  name:             string,       // default "Friend"
  theme:            "light"|"dark",
  pomodoroDuration: number,       // minutes, default 25
  tasks:            Task[],
  links:            QuickLink[],
  timer: {
    remaining:  number,           // seconds
    running:    boolean,
    intervalId: number|null,
  }
}
```

### GreetingModule

- Runs a `setInterval` every 1 second to keep the displayed time current (Requirement 1.1, 1.2). The DOM time display (hours, minutes, and seconds) updates on every tick; the greeting string is recomputed only on minute boundaries.
- Computes greeting string from `new Date().getHours()` on each tick. Mapping: 5–11 → "Good Morning", 12–17 → "Good Afternoon", 18–20 → "Good Evening", 21–23 and 0–4 → "Good Night" (Requirement 1.6).
- Renders name, time (formatted as `HH:MM:SS`), date, and greeting into the Greeting Panel DOM nodes (Requirement 1.1).
- Handles the inline name-edit form: on save, writes to `AppState.name` via setter.

### TimerModule

- Owns the countdown loop via `setInterval` at 1 000 ms.
- On each tick, computes `remaining = targetTime - Date.now()` to avoid drift.
- Exposes `start()`, `stop()`, `reset()` functions called by button event listeners.
- On reaching 0: clears interval, fires `showNotification("Session complete! 🎉", "success")`. The notification is an in-page dismissible banner; the user closes it by clicking its close control (Requirement 2.5).
- Validates duration input on save: accepts only whole-number integers in the range 1–999 (rejects decimals such as `25.5`, blanks, and zero) before writing to `AppState.pomodoroDuration` (Requirement 2.7).
- Disables both the duration `<input>` and its Save button while `AppState.timer.running === true` (Requirement 2.8).

### TodoModule

- `addTask(title)`: trims, validates empty (Requirement 3.3), checks duplicates against incomplete tasks (Requirement 3.2), pushes to `AppState.tasks`, saves.
- `editTask(id, newTitle)`: trims, validates empty (Requirement 3.5), updates in place, saves. The inline edit field is committed by pressing **Enter** or clicking the Save icon; pressing **Escape** cancels and restores the previous title without saving (Requirement 3.4).
- `toggleTask(id)`: flips `completed` boolean, saves.
- `deleteTask(id)`: splices from array, saves.
- `getSortedView(criterion)`: returns a sorted shallow copy without mutating `AppState.tasks`.
- `renderList()`: called after every mutation and on sort-select change.

Sort criteria mapping:

| Criterion | Sort logic |
|-----------|-----------|
| `newest` | Descending `createdAt` |
| `oldest` | Ascending `createdAt` |
| `alpha-az` | Ascending `title.toLowerCase()` |
| `alpha-za` | Descending `title.toLowerCase()` |
| `incomplete-first` | `completed === false` before `completed === true` |

### LinksModule

- `addLink(label, url)`: validates non-empty label and url (Requirement 4.2), normalises URL by prepending `https://` when no scheme is present, then validates the result with `new URL()` — if parsing throws, rejects the input with a validation message (Requirement 4.3), pushes to `AppState.links`, saves.
- `renderLinks()`: builds an anchor element per link with `target="_blank" rel="noopener noreferrer"` and a delete icon overlay (Requirement 4.4).

### ThemeModule

- On init: reads saved theme from `AppState.theme`; if none, checks `window.matchMedia("(prefers-color-scheme: dark)")` (Requirement 5.5).
- `applyTheme(mode)`: sets `document.documentElement.dataset.theme = mode` and updates toggle icon.
- `toggle()`: flips between `"light"` and `"dark"`, writes to `AppState.theme`, calls `applyTheme`.

### UIController

- Central `showNotification(message, type)`: injects a dismissible in-page banner at the top of the viewport with a close control. Auto-dismisses after 4 seconds if not manually closed. Used for session-complete (Requirement 2.5) and other transient feedback.
- `showBanner(message)`: injects a persistent top banner for the localStorage-unavailable warning (Requirement 6.3).
- `showError(fieldId, message)`: places an inline error `<span>` beneath the named input field; cleared on the next valid submission.

---

## Data Models

### Task

```js
{
  id:        string,   // crypto.randomUUID() or Date.now().toString()
  title:     string,
  completed: boolean,
  createdAt: number,   // Unix timestamp ms
}
```

### QuickLink

```js
{
  id:    string,
  label: string,
  url:   string,       // always starts with http:// or https://
}
```

### localStorage Keys

| Key | Value type | Description |
|-----|-----------|-------------|
| `tld_name` | string | Custom greeting name |
| `tld_theme` | `"light"` or `"dark"` | Active theme |
| `tld_duration` | number | Pomodoro duration in minutes |
| `tld_tasks` | JSON array of Task | All tasks |
| `tld_links` | JSON array of QuickLink | All quick links |

---

## Page Layout

```mermaid
graph TD
    Header["Header: theme toggle"]
    Greeting["Widget: Greeting Panel (name, time, date, greeting)"]
    Timer["Widget: Focus Timer (countdown, start/stop/reset, duration config)"]
    Todo["Widget: To-Do List (add input, sort select, task list)"]
    Links["Widget: Quick Links (label+url form, link buttons grid)"]

    Header --> Greeting
    Header --> Timer
    Header --> Todo
    Header --> Links
```

The four widgets use a CSS Grid two-column layout on wide viewports (768px and above) and a single column on narrow viewports. The Greeting and Timer panels occupy the left column; Todo and Quick Links occupy the right column.

---

## Error Handling

| Situation | Handling |
|-----------|---------|
| Empty task title | `showError` on task input; no task added |
| Duplicate task | `showError` with duplicate warning; no task added |
| Empty edit title | Discard edit, restore original title silently |
| Invalid Pomodoro duration | `showError` on duration input; duration unchanged |
| Empty quick-link label or URL | `showError` on the offending field |
| Malformed URL after `https://` prepend | `showError` on URL field; link not added (Requirement 4.3) |
| `localStorage` unavailable | `showBanner` once on load; all CRUD operations continue in-memory for the session but data is not persisted across reloads (Requirement 6.3) |
| Timer already running on Start click | Button disabled; no duplicate interval started |

---

## CSS Architecture

All color tokens are CSS custom properties declared on `:root` (light mode defaults) and overridden in `[data-theme="dark"]`. This keeps all theme logic in CSS with zero JavaScript color values.

```
:root {
  --bg-primary, --bg-secondary, --bg-widget
  --text-primary, --text-secondary
  --accent, --accent-hover
  --border, --shadow
  --danger, --success
}

[data-theme="dark"] {
  /* overrides for each token */
}
```

Responsive breakpoints:

- Less than 768px: single column, full-width widgets
- 768px and above: two-column grid

---

## Testing Strategy

This project has no test framework (NFR-1). Manual browser testing covers all acceptance criteria. The recommended test checklist maps one-to-one with the acceptance criteria:

- **Greeting**: verify each time-of-day message, verify name persistence across reload.
- **Timer**: start/stop/reset at mid-session, verify 00:00 triggers an in-page dismissible banner, verify the banner can be closed manually, verify invalid duration rejection (including decimals like `25.5`), verify input and Save button locked while running.
- **To-Do**: add/edit/delete/complete round-trip, verify Enter saves inline edit, verify Escape cancels without saving, verify duplicate rejection, verify all five sort orders, verify persistence across reload.
- **Quick Links**: add with and without protocol prefix, verify `not-a-url` after prepend is rejected with validation error, open in new tab, verify `rel="noopener noreferrer"` present in generated HTML, delete, persist across reload.
- **Theme**: toggle, reload to verify persistence, test on a system set to dark-preference with no saved theme.
- **Storage unavailable**: simulate by overriding `localStorage` in DevTools to throw on `setItem`; verify banner appears and in-memory operations continue.

Cross-browser smoke test: open `index.html` as `file://` in Chrome, Firefox, Edge, and Safari and verify layout and core interactions.

---

## Correctness Properties

### Property 1: All Criteria Verified by Manual Testing

This project uses only example-based manual verification. All behaviors are side-effecting UI operations (DOM updates, localStorage reads/writes, setInterval ticks). There are no pure functions with testable invariants under arbitrary input, so property-based testing does not apply. The manual test checklist in Testing Strategy maps one-to-one with the acceptance criteria.

**Validates: Requirements 1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 7.1**
