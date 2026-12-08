/* Project Annual Picnic — browser application */

(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const C = CONFIG;

  const PAGE_SIZE = 20;
  const INACTIVITY_MS = 15 * 60 * 1000;

  const IDS = [
    'empId', 'name', 'mobile', 'gender',
    'route', 'pickup', 'food', 'shift', 'days'
  ];

  let registrations = [];
  let activeFilter = 'All';
  let page = 1;
  let adminKey = '';
  let accessVersion = 0;
  let lockTimer;
  let adminBusy = false;

  const escapeHTML = value =>
    String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[character]));

  const initials = value =>
    String(value ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(word => [...word][0])
      .join('')
      .toUpperCase() || '?';

  function toast(message, error = false) {
    $('toast').textContent = message;
    $('toast').className = 'toast show' + (error ? ' error' : '');

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
      $('toast').className = 'toast';
    }, 4500);
  }

  async function request(url, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch(url, {
        ...options,
        cache: 'no-store',
        signal: controller.signal
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(
          payload.error || `Request failed (${response.status}).`
        );

        error.status = response.status;
        error.field = payload.field;
        throw error;
      }

      return payload;
    } finally {
      clearTimeout(timeout);
    }
  }

  /* ---------------- Event information ---------------- */

  document.title = `${C.event.name} · Registration`;

  $('eventName').textContent = C.event.name;
  $('eventYear').textContent = C.event.year;
  $('ticketDate').textContent = C.event.date || 'Date to be announced';
  $('detailDate').textContent = C.event.date || 'Date to be announced';
  $('detailVenue').textContent = C.event.venue || 'Venue to be announced';
  $('detailRoutes').textContent =
    `${C.routes.join(' & ')} routes · ${C.event.departure}`;

  $('shiftHeading').textContent = C.extra1.label;
  $('daysHeading').textContent = C.extra2.label;

  /* ---------------- Build the form ---------------- */

  const definitions = [
    {
      id: 'empId',
      label: 'Employee ID',
      type: 'text',
      placeholder: 'Your company Employee ID',
      autocomplete: 'off',
      group: 'personalFields'
    },
    {
      id: 'name',
      label: 'Full name',
      type: 'text',
      placeholder: 'As per company records',
      autocomplete: 'name',
      group: 'personalFields'
    },
    {
      id: 'mobile',
      label: 'Mobile number',
      type: 'tel',
      placeholder: '10-digit Indian mobile number',
      autocomplete: 'tel-national',
      group: 'personalFields'
    },
    {
      id: 'gender',
      label: 'Gender',
      options: C.gender,
      group: 'personalFields'
    },
    {
      id: 'route',
      label: 'Bus route',
      options: C.routes,
      group: 'travelFields'
    },
    {
      id: 'pickup',
      label: 'Pickup location',
      options: [],
      group: 'travelFields'
    },
    {
      id: 'food',
      label: 'Food preference',
      options: C.food,
      group: 'travelFields'
    },
    {
      id: 'shift',
      label: C.extra1.label,
      options: C.extra1.options,
      group: 'travelFields'
    },
    {
      id: 'days',
      label: C.extra2.label,
      options: C.extra2.options,
      group: 'travelFields'
    }
  ];

  function fillOptions(select, options, placeholder) {
    select.replaceChildren();

    const first = document.createElement('option');
    first.value = '';
    first.textContent = placeholder;
    first.disabled = true;
    first.selected = true;
    select.append(first);

    for (const value of options) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      select.append(option);
    }
  }

  for (const definition of definitions) {
    const field = document.createElement('div');
    field.className = 'field';

    const label = document.createElement('label');
    label.htmlFor = definition.id;
    label.textContent = definition.label;

    const control = document.createElement(
      definition.options ? 'select' : 'input'
    );

    control.id = definition.id;
    control.name = definition.id;
    control.required = true;
    control.setAttribute('aria-describedby', `${definition.id}Error`);

    if (definition.options) {
      fillOptions(
        control,
        definition.options,
        `Select ${definition.label.toLowerCase()}`
      );
    } else {
      control.type = definition.type;
      control.placeholder = definition.placeholder;
      control.autocomplete = definition.autocomplete;
      control.maxLength = definition.id === 'mobile' ? 10 : 120;

      if (definition.id === 'mobile') {
        control.inputMode = 'numeric';
      }
    }

    const error = document.createElement('p');
    error.id = `${definition.id}Error`;
    error.className = 'field-error';

    field.append(label, control, error);
    $(definition.group).append(field);
  }

  function updateProgress() {
    const completed = IDS.filter(id => $(id).value.trim()).length;

    $('progLabel').textContent = `${completed} of ${IDS.length} complete`;
    $('progPercent').textContent =
      `${Math.round(completed / IDS.length * 100)}%`;
    $('progBar').value = completed;
  }

  function clearError(id) {
    $(id).removeAttribute('aria-invalid');
    $(`${id}Error`).textContent = '';
  }

  function setError(id, message) {
    if (!IDS.includes(id)) return;

    $(id).setAttribute('aria-invalid', 'true');
    $(`${id}Error`).textContent = message;
  }

  function updatePickupOptions() {
    const route = $('route').value;
    const options = C.pickupsByRoute[route] || [];

    fillOptions(
      $('pickup'),
      options,
      route ? 'Select pickup location' : 'Select a route first'
    );

    $('pickup').disabled = options.length === 0;
    clearError('pickup');
    updateProgress();
  }

  for (const id of IDS) {
    const handler = () => {
      clearError(id);
      $('msg').textContent = '';
      updateProgress();
    };

    $(id).addEventListener('input', handler);
    $(id).addEventListener('change', handler);
  }

  $('mobile').addEventListener('input', event => {
    event.target.value = event.target.value.replace(/\D/g, '');
    updateProgress();
  });

  $('route').addEventListener('change', updatePickupOptions);

  updatePickupOptions();

  /* ---------------- Success celebration ---------------- */

  function celebrate() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    $('celebration').replaceChildren();

    const fragment = document.createDocumentFragment();

    for (let i = 0; i < 18; i++) {
      const piece = document.createElement('span');
      piece.className = `confetti path-${i % 3}`;
      fragment.append(piece);
    }

    $('celebration').append(fragment);

    setTimeout(() => {
      $('celebration').replaceChildren();
    }, 2200);
  }

  function showConfirmation(values) {
    $('form').hidden = true;
    $('successPanel').hidden = false;

    $('successText').textContent =
      `${values.name}, your registration for ${C.event.name} is saved.`;

    const details = [
      ['Employee ID', values.empId],
      ['Route', values.route],
      ['Pickup', values.pickup],
      ['Meal', values.food],
      [C.extra1.label, values.shift],
      [C.extra2.label, values.days]
    ];

    $('successDetails').replaceChildren();

    for (const [label, value] of details) {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');

      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      $('successDetails').append(row);
    }

    $('successPanel').focus();
    celebrate();
  }

  $('anotherRegistration').addEventListener('click', () => {
    $('successPanel').hidden = true;
    $('form').hidden = false;
    $('empId').focus();
  });

  /* ---------------- Submit registration ---------------- */

  $('form').addEventListener('submit', async event => {
    event.preventDefault();

    const button = $('submit');
    if (button.disabled) return;

    $('msg').textContent = '';

    const values = {};
    let firstError = '';

    const flag = (id, message) => {
      setError(id, message);
      if (!firstError) firstError = id;
    };

    for (const id of IDS) {
      clearError(id);
      values[id] = $(id).value.trim();

      if (!values[id]) {
        flag(id, 'Please complete this field.');
      } else if (/[\u0000-\u001f\u007f]/.test(values[id])) {
        flag(id, 'Control characters are not allowed.');
      } else if (/^[=+\-@]/.test(values[id])) {
        flag(id, 'This field starts with an unsupported character.');
      }
    }

    if (values.mobile && !/^[6-9]\d{9}$/.test(values.mobile)) {
      flag('mobile', 'Enter a valid 10-digit Indian mobile number.');
    }

    if (values.route && values.pickup) {
      const allowed = C.pickupsByRoute[values.route] || [];

      if (!allowed.includes(values.pickup)) {
        flag('pickup', 'Select a pickup point for your route.');
      }
    }

    if (firstError) {
      $('msg').textContent = 'Please check the highlighted fields.';

      const focusable = IDS.find(id =>
        $(id).getAttribute('aria-invalid') === 'true' && !$(id).disabled
      );

      if (focusable) $(focusable).focus();
      return;
    }

    button.disabled = true;
    button.classList.add('is-loading');
    button.setAttribute('aria-busy', 'true');
    button.querySelector('.button-label').textContent = 'Saving registration…';

    try {
      await request('/api/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(values)
      });

      $('form').reset();
      IDS.forEach(clearError);
      updatePickupOptions();

      showConfirmation(values);
      toast('Your registration is confirmed.');

      if (adminKey) {
        refreshRegistrations().catch(error => {
          if (error.status === 401) {
            lockOrganizer(false);
          }

          toast('Registration saved. Refresh the organizer dashboard later.', true);
        });
      }
    } catch (error) {
      const networkError =
        error.name === 'AbortError' || error instanceof TypeError;

      $('msg').textContent = networkError
        ? 'Could not confirm the result. The server may have saved it. Retry with the same Employee ID or contact the organizer.'
        : error.message;

      if (IDS.includes(error.field)) {
        setError(error.field, error.message);
        $(error.field).focus();
      }
    } finally {
      button.disabled = false;
      button.classList.remove('is-loading');
      button.removeAttribute('aria-busy');
      button.querySelector('.button-label').textContent =
        'Confirm my registration';
    }
  });

  /* ---------------- Organizer session ---------------- */

  function renewOrganizerTimer() {
    clearTimeout(lockTimer);

    if (adminKey) {
      lockTimer = setTimeout(() => {
        lockOrganizer(false);
        toast('Organizer access locked after inactivity.');
      }, INACTIVITY_MS);
    }
  }

  function lockOrganizer(showToast = true) {
    accessVersion++;
    adminKey = '';
    registrations = [];
    page = 1;
    activeFilter = 'All';

    clearTimeout(lockTimer);

    $('adminDashboard').hidden = true;
    $('adminForm').hidden = false;
    $('adminKeyInput').value = '';
    $('adminMessage').textContent = '';
    $('search').value = '';
    $('rows').replaceChildren();
    $('stats').replaceChildren();
    $('count').textContent = '0';

    updateChips();

    if (showToast) {
      toast('Organizer dashboard locked.');
      $('adminKeyInput').focus();
    }
  }

  async function refreshRegistrations() {
    if (!adminKey) return;

    const currentVersion = accessVersion;
    const currentKey = adminKey;

    const result = await request('/api/registrations', {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${currentKey}`
      }
    });

    // Ignore a response arriving after the dashboard was locked.
    if (currentVersion !== accessVersion || currentKey !== adminKey) {
      return;
    }

    if (!Array.isArray(result)) {
      throw new Error('Unexpected server response.');
    }

    registrations = result;
    renderStats();
    render();
    renewOrganizerTimer();
  }

  $('adminForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (adminBusy) return;

    const key = $('adminKeyInput').value;

    if (!key.trim()) {
      $('adminMessage').textContent = 'Enter your organizer key.';
      $('adminKeyInput').focus();
      return;
    }

    adminBusy = true;
    $('adminUnlock').disabled = true;
    $('adminMessage').textContent = 'Loading the dashboard…';

    adminKey = key;
    const version = ++accessVersion;

    try {
      await refreshRegistrations();

      if (version !== accessVersion || !adminKey) return;

      $('adminKeyInput').value = '';
      $('adminForm').hidden = true;
      $('adminDashboard').hidden = false;
      $('adminMessage').textContent = '';

      toast('Organizer dashboard unlocked.');
    } catch (error) {
      if (version === accessVersion) {
        adminKey = '';
        clearTimeout(lockTimer);
        $('adminMessage').textContent =
          error.name === 'AbortError'
            ? 'The request timed out. Please try again.'
            : error.message;
      }
    } finally {
      adminBusy = false;
      $('adminUnlock').disabled = false;
    }
  });

  $('adminLock').addEventListener('click', () => lockOrganizer());

  $('adminRefresh').addEventListener('click', async () => {
    const button = $('adminRefresh');
    button.disabled = true;

    try {
      await refreshRegistrations();

      if (adminKey) toast('Registration list refreshed.');
    } catch (error) {
      if (error.status === 401) lockOrganizer(false);
      toast(error.message || 'Could not refresh registrations.', true);
    } finally {
      button.disabled = false;
    }
  });

  for (const eventName of ['pointerdown', 'keydown']) {
    $('adminDashboard').addEventListener(eventName, renewOrganizerTimer);
  }

  window.addEventListener('pagehide', () => {
    lockOrganizer(false);
  });

  /* ---------------- Statistics ---------------- */

  function renderStats() {
    const items = [
      ['Total registered', registrations.length],
      ...C.routes.map(route => [
        `${route} route`,
        registrations.filter(row => row.route === route).length
      ]),
      ...C.food.map(food => [
        `${food} meals`,
        registrations.filter(row => row.food === food).length
      ])
    ];

    $('stats').replaceChildren();

    for (const [label, count] of items) {
      const card = document.createElement('div');
      card.className = 'stat';

      const number = document.createElement('strong');
      number.textContent = count;

      const text = document.createElement('span');
      text.textContent = label;

      card.append(number, text);
      $('stats').append(card);
    }
  }

  /* ---------------- Filters and pagination ---------------- */

  function updateChips() {
    $('chips').replaceChildren();

    for (const route of ['All', ...C.routes]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip';
      button.textContent = route;
      button.dataset.route = route;
      button.setAttribute('aria-pressed', String(route === activeFilter));
      $('chips').append(button);
    }
  }

  updateChips();

  $('chips').addEventListener('click', event => {
    const button = event.target.closest('.chip');
    if (!button) return;

    activeFilter = button.dataset.route;
    page = 1;
    updateChips();
    render();
  });

  $('search').addEventListener('input', () => {
    page = 1;
    render();
  });

  $('prevPage').addEventListener('click', () => {
    page = Math.max(1, page - 1);
    render();
  });

  $('nextPage').addEventListener('click', () => {
    page++;
    render();
  });

  function formatTime(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return String(value ?? '');

    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function render() {
    const query = $('search').value.trim().toLowerCase();

    const filtered = registrations.filter(row => {
      const routeMatches =
        activeFilter === 'All' || row.route === activeFilter;

      const searchMatches = Object.values(row)
        .join(' ')
        .toLowerCase()
        .includes(query);

      return routeMatches && searchMatches;
    });

    const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    page = Math.min(Math.max(page, 1), pages);

    const start = (page - 1) * PAGE_SIZE;
    const visible = filtered.slice(start, start + PAGE_SIZE);

    $('count').textContent = registrations.length;
    $('prevPage').disabled = page === 1;
    $('nextPage').disabled = page === pages;

    $('resultSummary').textContent = filtered.length
      ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length} · Page ${page} of ${pages}`
      : '0 matching registrations';

    $('empty').hidden = filtered.length > 0;

    $('empty').querySelector('h3').textContent =
      registrations.length ? 'No matching registrations' : 'No registrations yet';

    $('empty').querySelector('p').textContent =
      registrations.length
        ? 'Try another search or route filter.'
        : 'New registrations appear here when you refresh.';

    const cell = (label, content, className = '') =>
      `<td data-label="${escapeHTML(label)}"${className ? ` class="${className}"` : ''}>${content}</td>`;

    $('rows').innerHTML = visible.map(row => `
      <tr>
        ${cell('Employee', `
          <div class="employee">
            <span class="avatar" aria-hidden="true">${escapeHTML(initials(row.name))}</span>
            <div>
              <strong>${escapeHTML(row.name)}</strong>
              <small>ID ${escapeHTML(row.empId)}</small>
            </div>
          </div>
        `)}
        ${cell('Mobile', escapeHTML(row.mobile))}
        ${cell('Gender', escapeHTML(row.gender))}
        ${cell('Route', `<span class="tag">${escapeHTML(row.route)}</span>`)}
        ${cell('Pickup', escapeHTML(row.pickup))}
        ${cell('Food', `<span class="tag meal">${escapeHTML(row.food)}</span>`)}
        ${cell(C.extra1.label, escapeHTML(row.shift))}
        ${cell(C.extra2.label, escapeHTML(row.days))}
        ${cell('Registered', escapeHTML(formatTime(row.time)), 'registered-time')}
      </tr>
    `).join('');
  }

  /* ---------------- CSV export ---------------- */

  function csvCell(value) {
    let text = String(value ?? '');

    if (/^[\s]*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
  }

  $('export').addEventListener('click', () => {
    if (!adminKey) return;

    const rows = [
      [
        'Registered at', 'Employee ID', 'Name', 'Mobile',
        'Gender', 'Route', 'Pickup', 'Food',
        C.extra1.label, C.extra2.label
      ],
      ...registrations.map(row => [
        row.time, row.empId, row.name, row.mobile,
        row.gender, row.route, row.pickup, row.food,
        row.shift, row.days
      ])
    ];

    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');

    const blob = new Blob(['\uFEFF', csv], {
      type: 'text/csv;charset=utf-8'
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download =
      `project-picnic-registrations-${new Date().toISOString().slice(0, 10)}.csv`;

    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('All loaded registrations exported.');
  });

  /* ---------------- Scroll reveals ---------------- */

  const elements = document.querySelectorAll('.reveal');
  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  if ('IntersectionObserver' in window && !reducedMotion) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.remove('pending');
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.06 });

    for (const element of elements) {
      element.classList.add('pending');
      observer.observe(element);
    }
  }
})();
