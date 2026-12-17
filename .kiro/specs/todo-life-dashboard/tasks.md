# Implementation Plan: Todo List Life Dashboard

## Overview

Build the complete single-page dashboard in three passes: foundation (file structure, storage, AppState), feature modules (theme, greeting, timer, todo, links), then boot wiring and cross-browser polish. Each parent task groups logically related subtasks; only leaf subtasks appear in the dependency graph.

## Tasks

- [x] 1. Set up project file structure
  - [ ] 1.1. Create `index.html` with semantic HTML skeleton (doctype, `<html lang>`, `<head>`, `<body>`)
    _Requirements: 7.1, 7.4_
  - [ ] 1.2. Create `css/style.css` as an empty file and add a `<link>` to it in `index.html`
    _Requirements: 7.2_
  - [ ] 1.3. Create `js/app.js` as an empty file and add it as a `<script defer>` at the bottom of `<body>`
    _Requirements: 7.3_

- [x] 2. Implement StorageService and AppState
  - [ ] 2.1. Write `StorageService` with `load(key)`, `save(key, value)`, and `isAvailable()` methods, all wrapped in try/catch; fall back to an in-memory map when `localStorage` throws
    _Requirements: 6.1, 6.3_
  - [ ] 2.2. Define the `AppState` object with default values (`name: "Friend"`, `theme: "light"`, `pomodoroDuration: 25`, `tasks: []`, `links: []`, `timer: { remaining, running, intervalId }`)
    _Requirements: 1.8, 2.1, 6.1_
  - [ ] 2.3. Write AppState setter functions (`setName`, `setTheme`, `setDuration`, `setTasks`, `setLinks`) that update the in-memory object and call `StorageService.save` with the matching `tld_*` key
    _Requirements: 6.1_
  - [ ] 2.4. Write `loadAllFromStorage()` boot function that reads all five `tld_*` keys and populates `AppState` before any module renders
    _Requirements: 6.2_

- [x] 3. Implement UIController shared utilities
  - [ ] 3.1. Write `showNotification(message, type)` that appends a toast element to the DOM and auto-removes it after 4 seconds
    _Requirements: 2.5_
  - [ ] 3.2. Write `showBanner(message)` that inserts a persistent dismissible banner at the top of the page, called at most once per load
    _Requirements: 6.3_
  - [ ] 3.3. Write `showError(fieldId, message)` that inserts an inline `<span class="error">` beneath the target input, and `clearError(fieldId)` to remove it
    _Requirements: 2.7, 3.2, 3.3, 4.2_

- [x] 4. Build HTML structure and base CSS
  - [ ] 4.1. Add header markup containing the app title and theme-toggle button
    _Requirements: 5.1_
  - [ ] 4.2. Add four widget `<section>` elements: `#greeting-panel`, `#focus-timer`, `#todo-list`, `#quick-links`
    _Requirements: 1.1, 2.1, 3.1, 4.1_
  - [ ] 4.3. Define CSS custom properties on `:root` for all color tokens (`--bg-primary`, `--bg-secondary`, `--bg-widget`, `--text-primary`, `--text-secondary`, `--accent`, `--accent-hover`, `--border`, `--shadow`, `--danger`, `--success`)
    _Requirements: 5.1, 5.2_
  - [ ] 4.4. Add `[data-theme="dark"]` overrides for every color token
    _Requirements: 5.2, 5.3_
  - [ ] 4.5. Implement the two-column CSS Grid layout for the four widgets; add a single-column media query for viewports narrower than 768px
    _Requirements: 7.5_
  - [ ] 4.6. Style the header, widget cards, buttons, inputs, and typography using the CSS token variables
    _Requirements: 7.5_

- [x] 5. Implement ThemeModule
  - [ ] 5.1. On init, read `AppState.theme`; if unset, check `window.matchMedia("(prefers-color-scheme: dark)")` and default accordingly
    _Requirements: 5.4, 5.5_
  - [ ] 5.2. Write `applyTheme(mode)` that sets `document.documentElement.dataset.theme` and updates the toggle button icon or label
    _Requirements: 5.2_
  - [ ] 5.3. Wire the theme-toggle button click handler to call `AppState.setTheme` and `applyTheme`; verify switch is immediate and persisted
    _Requirements: 5.2, 5.3_

- [x] 6. Implement GreetingModule
  - [ ] 6.1. Add markup inside `#greeting-panel`: greeting `<h1>`, time `<p>`, date `<p>`, and an inline name-edit form (input + save button, hidden by default)
    _Requirements: 1.1_
  - [ ] 6.2. Write `getGreeting(hour)` returning "Good Morning" (5-11), "Good Afternoon" (12-17), "Good Evening" (18-20), or "Good Night" (21-4)
    _Requirements: 1.3, 1.4, 1.5, 1.6_
  - [x] 6.3. Write `renderGreeting()` that reads `AppState.name`, calls `getGreeting`, formats time as HH:MM:SS and date as weekday, month day, year, and updates the DOM
    _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6_
  - [x] 6.4. Start a `setInterval` every 1 second that calls `renderGreeting()` to keep the displayed time (including seconds) current and update the greeting on minute boundaries
    _Requirements: 1.1, 1.2_
  - [ ] 6.5. Wire the name-edit form: on save, trim the value, write to `AppState` via `setName`, persist, and re-render; display "Friend" if no name is saved
    _Requirements: 1.7, 1.8_

- [x] 7. Implement TimerModule
  - [ ] 7.1. Add markup inside `#focus-timer`: countdown display, Start, Stop, Reset buttons, duration input, and Save Duration button
    _Requirements: 2.1, 2.2, 2.3, 2.4_
  - [ ] 7.2. Write `renderTimer()` that formats `AppState.timer.remaining` as MM:SS and disables the duration input while `running` is true
    _Requirements: 2.1, 2.8_
  - [ ] 7.3. Write `startTimer()` that records `targetTime = Date.now() + remaining * 1000`, starts a 1 000 ms interval, recomputes remaining from `targetTime - Date.now()` on each tick, and calls `renderTimer()`
    _Requirements: 2.2_
  - [ ] 7.4. On timer reaching 0: clear the interval, set `running = false`, call `showNotification("Session complete!")`, and restore display to the configured duration
    _Requirements: 2.5_
  - [ ] 7.5. Write `stopTimer()` that clears the interval, sets `running = false`, and calls `renderTimer()`
    _Requirements: 2.3_
  - [ ] 7.6. Write `resetTimer()` that calls `stopTimer()` and restores `remaining` to `AppState.pomodoroDuration * 60`
    _Requirements: 2.4_
  - [ ] 7.7. Wire Start, Stop, and Reset button click handlers to `startTimer`, `stopTimer`, and `resetTimer`
    _Requirements: 2.2, 2.3, 2.4_
  - [ ] 7.8. Write Save Duration handler: parse input as integer, reject values below 1 or above 999 or non-integer via `showError`, otherwise call `AppState.setDuration`, reset timer, and clear error
    _Requirements: 2.6, 2.7_

- [x] 8. Implement TodoModule
  - [ ] 8.1. Add markup inside `#todo-list`: task-title input, Add button, sort `<select>` with five options (newest, oldest, A-Z, Z-A, incomplete first), and an empty `<ul id="task-list">`
    _Requirements: 3.1, 3.10_
  - [ ] 8.2. Write `renderTaskList(criterion)` that calls `getSortedView`, clears the `<ul>`, and re-renders each task as a `<li>` with a checkbox, title span, Edit button, and Delete button
    _Requirements: 3.6, 3.9, 3.10, 3.11_
  - [ ] 8.3. Write `getSortedView(criterion)` returning a shallow-copied sorted array by the five criteria without touching `AppState.tasks`
    _Requirements: 3.9, 3.10_
  - [ ] 8.4. Write `addTask(title)`: trim, reject empty via `showError`, check case-insensitive duplicate among incomplete tasks via `showError`, generate id, push to `AppState.tasks`, call `setTasks`, call `renderTaskList`
    _Requirements: 3.1, 3.2, 3.3_
  - [ ] 8.5. Write `deleteTask(id)`: filter task out of `AppState.tasks`, call `setTasks`, call `renderTaskList`
    _Requirements: 3.8_
  - [ ] 8.6. Write `toggleTask(id)`: flip the `completed` boolean, call `setTasks`, call `renderTaskList`
    _Requirements: 3.6, 3.7_
  - [ ] 8.7. Write inline edit flow: Edit button replaces title `<span>` with a pre-filled `<input>` and Confirm button; on confirm, discard if empty, otherwise call `editTask(id, newTitle)` and re-render
    _Requirements: 3.4, 3.5_
  - [ ] 8.8. Wire Add button and Enter-key on task input to `addTask`; wire sort `<select>` change to re-call `renderTaskList` with the new criterion
    _Requirements: 3.1, 3.9_
  - [ ] 8.9. Apply completed-task style (strikethrough + reduced opacity) via a `.completed` CSS class toggled by `renderTaskList`
    _Requirements: 3.6, 3.7_

- [x] 9. Implement LinksModule
  - [ ] 9.1. Add markup inside `#quick-links`: label input, URL input, Add Link button, and an empty `<div id="links-grid">`
    _Requirements: 4.1_
  - [ ] 9.2. Write `renderLinks()` that clears `#links-grid` and builds one `<button>` per link with a delete icon; each button opens the URL in a new tab on click
    _Requirements: 4.4, 4.6_
  - [ ] 9.3. Write `addLink(label, url)`: validate non-empty label and URL via `showError`, prepend `https://` if the URL lacks a protocol, push to `AppState.links`, call `setLinks`, call `renderLinks`
    _Requirements: 4.1, 4.2, 4.3_
  - [ ] 9.4. Write `deleteLink(id)`: filter out of `AppState.links`, call `setLinks`, call `renderLinks`
    _Requirements: 4.5_
  - [ ] 9.5. Wire Add Link button click to `addLink`; wire delete icon clicks inside `#links-grid` to `deleteLink` via event delegation
    _Requirements: 4.1, 4.5_

- [x] 10. Boot sequence and localStorage degradation
  - [ ] 10.1. Write `boot()` on `DOMContentLoaded`: call `loadAllFromStorage()`, then init ThemeModule, GreetingModule, TimerModule, TodoModule, and LinksModule in order
    _Requirements: 6.2_
  - [ ] 10.2. In `boot()`, after `loadAllFromStorage()`, call `showBanner` if `StorageService.isAvailable()` returns false
    _Requirements: 6.3_

- [x] 11. Cross-browser compatibility and polish
  - [ ] 11.1. Add `crypto.randomUUID()` availability check; fall back to `Date.now().toString() + Math.random()` for browsers that do not support it
    _Requirements: 7.5_
  - [ ] 11.2. Open `index.html` as a `file://` URL in Chrome, Firefox, Edge, and Safari; verify all features work correctly in each
    _Requirements: 7.4, 7.5_
  - [ ] 11.3. Verify no console errors on load; confirm all five `tld_*` localStorage keys are written correctly using browser DevTools
    _Requirements: 6.1, 6.2_

## Notes

- All subtask IDs in the dependency graph use the decimal form (e.g. `1.1`). Parent tasks group related work but are not in the graph.
- Waves 0-2 are the foundation; waves 3-4 are the feature modules; wave 5 is boot wiring; wave 6 is polish.
- Tasks in the same wave have no dependency on each other and can be worked in any order.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3", "2.4", "3.1", "3.2", "3.3", "4.1", "4.2", "4.3", "4.4", "4.5", "4.6"] },
    { "id": 3, "tasks": ["5.1", "5.2", "5.3", "6.1", "6.2", "6.3", "6.4", "6.5", "7.1", "7.2", "7.3", "7.4", "7.5", "7.6", "7.7", "7.8", "8.1", "8.2", "8.3", "8.4", "8.5", "8.6", "8.7", "8.8", "8.9", "9.1", "9.2", "9.3", "9.4", "9.5"] },
    { "id": 4, "tasks": ["10.1", "10.2"] },
    { "id": 5, "tasks": ["11.1", "11.2", "11.3"] }
  ]
}
```
