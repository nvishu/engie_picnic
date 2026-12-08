/* ============================================================
   Project Annual Picnic — Vercel version
   ============================================================ */

(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const C = CONFIG;

  const IDS = [
    'empId',
    'name',
    'mobile',
    'gender',
    'route',
    'pickup',
    'food',
    'shift',
    'days'
  ];

  let registrations = [];
  let activeFilter = 'All';

  /*
   * Key stays only in memory. Refreshing the page removes it.
   * Do not place this key in config.js or any browser file.
   */
  let adminKey = '';

  const escapeHTML = value =>
    String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[character]));

  const initials = name =>
    String(name)
      .trim()
      .split(/\s+/)
      .map(word => word[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?';

  const hue = value =>
    [...String(value)].reduce(
      (sum, character) => sum + character.charCodeAt(0) * 7,
      0
    ) % 360;

  function toast(message, isError = false) {
    const element = $('toast');

    element.textContent = message;
    element.className = 'toast show' + (isError ? ' err' : '');

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
      element.className = 'toast';
    }, 4000);
  }

  /* ---------------- Dropdowns ---------------- */

  function fill(id, values, placeholder) {
    const select = $(id);
    select.replaceChildren();

    const placeholderOption = document.createElement('option');
    placeholderOption.value = '';
    placeholderOption.textContent = placeholder;
    placeholderOption.disabled = true;
    placeholderOption.selected = true;
    select.appendChild(placeholderOption);

    values.forEach(value => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
  }

  fill('gender', C.gender, 'Select gender');
  fill('route', C.routes, 'Select route');
  fill('food', C.food, 'Select food');

  fill(
    'shift',
    C.extra1.options,
    'Select ' + C.extra1.label.toLowerCase()
  );

  fill(
    'days',
    C.extra2.options,
    'Select ' + C.extra2.label.toLowerCase()
  );

  function updateProgress() {
    const completed = IDS.filter(id => $(id).value.trim()).length;

    $('progLabel').textContent =
      `${completed} of ${IDS.length} complete`;

    $('progBar').style.width =
      `${(completed / IDS.length) * 100}%`;
  }

  function updatePickupOptions() {
    const route = $('route').value;
    const options = C.pickupsByRoute[route] || [];
    const pickup = $('pickup');

    fill(
      'pickup',
      options,
      route ? 'Select pickup point' : 'Select a route first'
    );

    pickup.disabled = options.length === 0;
    pickup.removeAttribute('aria-invalid');
    pickup.closest('.input').classList.remove('bad');

    updateProgress();
  }

  $('route').addEventListener('change', updatePickupOptions);

  IDS.forEach(id => {
    const element = $(id);

    const clearError = () => {
      element.closest('.input').classList.remove('bad');
      element.removeAttribute('aria-invalid');
      updateProgress();
    };

    element.addEventListener('input', clearError);
    element.addEventListener('change', clearError);
  });

  $('mobile').addEventListener('input', event => {
    event.target.value = event.target.value.replace(/\D/g, '');
  });

  updatePickupOptions();

  $('l1').textContent = C.extra1.label;
  $('h1').textContent = C.extra1.label;
  $('l2').textContent = C.extra2.label;
  $('h2').textContent = C.extra2.label;

  document.title = C.event.name + ' · Registration';

  /* ---------------- Hero information ---------------- */

  const metaBits = [];

  if (C.event.date) {
    metaBits.push(`
      <span>
        <svg class="ico" viewBox="0 0 24 24">
          <use href="#i-calendar"></use>
        </svg>
        ${escapeHTML(C.event.date)}
      </span>
    `);
  }

  if (C.event.venue) {
    metaBits.push(`
      <span>
        <svg class="ico" viewBox="0 0 24 24">
          <use href="#i-pin"></use>
        </svg>
        ${escapeHTML(C.event.venue)}
      </span>
    `);
  }

  metaBits.push(`
    <span>
      <svg class="ico" viewBox="0 0 24 24">
        <use href="#i-bus"></use>
      </svg>
      ${escapeHTML(C.routes.join(' · '))} routes
    </span>
  `);

  $('meta').innerHTML = metaBits.join('');
  $('passDate').textContent = C.event.date || 'TBA';
  $('passRoutes').textContent = C.routes.join(' · ');
  $('passSeat').textContent = 'Not assigned';
  $('passCount').textContent = 'Registration portal';

  /*
   * Do not display fake counts before an organizer loads data.
   */
  $('stats').hidden = true;

  /* ---------------- Organizer access ---------------- */

  const listSection = $('list');
  const toolbar = listSection.querySelector('.tools');
  const tableWrapper = listSection.querySelector('.wrap');
  const countPill = $('count');
  const title = listSection.querySelector('h2');

  title.textContent = 'Organizer registrations';

  toolbar.hidden = true;
  tableWrapper.hidden = true;
  countPill.hidden = true;

  /*
   * Some existing CSS uses display:flex on these elements.
   * Explicitly set display so hiding works regardless of CSS.
   */
  toolbar.style.display = 'none';
  tableWrapper.style.display = 'none';

  const accessPanel = document.createElement('div');
  accessPanel.className = 'organizer-access';

  accessPanel.innerHTML = `
    <p style="color:#b9c9de; margin:0 0 14px;">
      Registration details are available to authorized organizers.
    </p>

    <div style="display:flex; flex-wrap:wrap; gap:10px;">
      <label for="adminKeyInput" style="position:absolute; left:-9999px;">
        Organizer key
      </label>

      <input
        id="adminKeyInput"
        type="password"
        autocomplete="off"
        placeholder="Organizer key"
        style="
          flex:1 1 220px;
          min-width:0;
          padding:12px 14px;
          border-radius:12px;
          border:1px solid rgba(255,255,255,.2);
          background:#0c1524;
          color:#fff;
          font:inherit;
        "
      >

      <button
        id="adminUnlock"
        type="button"
        class="btn btn-ghost btn-sm"
      >
        View registrations
      </button>

      <button
        id="adminLock"
        type="button"
        class="btn btn-ghost btn-sm"
        hidden
      >
        Lock
      </button>
    </div>

    <p
      id="adminMessage"
      role="status"
      style="margin:12px 0 0; color:#ff9bad;"
    ></p>
  `;

  listSection.insertBefore(accessPanel, tableWrapper);

  const keyInput = $('adminKeyInput');
  const unlockButton = $('adminUnlock');
  const lockButton = $('adminLock');
  const adminMessage = $('adminMessage');

  function lockOrganizerView() {
    adminKey = '';
    registrations = [];

    keyInput.value = '';
    keyInput.disabled = false;
    unlockButton.hidden = false;
    lockButton.hidden = true;

    toolbar.hidden = true;
    tableWrapper.hidden = true;
    countPill.hidden = true;
    $('stats').hidden = true;

    toolbar.style.display = 'none';
    tableWrapper.style.display = 'none';

    $('rows').replaceChildren();
    $('count').textContent = '0';
    $('passCount').textContent = 'Registration portal';

    adminMessage.textContent = '';
  }

  async function loadRegistrations() {
    const response = await fetch('/api/registrations', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${adminKey}`
      },
      cache: 'no-store'
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.error || 'Could not load registrations.'
      );
    }

    if (!Array.isArray(result)) {
      throw new Error('Unexpected server response.');
    }

    registrations = result;
    render();
    renderStats();

    $('passCount').textContent =
      `${registrations.length} employee` +
      `${registrations.length === 1 ? '' : 's'} registered`;
  }

  unlockButton.addEventListener('click', async () => {
    const enteredKey = keyInput.value.trim();

    if (!enteredKey) {
      adminMessage.textContent = 'Enter the organizer key.';
      keyInput.focus();
      return;
    }

    adminKey = enteredKey;
    unlockButton.disabled = true;
    adminMessage.textContent = 'Loading registrations…';

    try {
      await loadRegistrations();

      toolbar.hidden = false;
      tableWrapper.hidden = false;
      countPill.hidden = false;
      $('stats').hidden = false;

      toolbar.style.display = '';
      tableWrapper.style.display = '';

      keyInput.value = '';
      keyInput.disabled = true;
      unlockButton.hidden = true;
      lockButton.hidden = false;

      adminMessage.style.color = '#8bf0c6';
      adminMessage.textContent = 'Organizer access enabled.';
    } catch (error) {
      adminKey = '';
      adminMessage.style.color = '#ff9bad';
      adminMessage.textContent = error.message;
    } finally {
      unlockButton.disabled = false;
    }
  });

  keyInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      unlockButton.click();
    }
  });

  lockButton.addEventListener('click', lockOrganizerView);

  /* ---------------- Statistics ---------------- */

  const STAT_COLORS = [
    '#22d3ee',
    '#4f8cff',
    '#ffc247',
    '#34d399',
    '#ff6b81',
    '#8b7cff'
  ];

  function renderStats() {
    const items = [
      {
        label: 'Total registered',
        value: registrations.length
      },
      ...C.routes.map(route => ({
        label: `${route} route`,
        value: registrations.filter(row => row.route === route).length
      })),
      ...C.food.map(food => ({
        label: `${food} meals`,
        value: registrations.filter(row => row.food === food).length
      }))
    ];

    $('stats').innerHTML = items.map((item, index) => `
      <div
        class="stat"
        style="--c:${STAT_COLORS[index % STAT_COLORS.length]}"
      >
        <b>${item.value}</b>
        <span>${escapeHTML(item.label)}</span>
      </div>
    `).join('');
  }

  /* ---------------- Table ---------------- */

  function formatTime(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return String(value ?? '');
    }

    return date.toLocaleString();
  }

  function render() {
    const query = $('search').value.trim().toLowerCase();

    const list = registrations.filter(row => {
      const routeMatches =
        activeFilter === 'All' || row.route === activeFilter;

      const searchMatches = Object.values(row)
        .join(' ')
        .toLowerCase()
        .includes(query);

      return routeMatches && searchMatches;
    });

    $('count').textContent = registrations.length;
    $('empty').style.display = list.length ? 'none' : 'flex';

    const emptyTitle = $('empty').querySelector('b');
    const emptyDescription = $('empty').querySelector('span');

    if (registrations.length === 0) {
      emptyTitle.textContent = 'No registrations yet';
      emptyDescription.textContent =
        'Registrations will appear here after submission.';
    } else {
      emptyTitle.textContent = 'No matching registrations';
      emptyDescription.textContent =
        'Try another search term or route filter.';
    }

    $('rows').innerHTML = list.map((row, index) => {
      const routeIndex =
        Math.max(0, C.routes.indexOf(row.route)) % 3;

      const foodIndex =
        Math.max(0, C.food.indexOf(row.food)) % 2;

      return `
        <tr>
          <td class="num">${index + 1}</td>

          <td>
            <div class="emp">
              <i style="background:hsl(${hue(row.name)} 62% 44%)">
                ${escapeHTML(initials(row.name))}
              </i>

              <div>
                <b>${escapeHTML(row.name)}</b>
                <small>ID ${escapeHTML(row.empId)}</small>
              </div>
            </div>
          </td>

          <td>${escapeHTML(row.mobile)}</td>
          <td>${escapeHTML(row.gender)}</td>

          <td>
            <span class="tag r${routeIndex}">
              ${escapeHTML(row.route)}
            </span>
          </td>

          <td>${escapeHTML(row.pickup)}</td>

          <td>
            <span class="tag f${foodIndex}">
              ${escapeHTML(row.food)}
            </span>
          </td>

          <td>${escapeHTML(row.shift)}</td>
          <td>${escapeHTML(row.days)}</td>
          <td class="num">${escapeHTML(formatTime(row.time))}</td>
        </tr>
      `;
    }).join('');
  }

  /* ---------------- Route filters ---------------- */

  $('chips').replaceChildren();

  ['All', ...C.routes].forEach(name => {
    const chip = document.createElement('button');

    chip.type = 'button';
    chip.className = 'chip' + (name === 'All' ? ' on' : '');
    chip.textContent = name;
    chip.setAttribute('aria-pressed', String(name === 'All'));

    $('chips').appendChild(chip);
  });

  $('chips').addEventListener('click', event => {
    const chip = event.target.closest('.chip');
    if (!chip) return;

    activeFilter = chip.textContent;

    [...$('chips').children].forEach(button => {
      const selected = button === chip;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    });

    render();
  });

  $('search').addEventListener('input', render);

  /* ---------------- CSV export ---------------- */

  function csvCell(value) {
    let text = String(value ?? '');

    /*
     * Spreadsheet formula protection.
     */
    if (/^[\s]*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
  }

  $('export').addEventListener('click', () => {
    if (!adminKey) {
      toast('Organizer access is required.', true);
      return;
    }

    const header = [
      'Registered at',
      'Employee ID',
      'Name',
      'Mobile',
      'Gender',
      'Route',
      'Pickup',
      'Food',
      C.extra1.label,
      C.extra2.label
    ];

    /*
     * Exports all loaded registrations, not only the current
     * search or route filter.
     */
    const rows = [
      header,
      ...registrations.map(row => [
        row.time,
        row.empId,
        row.name,
        row.mobile,
        row.gender,
        row.route,
        row.pickup,
        row.food,
        row.shift,
        row.days
      ])
    ];

    const csv = rows
      .map(row => row.map(csvCell).join(','))
      .join('\r\n');

    const blob = new Blob(
      ['\uFEFF', csv],
      { type: 'text/csv;charset=utf-8' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'Project-picnic-registrations.csv';

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 4000);

    toast('CSV downloaded.');
  });

  /* ---------------- Reveal cards ---------------- */

  const revealElements = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });

    revealElements.forEach(element => observer.observe(element));
  } else {
    revealElements.forEach(element => element.classList.add('in'));
  }

  /* ---------------- Form submission ---------------- */

  const form = $('form');
  const submitButton = $('submit');
  const message = $('msg');

  function markBad(id) {
    const element = $(id);

    element.closest('.input').classList.add('bad');
    element.setAttribute('aria-invalid', 'true');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (submitButton.disabled) return;

    message.textContent = '';

    const values = {};
    const missing = [];

    IDS.forEach(id => {
      values[id] = $(id).value.trim();

      if (!values[id]) {
        missing.push(id);
      }
    });

    if (missing.length) {
      missing.forEach(markBad);
      message.textContent = 'Please fill in every field.';

      /*
       * Pickup can be disabled until a route is selected.
       */
      const firstFocusable = missing.find(id => !$(id).disabled);

      if (firstFocusable) {
        $(firstFocusable).focus();
      }

      return;
    }

    if (!/^[6-9]\d{9}$/.test(values.mobile)) {
      markBad('mobile');
      message.textContent = 'Enter a valid 10-digit mobile number.';
      $('mobile').focus();
      return;
    }

    const allowedPickups = C.pickupsByRoute[values.route] || [];

    if (!allowedPickups.includes(values.pickup)) {
      markBad('pickup');
      message.textContent =
        'Choose a pickup location for the selected route.';
      $('pickup').focus();
      return;
    }

    submitButton.disabled = true;
    submitButton.classList.add('loading');

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(values)
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        message.textContent =
          result.error || `Server error (${response.status}).`;

        if (response.status === 409) {
          markBad('empId');
          $('empId').focus();
        }

        return;
      }

      submitButton.classList.remove('loading');
      submitButton.classList.add('done');

      toast('Registration saved successfully.');

      form.reset();

      IDS.forEach(id => {
        $(id).closest('.input').classList.remove('bad');
        $(id).removeAttribute('aria-invalid');
      });

      updatePickupOptions();

      /*
       * Refresh organizer view only if it is currently unlocked.
       */
      if (adminKey) {
        try {
          await loadRegistrations();
        } catch {
          toast(
            'Registration saved, but the organizer list could not refresh.',
            true
          );
        }
      }
    } catch {
      /*
       * A network error may occur after the server saved data.
       * Retrying with the same employee ID is safe because the
       * database enforces uniqueness.
       */
      message.textContent =
        'Could not confirm the result. Please retry or contact the organizer.';
    } finally {
      submitButton.classList.remove('loading');

      if (submitButton.classList.contains('done')) {
        setTimeout(() => {
          submitButton.classList.remove('done');
          submitButton.disabled = false;
        }, 1500);
      } else {
        submitButton.disabled = false;
      }
    }
  });
})();
