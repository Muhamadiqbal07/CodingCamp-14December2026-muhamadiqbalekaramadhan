// ─── StorageService ──────────────────────────────────────────────────────────
// Wraps localStorage in try/catch. Falls back to an in-memory Map on any
// failure, and marks itself unavailable so callers can show a warning banner.

const StorageService = (() => {
  let _available = true;
  const _fallback = new Map();

  // Probe once at module initialisation.
  try {
    const probe = '__tld_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
  } catch (e) {
    _available = false;
  }

  function isAvailable() {
    return _available;
  }

  function load(key) {
    if (_available) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return null;
        return JSON.parse(raw);
      } catch (e) {
        _available = false;
        // Fall through to in-memory fallback
      }
    }
    const value = _fallback.get(key);
    return value !== undefined ? value : null;
  }

  function save(key, value) {
    if (_available) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return;
      } catch (e) {
        _available = false;
        // Fall through to in-memory fallback
      }
    }
    _fallback.set(key, value);
  }

  return { isAvailable, load, save };
})();

// ─── AppState ─────────────────────────────────────────────────────────────────
// Single source of truth for all runtime state. Mutated only through the
// setter functions below, which also persist each change to StorageService.

const AppState = {
  name: 'Friend',
  theme: 'light',
  pomodoroDuration: 25,
  tasks: [],
  links: [],
  timer: {
    remaining: 25 * 60, // seconds
    running: false,
    intervalId: null,
  },
};

// ─── AppState setters ─────────────────────────────────────────────────────────

function setName(value) {
  AppState.name = value;
  StorageService.save('tld_name', value);
}

function setTheme(value) {
  AppState.theme = value;
  StorageService.save('tld_theme', value);
}

function setDuration(value) {
  AppState.pomodoroDuration = value;
  AppState.timer.remaining = value * 60;
  StorageService.save('tld_duration', value);
}

function setTasks(value) {
  AppState.tasks = value;
  StorageService.save('tld_tasks', value);
}

function setLinks(value) {
  AppState.links = value;
  StorageService.save('tld_links', value);
}

// ─── loadAllFromStorage ───────────────────────────────────────────────────────
// Called once during boot before any module renders. Reads every tld_* key and
// populates AppState, leaving defaults in place for any key that is missing.

function loadAllFromStorage() {
  const name = StorageService.load('tld_name');
  if (name !== null) {
    AppState.name = name;
  }

  const theme = StorageService.load('tld_theme');
  if (theme !== null) {
    AppState.theme = theme;
  }

  const duration = StorageService.load('tld_duration');
  if (duration !== null) {
    AppState.pomodoroDuration = duration;
    // Only update remaining if the timer is not already counting down.
    if (!AppState.timer.running) {
      AppState.timer.remaining = duration * 60;
    }
  }

  const tasks = StorageService.load('tld_tasks');
  if (tasks !== null) {
    AppState.tasks = tasks;
  }

  const links = StorageService.load('tld_links');
  if (links !== null) {
    AppState.links = links;
  }
}

// ─── UIController ─────────────────────────────────────────────────────────────
// Shared UI utilities: toast notifications, warning banner, inline field errors.

const UIController = (() => {
  // Guard so showBanner never inserts more than one banner per page load.
  let _bannerShown = false;

  // 3.1 ── showNotification(message, type) ────────────────────────────────────
  // Appends a toast <div> to <body> and auto-removes it after 4 seconds.
  // `type` is optional; when provided it adds a modifier class such as
  // 'notification--success' or 'notification--error'.
  function showNotification(message, type) {
    const toast = document.createElement('div');
    toast.className = 'notification';
    if (type) {
      toast.classList.add('notification--' + type);
    }
    toast.textContent = message;
    document.body.appendChild(toast);

    // Trigger the enter animation on the next paint.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => toast.classList.add('notification--visible'));
    });

    setTimeout(() => {
      toast.classList.remove('notification--visible');
      // Wait for the fade-out transition to finish before removing from DOM.
      toast.addEventListener('transitionend', () => toast.remove(), { once: true });
    }, 4000);
  }

  // 3.2 ── showBanner(message) ────────────────────────────────────────────────
  // Inserts a full-width persistent warning banner at the top of <body>.
  // A close button lets the user dismiss it. Called at most once per load.
  function showBanner(message) {
    if (_bannerShown) return;
    _bannerShown = true;

    const banner = document.createElement('div');
    banner.className = 'warning-banner';
    banner.setAttribute('role', 'alert');

    const text = document.createElement('span');
    text.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.className = 'warning-banner__close';
    closeBtn.setAttribute('aria-label', 'Dismiss warning');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => banner.remove());

    banner.appendChild(text);
    banner.appendChild(closeBtn);

    // Insert before the first child of <body> so it sits at the very top.
    document.body.insertBefore(banner, document.body.firstChild);
  }

  // 3.3 ── showError(fieldId, message) / clearError(fieldId) ──────────────────
  // showError: inserts (or replaces) an inline <span class="error"> immediately
  //            after the input whose id matches fieldId.
  // clearError: removes that span if it exists.
  function showError(fieldId, message) {
    const field = document.getElementById(fieldId);
    if (!field) return;

    // Remove any existing error span for this field first.
    clearError(fieldId);

    const span = document.createElement('span');
    span.className = 'error';
    span.dataset.errorFor = fieldId;
    span.textContent = message;

    field.insertAdjacentElement('afterend', span);
  }

  function clearError(fieldId) {
    const existing = document.querySelector('[data-error-for="' + fieldId + '"]');
    if (existing) existing.remove();
  }

  return { showNotification, showBanner, showError, clearError };
})();

// ─── ThemeModule ──────────────────────────────────────────────────────────────
// Manages light / dark theming.
//   init()          — reads saved theme (or OS preference) and applies it.
//   applyTheme(mode)— sets data-theme on <html> and updates the toggle icon.
//   toggle()        — switches between "light" and "dark" and persists.

const ThemeModule = (() => {
  const TOGGLE_BTN = document.getElementById('theme-toggle')
    || document.querySelector('#theme-toggle');

  // 5.2 — Update the <html> data-theme attribute and the button icon.
  // Icon convention: show 🌙 when in light mode (clicking will go dark),
  //                  show ☀️ when in dark mode (clicking will go light).
  function applyTheme(mode) {
    document.documentElement.dataset.theme = mode;

    const iconEl = TOGGLE_BTN
      ? TOGGLE_BTN.querySelector('.theme-toggle__icon')
      : null;

    if (iconEl) {
      iconEl.textContent = mode === 'dark' ? '☀️' : '🌙';
    }

    if (TOGGLE_BTN) {
      TOGGLE_BTN.setAttribute(
        'aria-label',
        mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
      );
    }
  }

  // 5.3 — Flip the current theme, persist it, and apply immediately.
  function toggle() {
    const newMode = AppState.theme === 'dark' ? 'light' : 'dark';
    setTheme(newMode);        // AppState setter — also calls StorageService.save
    applyTheme(newMode);
  }

  // 5.1 — Determine the starting theme, then apply it.
  function init() {
    // If a valid theme is already in AppState (populated by loadAllFromStorage),
    // use it.  Otherwise fall back to the OS preference (Requirement 5.5).
    if (!AppState.theme || (AppState.theme !== 'light' && AppState.theme !== 'dark')) {
      const prefersDark =
        window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      setTheme(prefersDark ? 'dark' : 'light');
    }

    applyTheme(AppState.theme);

    // Wire the toggle button click handler (Requirement 5.2, 5.3).
    if (TOGGLE_BTN) {
      TOGGLE_BTN.addEventListener('click', toggle);
    }
  }

  return { init, applyTheme, toggle };
})();

// ─── generateId ──────────────────────────────────────────────────────────────
// Cross-browser unique-ID helper (Requirement 7.5).
// Uses crypto.randomUUID() where available; falls back to a timestamp + random
// string for browsers that do not expose it (e.g. file:// in some Safari versions).
const generateId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);

// ─── getGreeting ──────────────────────────────────────────────────────────────
// Pure function: maps a 0–23 hour value to the appropriate greeting string.
// Requirements 1.3–1.6
//   05–11  → "Good Morning"
//   12–17  → "Good Afternoon"
//   18–20  → "Good Evening"
//   21–4   → "Good Night"

function getGreeting(hour) {
  if (hour >= 5 && hour <= 11) return 'Good Morning';
  if (hour >= 12 && hour <= 17) return 'Good Afternoon';
  if (hour >= 18 && hour <= 20) return 'Good Evening';
  return 'Good Night'; // 21–23 and 0–4
}

// ─── renderGreeting ───────────────────────────────────────────────────────────
// Writes the current greeting, time, and date into the Greeting Panel DOM nodes.
// Requirements 1.1, 1.3–1.6

function renderGreeting() {
  const now = new Date();

  // Greeting text — e.g. "Good Morning, Friend!"
  const greetingEl = document.getElementById('greeting-text');
  if (greetingEl) {
    greetingEl.textContent = getGreeting(now.getHours()) + ', ' + AppState.name + '!';
  }

  // Time — zero-padded HH:MM:SS
  const timeEl = document.getElementById('current-time');
  if (timeEl) {
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    timeEl.textContent = hh + ':' + mm + ':' + ss;
  }

  // Date — "Weekday, Month Day, Year"  e.g. "Monday, January 1, 2025"
  const dateEl = document.getElementById('current-date');
  if (dateEl) {
    dateEl.textContent = now.toLocaleDateString('en-US', {
      weekday: 'long',
      year:    'numeric',
      month:   'long',
      day:     'numeric',
    });
  }
}

// ─── GreetingModule ───────────────────────────────────────────────────────────
// Owns the Greeting Panel: initial render, live clock (10-second interval),
// and the inline name-edit form.
// Requirements 1.1, 1.2, 1.7, 1.8

const GreetingModule = {
  init() {
    // Initial render.
    renderGreeting();

    // 6.4 — Keep the displayed time current (seconds live); tick every 1 second.
    // The greeting string is recomputed on every tick, which also handles
    // hour boundaries automatically (Requirements 1.1, 1.2).
    setInterval(renderGreeting, 1000);

    // 6.5 — Wire the name-edit controls.
    const editBtn  = document.getElementById('edit-name-btn');
    const form     = document.getElementById('name-edit-form');
    const nameInput = document.getElementById('name-input');
    const saveBtn  = document.getElementById('save-name-btn');

    if (editBtn && form) {
      editBtn.addEventListener('click', () => {
        // Pre-fill with the current name (but not the default placeholder).
        if (nameInput) {
          nameInput.value = AppState.name !== 'Friend' ? AppState.name : '';
        }
        form.classList.remove('hidden');
        if (nameInput) nameInput.focus();
      });
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const trimmed = nameInput ? nameInput.value.trim() : '';
        setName(trimmed !== '' ? trimmed : 'Friend');
        form.classList.add('hidden');
        renderGreeting();
      });
    }
  },
};

// ─── TimerModule ──────────────────────────────────────────────────────────────
// Owns the Focus Timer panel: countdown display, start/stop/reset, and the
// duration-configuration form.
// Requirements 2.1 – 2.8

const TimerModule = (() => {

  // 7.2 — Format seconds as MM:SS and update the DOM. Disable the duration
  //        input while the timer is running (Requirement 2.8).
  function renderTimer() {
    const displayEl = document.getElementById('timer-display');
    if (displayEl) {
      const total  = Math.max(0, AppState.timer.remaining);
      const mm     = String(Math.floor(total / 60)).padStart(2, '0');
      const ss     = String(total % 60).padStart(2, '0');
      displayEl.textContent = mm + ':' + ss;
    }

    const durationInput = document.getElementById('timer-duration-input');
    if (durationInput) {
      durationInput.disabled = AppState.timer.running;
    }
  }

  // 7.3 — Begin the countdown. Guards against duplicate intervals.
  // On each 1 s tick, remaining is recomputed from the wall clock to avoid
  // drift (Requirement 2.2).
  function startTimer() {
    // Guard: do nothing if already running.
    if (AppState.timer.running) return;

    const targetTime = Date.now() + AppState.timer.remaining * 1000;
    AppState.timer.running = true;

    AppState.timer.intervalId = setInterval(() => {
      const remaining = Math.max(0, Math.round((targetTime - Date.now()) / 1000));
      AppState.timer.remaining = remaining;

      // 7.4 — Timer reached 0: notify and restore to configured duration.
      if (remaining <= 0) {
        clearInterval(AppState.timer.intervalId);
        AppState.timer.running    = false;
        AppState.timer.intervalId = null;
        AppState.timer.remaining  = AppState.pomodoroDuration * 60;
        UIController.showNotification('Session complete!', 'success');
      }

      renderTimer();
    }, 1000);

    // Reflect the "running" state immediately.
    renderTimer();
  }

  // 7.5 — Pause the countdown without resetting remaining time.
  function stopTimer() {
    clearInterval(AppState.timer.intervalId);
    AppState.timer.running    = false;
    AppState.timer.intervalId = null;
    renderTimer();
  }

  // 7.6 — Stop and restore to the configured Pomodoro duration.
  function resetTimer() {
    stopTimer();
    AppState.timer.remaining = AppState.pomodoroDuration * 60;
    renderTimer();
  }

  // 7.7 + 7.8 — Wire all button handlers and perform initial render.
  function init() {
    // Initial render so the display shows the correct duration on load.
    renderTimer();

    // 7.7 — Start / Stop / Reset
    const startBtn = document.getElementById('timer-start');
    const stopBtn  = document.getElementById('timer-stop');
    const resetBtn = document.getElementById('timer-reset');

    if (startBtn) startBtn.addEventListener('click', startTimer);
    if (stopBtn)  stopBtn.addEventListener('click', stopTimer);
    if (resetBtn) resetBtn.addEventListener('click', resetTimer);

    // 7.8 — Save Duration handler
    const saveDurationBtn   = document.getElementById('timer-save-duration');
    const durationInput     = document.getElementById('timer-duration-input');

    if (saveDurationBtn && durationInput) {
      saveDurationBtn.addEventListener('click', () => {
        const raw     = durationInput.value.trim();
        const parsed  = Number(raw);

        // Reject empty, non-integer, or out-of-range values (Requirement 2.7).
        if (
          raw === '' ||
          !Number.isInteger(parsed) ||
          parsed < 1 ||
          parsed > 999
        ) {
          UIController.showError(
            'timer-duration-input',
            'Please enter a whole number between 1 and 999.'
          );
          return;
        }

        // Valid input: persist, reset the timer, and clear any error.
        setDuration(parsed);  // AppState setter — also saves to StorageService
        resetTimer();
        UIController.clearError('timer-duration-input');
        durationInput.value = '';
      });
    }
  }

  return { init, renderTimer, startTimer, stopTimer, resetTimer };
})();

// ─── TodoModule ───────────────────────────────────────────────────────────────
// Owns the To-Do List panel: add, edit, delete, toggle, sort, and render.
// Requirements 3.1 – 3.11

const TodoModule = (() => {

  // Module-level sort state so renderTaskList() can be called with no argument.
  let currentSortCriterion = 'newest';

  // ── 8.3 — getSortedView(criterion) ───────────────────────────────────────
  // Returns a shallow-copied, sorted array from AppState.tasks.
  // The source array is never mutated (Requirement 3.9).
  function getSortedView(criterion) {
    const copy = AppState.tasks.slice();

    switch (criterion) {
      case 'oldest':
        copy.sort((a, b) => a.createdAt - b.createdAt);
        break;
      case 'alpha-az':
        copy.sort((a, b) => a.title.toLowerCase().localeCompare(b.title.toLowerCase()));
        break;
      case 'alpha-za':
        copy.sort((a, b) => b.title.toLowerCase().localeCompare(a.title.toLowerCase()));
        break;
      case 'incomplete-first':
        copy.sort((a, b) => {
          if (a.completed === b.completed) return 0;
          return a.completed ? 1 : -1; // false (incomplete) comes first
        });
        break;
      case 'newest':
      default:
        copy.sort((a, b) => b.createdAt - a.createdAt);
        break;
    }

    return copy;
  }

  // ── 8.2 — renderTaskList(criterion) ──────────────────────────────────────
  // Clears the <ul> and re-renders each task as a <li>.
  // If criterion is omitted, the last-selected criterion is used.
  function renderTaskList(criterion) {
    if (criterion !== undefined) {
      currentSortCriterion = criterion;
    }

    const ul = document.getElementById('task-list');
    if (!ul) return;

    ul.innerHTML = '';

    const sorted = getSortedView(currentSortCriterion);

    if (sorted.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'task-list__empty';
      empty.textContent = 'No tasks yet. Add one above!';
      ul.appendChild(empty);
      return;
    }

    sorted.forEach(task => {
      const li = document.createElement('li');
      li.className = 'task-item' + (task.completed ? ' completed' : '');
      li.dataset.id = task.id;

      // Checkbox
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task-item__checkbox';
      checkbox.checked = task.completed;
      checkbox.setAttribute('aria-label', 'Mark "' + task.title + '" as ' + (task.completed ? 'incomplete' : 'complete'));
      checkbox.addEventListener('change', () => toggleTask(task.id));

      // Title span
      const titleSpan = document.createElement('span');
      titleSpan.className = 'task-item__title';
      titleSpan.textContent = task.title;

      // Action buttons container
      const actions = document.createElement('div');
      actions.className = 'task-item__actions';

      // Edit button
      const editBtn = document.createElement('button');
      editBtn.className = 'btn btn--icon btn--sm';
      editBtn.setAttribute('aria-label', 'Edit task: ' + task.title);
      editBtn.title = 'Edit';
      editBtn.textContent = '✏️';
      editBtn.addEventListener('click', () => startInlineEdit(li, task));

      // Delete button
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn btn--icon btn--sm';
      deleteBtn.setAttribute('aria-label', 'Delete task: ' + task.title);
      deleteBtn.title = 'Delete';
      deleteBtn.textContent = '🗑️';
      deleteBtn.addEventListener('click', () => deleteTask(task.id));

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);

      li.appendChild(checkbox);
      li.appendChild(titleSpan);
      li.appendChild(actions);

      ul.appendChild(li);
    });
  }

  // ── 8.7 — Inline edit flow ────────────────────────────────────────────────
  // Swaps the title <span> for a text input + Confirm button in-place.
  function startInlineEdit(li, task) {
    // Prevent opening a second edit form on the same item.
    if (li.querySelector('.task-item__edit-input')) return;

    const titleSpan = li.querySelector('.task-item__title');
    const actions   = li.querySelector('.task-item__actions');

    // Hide the normal title span and action buttons while editing.
    titleSpan.classList.add('hidden');
    actions.classList.add('hidden');

    const editInput = document.createElement('input');
    editInput.type = 'text';
    editInput.className = 'task-item__edit-input';
    editInput.value = task.title;
    editInput.setAttribute('aria-label', 'Edit task title');
    editInput.maxLength = 200;

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'btn btn--primary btn--sm';
    confirmBtn.textContent = '✔ Save';
    confirmBtn.setAttribute('aria-label', 'Confirm edit');

    function commitEdit() {
      const newTitle = editInput.value.trim();
      // Clean up the temporary edit elements.
      editInput.remove();
      confirmBtn.remove();
      titleSpan.classList.remove('hidden');
      actions.classList.remove('hidden');

      if (newTitle === '') {
        // 3.5 — Empty edit: discard silently, restore original title.
        return;
      }
      editTask(task.id, newTitle);
    }

    confirmBtn.addEventListener('click', commitEdit);

    editInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitEdit();
      }
      if (e.key === 'Escape') {
        // Cancel: restore original title without saving.
        editInput.remove();
        confirmBtn.remove();
        titleSpan.classList.remove('hidden');
        actions.classList.remove('hidden');
      }
    });

    // Insert the edit input and confirm button between title and actions.
    li.insertBefore(editInput, actions);
    li.insertBefore(confirmBtn, actions);
    editInput.focus();
    editInput.select();
  }

  // ── 8.7 — editTask(id, newTitle) ─────────────────────────────────────────
  function editTask(id, newTitle) {
    const trimmed = newTitle.trim();
    if (trimmed === '') return; // Safety guard; handled in startInlineEdit too.

    const idx = AppState.tasks.findIndex(t => t.id === id);
    if (idx === -1) return;

    AppState.tasks[idx].title = trimmed;
    setTasks(AppState.tasks);
    renderTaskList();
  }

  // ── 8.4 — addTask(title) ─────────────────────────────────────────────────
  function addTask(title) {
    const trimmed = title.trim();

    // 3.3 — Reject empty title.
    if (trimmed === '') {
      UIController.showError('task-input', 'Task title cannot be empty.');
      return;
    }

    // 3.2 — Reject duplicate among incomplete tasks (case-insensitive).
    const lc = trimmed.toLowerCase();
    const isDuplicate = AppState.tasks.some(
      t => !t.completed && t.title.toLowerCase() === lc
    );
    if (isDuplicate) {
      UIController.showError('task-input', 'A task with that title already exists.');
      return;
    }

    const newTask = {
      id:        generateId(),
      title:     trimmed,
      completed: false,
      createdAt: Date.now(),
    };

    AppState.tasks.push(newTask);
    setTasks(AppState.tasks);
    renderTaskList();
  }

  // ── 8.5 — deleteTask(id) ─────────────────────────────────────────────────
  function deleteTask(id) {
    AppState.tasks = AppState.tasks.filter(t => t.id !== id);
    setTasks(AppState.tasks);
    renderTaskList();
  }

  // ── 8.6 — toggleTask(id) ─────────────────────────────────────────────────
  function toggleTask(id) {
    const task = AppState.tasks.find(t => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    setTasks(AppState.tasks);
    renderTaskList();
  }

  // ── 8.8 — Wire event handlers and perform initial render ─────────────────
  function init() {
    const taskInput  = document.getElementById('task-input');
    const addBtn     = document.getElementById('task-add-btn');
    const sortSelect = document.getElementById('task-sort');

    // Add button click.
    if (addBtn && taskInput) {
      addBtn.addEventListener('click', () => {
        UIController.clearError('task-input');
        addTask(taskInput.value);
        // Clear the input on successful add (error means it wasn't added).
        const hasError = document.querySelector('[data-error-for="task-input"]');
        if (!hasError) {
          taskInput.value = '';
        }
      });
    }

    // Enter key on the task input.
    if (taskInput) {
      taskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          UIController.clearError('task-input');
          addTask(taskInput.value);
          const hasError = document.querySelector('[data-error-for="task-input"]');
          if (!hasError) {
            taskInput.value = '';
          }
        }
      });
    }

    // Sort select change.
    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        renderTaskList(sortSelect.value);
      });
    }

    // Initial render using tasks already loaded from storage.
    renderTaskList();
  }

  return { init, renderTaskList, getSortedView, addTask, editTask, deleteTask, toggleTask };
})();

// ─── LinksModule ──────────────────────────────────────────────────────────────
// Owns the Quick Links panel: add, delete, and render link buttons.
// Requirements 4.1 – 4.6

const LinksModule = (() => {

  // ── 9.2 — renderLinks() ───────────────────────────────────────────────────
  // Clears #links-grid and builds one button per link with a delete icon.
  function renderLinks() {
    const grid = document.getElementById('links-grid');
    if (!grid) return;

    grid.innerHTML = '';

    if (AppState.links.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'task-list__empty';
      empty.style.width = '100%';
      empty.textContent = 'No quick links yet. Add one above!';
      grid.appendChild(empty);
      return;
    }

    AppState.links.forEach(link => {
      // Outer button opens URL in a new tab (Requirement 4.4).
      const btn = document.createElement('button');
      btn.className = 'link-btn';
      btn.dataset.id = link.id;
      btn.title = link.url;
      btn.setAttribute('aria-label', 'Open ' + link.label);

      const labelSpan = document.createElement('span');
      labelSpan.textContent = link.label;

      // Delete icon overlay (Requirement 4.5).
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'link-btn__delete';
      deleteBtn.dataset.deleteId = link.id;
      deleteBtn.setAttribute('aria-label', 'Delete link: ' + link.label);
      deleteBtn.title = 'Delete';
      deleteBtn.textContent = '×';

      btn.appendChild(labelSpan);
      btn.appendChild(deleteBtn);
      grid.appendChild(btn);
    });
  }

  // ── 9.3 — addLink(label, url) ─────────────────────────────────────────────
  // Validates inputs, normalises URL, pushes to AppState, persists, re-renders.
  function addLink(label, url) {
    const trimmedLabel = label.trim();
    const trimmedUrl   = url.trim();

    // 4.2 — Reject empty label.
    if (trimmedLabel === '') {
      UIController.showError('link-label-input', 'Label cannot be empty.');
      return false;
    }

    // 4.2 — Reject empty URL.
    if (trimmedUrl === '') {
      UIController.showError('link-url-input', 'URL cannot be empty.');
      return false;
    }

    // 4.3 — Prepend https:// when no protocol is present.
    const normalisedUrl =
      trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://')
        ? trimmedUrl
        : 'https://' + trimmedUrl;

    const newLink = {
      id:    generateId(),
      label: trimmedLabel,
      url:   normalisedUrl,
    };

    AppState.links.push(newLink);
    setLinks(AppState.links);
    renderLinks();
    return true;
  }

  // ── 9.4 — deleteLink(id) ─────────────────────────────────────────────────
  function deleteLink(id) {
    AppState.links = AppState.links.filter(l => l.id !== id);
    setLinks(AppState.links);
    renderLinks();
  }

  // ── 9.5 — Wire event handlers and perform initial render ──────────────────
  function init() {
    const labelInput = document.getElementById('link-label-input');
    const urlInput   = document.getElementById('link-url-input');
    const addBtn     = document.getElementById('link-add-btn');
    const grid       = document.getElementById('links-grid');

    // Add Link button click.
    if (addBtn && labelInput && urlInput) {
      addBtn.addEventListener('click', () => {
        UIController.clearError('link-label-input');
        UIController.clearError('link-url-input');

        const added = addLink(labelInput.value, urlInput.value);
        if (added) {
          labelInput.value = '';
          urlInput.value   = '';
        }
      });
    }

    // Event delegation for delete icons inside #links-grid (Requirement 4.5).
    // The click target is the delete <button>; the outer link <button> opens the URL.
    if (grid) {
      grid.addEventListener('click', (e) => {
        // Check if the clicked element (or an ancestor up to the grid) is a delete button.
        const deleteBtn = e.target.closest('[data-delete-id]');
        if (deleteBtn) {
          e.stopPropagation(); // Prevent the outer link button from firing.
          deleteLink(deleteBtn.dataset.deleteId);
          return;
        }

        // Otherwise check if a link button (or child) was clicked to open the URL.
        const linkBtn = e.target.closest('[data-id]');
        if (linkBtn) {
          const link = AppState.links.find(l => l.id === linkBtn.dataset.id);
          if (link) {
            window.open(link.url, '_blank', 'noopener,noreferrer');
          }
        }
      });
    }

    // 4.6 — Render links already loaded from storage on boot.
    renderLinks();
  }

  return { init, renderLinks, addLink, deleteLink };
})();

// ─── boot ─────────────────────────────────────────────────────────────────────
// Called once after the DOM is ready. Restores state from storage, then
// initialises each module in dependency order.

function boot() {
  loadAllFromStorage();

  // Show a banner if localStorage was unavailable (Requirement 6.3).
  if (!StorageService.isAvailable()) {
    UIController.showBanner(
      'Local Storage is unavailable — your data will not be saved this session.'
    );
  }

  ThemeModule.init();
  GreetingModule.init();
  TimerModule.init();
  TodoModule.init();
  LinksModule.init();
}

document.addEventListener('DOMContentLoaded', boot);
