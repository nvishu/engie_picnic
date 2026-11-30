/* ============================================================
   Engie Annual Picnic — app.js
   ============================================================ */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const C = CONFIG;

  /* ---------------- dropdowns ---------------- */
  const fill = (id, list, ph) => {
    $(id).innerHTML =
      `<option value="" disabled selected>${ph}</option>` +
      list.map(o => `<option>${o}</option>`).join('');
  };

  fill('gender', C.gender, 'Select gender');
  fill('route', C.routes, 'Select route');
  fill('pickup', C.pickups, 'Select pickup point');
  fill('food', C.food, 'Select food');
  fill('shift', C.extra1.options, 'Select ' + C.extra1.label.toLowerCase());
  fill('days', C.extra2.options, 'Select ' + C.extra2.label.toLowerCase());

  $('l1').textContent = $('h1').textContent = C.extra1.label;
  $('l2').textContent = $('h2').textContent = C.extra2.label;
  document.title = C.event.name + ' · Registration';

  /* ---------------- hero meta + boarding pass ---------------- */
  const metaBits = [];
  if (C.event.date) metaBits.push(`<span><svg class="ico" viewBox="0 0 24 24"><use href="#i-calendar"/></svg>${C.event.date}</span>`);
  if (C.event.venue) metaBits.push(`<span><svg class="ico" viewBox="0 0 24 24"><use href="#i-pin"/></svg>${C.event.venue}</span>`);
  metaBits.push(`<span><svg class="ico" viewBox="0 0 24 24"><use href="#i-bus"/></svg>${C.routes.join(' · ')} routes</span>`);
  $('meta').innerHTML = metaBits.join('');

  $('passDate').textContent = C.event.date || 'TBA';
  $('passRoutes').textContent = C.routes.join(' · ');

  /* ---------------- helpers ---------------- */
  const IDS = ['empId', 'name', 'mobile', 'gender', 'route', 'pickup', 'food', 'shift', 'days'];
  let data = [];
  let filter = 'All';

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hue = s => [...String(s)].reduce((a, c) => a + c.charCodeAt(0) * 7, 0) % 360;
  const initials = n => String(n).trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';

  function toast(text, err) {
    const el = $('toast');
    el.textContent = text;
    el.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { el.className = 'toast'; }, 3800);
  }

  function countUp(el, to) {
    const from = Number(el.textContent) || 0;
    if (from === to) { el.textContent = to; return; }
    const t0 = performance.now();
    (function step(t) {
      const p = Math.min((t - t0) / 700, 1);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ---------------- stats ---------------- */
  const STAT_COLORS = ['#22d3ee', '#4f8cff', '#ffc247', '#34d399', '#ff6b81', '#8b7cff'];

  function stats() {
    const items = [{ label: 'Total registered', value: data.length }]
      .concat(C.routes.map(r => ({ label: r + ' route', value: data.filter(x => x.route === r).length })))
      .concat(C.food.map(f => ({ label: f + ' meals', value: data.filter(x => x.food === f).length })));

    const host = $('stats');
    if (host.children.length !== items.length) {
      host.innerHTML = items.map((it, i) =>
        `<div class="stat" style="--c:${STAT_COLORS[i % STAT_COLORS.length]}"><b>0</b><span>${esc(it.label)}</span></div>`
      ).join('');
    }
    [...host.children].forEach((el, i) => countUp(el.querySelector('b'), items[i].value));
  }

  /* ---------------- table ---------------- */
  function render(newId) {
    const q = $('search').value.trim().toLowerCase();
    const list = data.filter(r =>
      (filter === 'All' || r.route === filter) &&
      Object.values(r).join(' ').toLowerCase().includes(q)
    );

    $('count').textContent = data.length;
    $('empty').style.display = list.length ? 'none' : 'flex';

    $('rows').innerHTML = list.map((r, i) => {
      const ri = Math.max(0, C.routes.indexOf(r.route)) % 3;
      const fi = Math.max(0, C.food.indexOf(r.food)) % 2;
      return `<tr class="${r.empId === newId ? 'new' : ''}">
        <td class="num">${i + 1}</td>
        <td>
          <div class="emp">
            <i style="background:hsl(${hue(r.name)} 62% 44%)">${esc(initials(r.name))}</i>
            <div><b>${esc(r.name)}</b><small>ID ${esc(r.empId)}</small></div>
          </div>
        </td>
        <td>${esc(r.mobile)}</td>
        <td>${esc(r.gender)}</td>
        <td><span class="tag r${ri}">${esc(r.route)}</span></td>
        <td>${esc(r.pickup)}</td>
        <td><span class="tag f${fi}">${esc(r.food)}</span></td>
        <td>${esc(r.shift)}</td>
        <td>${esc(r.days)}</td>
        <td class="num">${esc(r.time)}</td>
      </tr>`;
    }).join('');
  }

  /* ---------------- data ---------------- */
  async function load(newId) {
    try {
      const res = await fetch('/api/registrations', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('bad status');
      data = await res.json();

      stats();
      render(newId);

      $('passCount').textContent = `${data.length} employee${data.length === 1 ? '' : 's'} registered`;
      $('passSeat').textContent = '#' + String(data.length + 1).padStart(2, '0');
    } catch {
      toast('Cannot reach the server. Run: node server.js', true);
    }
  }

  /* ---------------- progress ---------------- */
  function updateProgress() {
    const n = IDS.filter(i => $(i).value.trim()).length;
    $('progLabel').textContent = `${n} of ${IDS.length} complete`;
    $('progBar').style.width = (n / IDS.length * 100) + '%';
  }

  IDS.forEach(id => {
    const el = $(id);
    const clear = () => { el.closest('.input').classList.remove('bad'); updateProgress(); };
    el.addEventListener('input', clear);
    el.addEventListener('change', clear);
  });
  updateProgress();

  $('mobile').addEventListener('input', e => {
    e.target.value = e.target.value.replace(/\D/g, '');
  });

  /* ---------------- filters ---------------- */
  $('chips').innerHTML = ['All', ...C.routes]
    .map(n => `<button type="button" class="chip${n === 'All' ? ' on' : ''}">${n}</button>`)
    .join('');

  $('chips').addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    filter = chip.textContent;
    [...$('chips').children].forEach(c => c.classList.toggle('on', c === chip));
    render();
  });

  $('search').addEventListener('input', () => render());

  /* ---------------- CSV export ---------------- */
  $('export').addEventListener('click', () => {
    const q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const header = ['Registered at', 'Emp ID', 'Name', 'Mobile', 'Gender', 'Route', 'Pickup', 'Food', C.extra1.label, C.extra2.label];
    const rows = [header, ...data.map(r => [r.time, r.empId, r.name, r.mobile, r.gender, r.route, r.pickup, r.food, r.shift, r.days])];

    const blob = new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'engie-picnic-registrations.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('CSV downloaded.');
  });

  /* ---------------- ripple ---------------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('.btn');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    const d = Math.max(r.width, r.height);
    const s = document.createElement('span');
    s.className = 'ripple';
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(s);
    setTimeout(() => s.remove(), 700);
  });

  /* ---------------- confetti ---------------- */
  function confetti(x, y) {
    const cv = $('fx');
    const g = cv.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;

    cv.width = W * dpr;
    cv.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#22d3ee', '#4f8cff', '#8b7cff', '#ffc247', '#34d399', '#ff6b81'];
    const parts = Array.from({ length: 130 }, () => ({
      x, y,
      vx: (Math.random() - .5) * 17,
      vy: Math.random() * -15 - 4,
      s: Math.random() * 8 + 4,
      r: Math.random() * 6,
      vr: (Math.random() - .5) * .4,
      c: colors[Math.random() * colors.length | 0]
    }));

    const token = (confetti.token = (confetti.token || 0) + 1);

    (function tick() {
      if (token !== confetti.token) return;
      g.clearRect(0, 0, W, H);
      let alive = 0;

      for (const p of parts) {
        p.vy += .42;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        p.vx *= .995;
        if (p.y < H + 40) alive++;

        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.r);
        g.fillStyle = p.c;
        g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        g.restore();
      }

      if (alive) requestAnimationFrame(tick);
      else g.clearRect(0, 0, W, H);
    })();
  }

  /* ---------------- reveal on scroll ---------------- */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.08 });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('in'));
  }

  /* ---------------- submit ---------------- */
  const btn = $('submit');

  $('form').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('msg');
    msg.textContent = '';

    const v = {};
    const bad = [];

    IDS.forEach(i => {
      v[i] = $(i).value.trim();
      if (!v[i]) bad.push(i);
    });

    if (bad.length) {
      bad.forEach(i => $(i).closest('.input').classList.add('bad'));
      msg.textContent = 'Please fill in every field.';
      $(bad[0]).focus();
      return;
    }

    if (!/^[6-9]\d{9}$/.test(v.mobile)) {
      $('mobile').closest('.input').classList.add('bad');
      msg.textContent = 'Enter a valid 10-digit mobile number.';
      $('mobile').focus();
      return;
    }

    if (data.some(r => r.empId.toLowerCase() === v.empId.toLowerCase())) {
      $('empId').closest('.input').classList.add('bad');
      msg.textContent = `Employee ID ${v.empId} is already registered.`;
      $('empId').focus();
      return;
    }

    btn.disabled = true;
    btn.classList.add('loading');

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(v)
      });

      const j = await res.json().catch(() => ({}));
      btn.classList.remove('loading');

      if (!res.ok) {
        msg.textContent = j.error || `Server error (${res.status}). Please try again.`;
        btn.disabled = false;
        return;
      }

      btn.classList.add('done');
      const r = btn.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 2);
      toast("You're in! Your seat is confirmed.");

      await load(v.empId);

      $('form').reset();
      IDS.forEach(i => $(i).closest('.input').classList.remove('bad'));
      updateProgress();

      setTimeout(() => {
        btn.classList.remove('done');
        btn.disabled = false;
      }, 2300);
    } catch (err) {
      btn.classList.remove('loading');
      btn.disabled = false;
      msg.textContent = 'Cannot reach server. Is it running? (node server.js)';
    }
  });

  /* ---------------- boot ---------------- */
  load();
})();
