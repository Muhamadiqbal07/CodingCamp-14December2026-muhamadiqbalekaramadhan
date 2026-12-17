# Requirements Document

## Introduction

The Todo List Life Dashboard is a client-side, single-page web application built with HTML, CSS, and vanilla JavaScript. It serves as a personal productivity hub displayed in the browser, combining a greeting panel, a Pomodoro-style focus timer, a to-do list, and a quick-links launcher. All user data persists in the browser's Local Storage with no backend required. The app supports light and dark modes and is compatible with Chrome, Firefox, Edge, and Safari.

## Glossary

| Term | Definition |
|------|-----------|
| Dashboard | The single-page application rendered in the browser |
| Greeting Panel | The section displaying the user's name, current time, date, and a time-based greeting message |
| Focus Timer | A configurable countdown timer based on the Pomodoro technique |
| Pomodoro Duration | The configurable length (in minutes) of a single focus session; defaults to 25 minutes |
| Task | A single to-do item with a title, completion state, and creation timestamp |
| Quick Link | A user-defined shortcut consisting of a label and a URL |
| Local Storage | The browser's `localStorage` API used for all client-side persistence |
| Light Mode | The color theme with a light background and dark foreground |
| Dark Mode | The color theme with a dark background and light foreground |
| Active Mode | The currently applied color theme (Light or Dark) |
| Duplicate Task | A task whose title, after trimming whitespace, is identical (case-insensitive) to an existing incomplete task |

---

## Requirements

### Requirement 1: Greeting Panel

**User Story:** As a user, I want to see a personalized greeting with the current time and date so that the dashboard feels personal and contextually relevant.

#### Acceptance Criteria

1.1 THE Dashboard SHALL display the user's name, the current local time (hours, minutes, and seconds), and the current date (weekday, month, day, and year) in the Greeting Panel.

1.2 WHEN the minute changes, THE Dashboard SHALL update the displayed time without requiring a page reload.

1.3 WHEN the local hour is between 05:00 and 11:59, THE Dashboard SHALL display the greeting message "Good Morning".

1.4 WHEN the local hour is between 12:00 and 17:59, THE Dashboard SHALL display the greeting message "Good Afternoon".

1.5 WHEN the local hour is between 18:00 and 20:59, THE Dashboard SHALL display the greeting message "Good Evening".

1.6 WHEN the local hour is between 21:00 and 23:59 or between 00:00 and 04:59, THE Dashboard SHALL display the greeting message "Good Night".

1.7 WHEN the user enters a custom name and saves it, THE Dashboard SHALL persist the name in Local Storage and display it in all subsequent greetings.

1.8 IF no custom name has been saved, THEN THE Dashboard SHALL display a default placeholder name (e.g., "Friend") in the greeting.

---

### Requirement 2: Focus Timer

**User Story:** As a user, I want a configurable Pomodoro focus timer with start, stop, and reset controls so that I can manage focused work sessions.

#### Acceptance Criteria

2.1 THE Dashboard SHALL display a countdown timer initialized to the configured Pomodoro Duration in the Focus Timer panel.

2.2 WHEN the user clicks Start, THE Dashboard SHALL begin counting down the timer once per second.

2.3 WHEN the user clicks Stop, THE Dashboard SHALL pause the countdown at the current remaining time.

2.4 WHEN the user clicks Reset, THE Dashboard SHALL stop the countdown and restore the timer to the configured Pomodoro Duration.

2.5 WHEN the countdown reaches 00:00, THE Dashboard SHALL stop the timer automatically and display an in-page banner notification informing the user the session is complete. The banner SHALL be dismissible by the user clicking a close control.

2.6 WHEN the user sets a custom Pomodoro Duration (a positive integer number of minutes) and saves it, THE Dashboard SHALL persist the value in Local Storage and use it as the initial timer value for all future sessions.

2.7 IF the user enters an invalid Pomodoro Duration (a value that is not a whole number greater than zero, or is empty), THEN THE Dashboard SHALL reject the input, display an inline validation message, and retain the previous valid duration.

2.8 WHILE the timer is counting down, THE Dashboard SHALL disable the duration input field and its associated Save button.

---

### Requirement 3: To-Do List

**User Story:** As a user, I want to add, edit, complete, delete, and sort tasks that persist across sessions so that I can track my work reliably.

#### Acceptance Criteria

3.1 WHEN the user submits a non-empty task title, THE Dashboard SHALL add a new Task to the list and save it to Local Storage.

3.2 IF the user submits a task title that matches an existing incomplete Task (case-insensitive, whitespace-trimmed), THEN THE Dashboard SHALL reject the input and display a duplicate-warning message without adding the task.

3.3 IF the user submits an empty or whitespace-only task title, THEN THE Dashboard SHALL reject the input and display a validation message without adding a task.

3.4 WHEN the user clicks the edit control on a Task, THE Dashboard SHALL allow the user to modify the task title inline and save the change to Local Storage when the user confirms the edit by pressing Enter or clicking a dedicated Save icon. Pressing Escape SHALL discard the edit and restore the previous title.

3.5 IF the user saves an edited task title that is empty or whitespace-only, THEN THE Dashboard SHALL discard the edit and restore the previous title.

3.6 WHEN the user marks a Task as done, THE Dashboard SHALL visually distinguish the completed task (e.g., strikethrough) and update its completion state in Local Storage.

3.7 WHEN the user marks a completed Task as undone, THE Dashboard SHALL remove the completed visual treatment and update its completion state in Local Storage.

3.8 WHEN the user clicks the delete control on a Task, THE Dashboard SHALL remove the task from the list and from Local Storage.

3.9 WHEN the user selects a sort option, THE Dashboard SHALL reorder the visible task list according to the selected criterion. The sort order is applied as a view-only transformation and does not alter the underlying stored data order.

3.10 THE Dashboard SHALL support at least the following sort options: by creation date (newest first, oldest first), alphabetical (A–Z, Z–A), and by completion status (incomplete first).

3.11 THE Dashboard SHALL load and render all persisted Tasks from Local Storage on page load.

---

### Requirement 4: Quick Links

**User Story:** As a user, I want to save and launch favorite website shortcuts directly from the dashboard so that I can navigate quickly without typing URLs.

#### Acceptance Criteria

4.1 WHEN the user provides a label and a valid URL and clicks Add, THE Dashboard SHALL save the Quick Link to Local Storage and display it as a clickable button.

4.2 IF the user submits a Quick Link with an empty label or empty URL, THEN THE Dashboard SHALL reject the input and display a validation message.

4.3 IF the user submits a URL that does not begin with `http://` or `https://`, THEN THE Dashboard SHALL automatically prepend `https://` before saving. IF the resulting URL is still not a valid URL (i.e., it cannot be parsed by the browser's URL constructor), THEN THE Dashboard SHALL reject the input and display a validation message.

4.4 WHEN the user clicks a Quick Link button, THE Dashboard SHALL open the associated URL in a new browser tab with `rel="noopener noreferrer"` set on the anchor element.

4.5 WHEN the user clicks the delete control on a Quick Link, THE Dashboard SHALL remove it from the display and from Local Storage.

4.6 THE Dashboard SHALL load and render all persisted Quick Links from Local Storage on page load.

---

### Requirement 5: Light / Dark Mode

**User Story:** As a user, I want to toggle between light and dark color themes so that I can use the dashboard comfortably in different lighting conditions.

#### Acceptance Criteria

5.1 THE Dashboard SHALL provide a toggle control to switch between Light Mode and Dark Mode.

5.2 WHEN the user activates the toggle, THE Dashboard SHALL switch the Active Mode immediately without a page reload.

5.3 WHEN the user switches the Active Mode, THE Dashboard SHALL persist the selection in Local Storage.

5.4 WHEN the Dashboard loads, THE Dashboard SHALL restore the previously saved Active Mode from Local Storage.

5.5 IF no Active Mode has been saved, THEN THE Dashboard SHALL apply the user's OS-level color-scheme preference (`prefers-color-scheme`) as the default Active Mode.

---

### Requirement 6: Data Persistence and Integrity

**User Story:** As a user, I want all my settings and data to survive page reloads and browser restarts so that I never lose my work.

#### Acceptance Criteria

6.1 THE Dashboard SHALL store all user data (tasks, quick links, Pomodoro duration, name, and theme preference) exclusively in the browser's Local Storage API.

6.2 WHEN the Dashboard loads, THE Dashboard SHALL read all stored data from Local Storage and restore the UI to the last saved state.

6.3 IF Local Storage is unavailable or throws an exception, THEN THE Dashboard SHALL display a persistent warning banner informing the user that data will not be saved. All CRUD operations (tasks, quick links, settings) SHALL continue to work in-memory for the current session, but no data will survive a page reload.

---

### Requirement 7: Technical Constraints and File Structure

**User Story:** As a developer, I want the project to follow a clean, constraint-defined file structure so that the codebase is easy to maintain.

#### Acceptance Criteria

7.1 THE Dashboard SHALL be implemented using only HTML, CSS, and vanilla JavaScript with no third-party frameworks or libraries.

7.2 THE Dashboard SHALL include exactly one CSS file located at `css/style.css`.

7.3 THE Dashboard SHALL include exactly one JavaScript file located at `js/app.js`.

7.4 THE Dashboard SHALL function correctly as a standalone file opened directly in a browser (file:// protocol) without requiring a local server.

7.5 THE Dashboard SHALL render and function correctly in the latest stable versions of Chrome, Firefox, Edge, and Safari (releases from 2022 onward; specifically, Safari 15.4+ is the minimum Safari version required).
