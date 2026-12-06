(() => {
  const state = { token: localStorage.getItem('tickethub_token') || '', user: null, events: [], reservations: [], users: [], stats: null };
  const $ = (id) => document.getElementById(id);
  const role = () => state.user?.role || '';
  const isAdmin = () => role() === 'ADMIN';
  const canManage = () => ['ADMIN','ORGANIZER'].includes(role());

  function notify(message, error = false) {
    const toast = $('toast');
    toast.textContent = message;
    toast.className = 'toast show' + (error ? ' error' : '');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.className = 'toast', 3200);
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function money(value) {
    return 'LKR ' + Number(value || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function dateText(value) {
    if (!value) return 'Date not set';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleString();
  }
  function localDateTime(value) {
    if (!value) return '';
    const d = new Date(value);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  async function api(path, { method = 'GET', body, token = state.token } = {}) {
    const headers = { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const raw = await response.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch (_) { data = raw; }
    if (!response.ok) {
      if (response.status === 401 && token && !path.startsWith('/api/auth/')) {
        clearSession();
      }
      const message = data && typeof data === 'object' ? (data.message || data.error) : data;
      throw new Error(message || `Request failed (${response.status})`);
    }
    return data;
  }

  function clearSession() {
    state.token = '';
    state.user = null;
    localStorage.removeItem('tickethub_token');
    showAuth();
  }
  function showAuth() {
    $('authView').classList.remove('hidden');
    $('appView').classList.add('hidden');
    $('logoutBtn').classList.add('hidden');
    $('sessionLabel').textContent = '';
    switchAuthTab('login');
  }
  function showApp() {
    $('authView').classList.add('hidden');
    $('appView').classList.remove('hidden');
    $('logoutBtn').classList.remove('hidden');
    $('sessionLabel').textContent = `${state.user.fullName} · ${state.user.username}`;
    $('welcomeTitle').textContent = `Hello, ${state.user.fullName.split(' ')[0]}!`;
    $('welcomeSubtitle').textContent = 'Here is what is happening with your TicketHub account.';
    $('rolePill').textContent = role();
    $('reservationsTab').classList.toggle('hidden', !['CUSTOMER','ORGANIZER'].includes(role()));
    $('reservationsTab').textContent = role() === 'ORGANIZER' ? 'Event reservations' : 'My reservations';
    $('manageTab').classList.toggle('hidden', !canManage());
    $('adminTab').classList.toggle('hidden', !isAdmin());
    $('reservationsHeading').textContent = role() === 'CUSTOMER' ? 'My reservations' : 'Reservations overview';
    showPanel('events');
    loadEvents();
  }
  function switchAuthTab(tab) {
    document.querySelectorAll('[data-auth-tab]').forEach(b => b.classList.toggle('active', b.dataset.authTab === tab));
    $('loginForm').classList.toggle('hidden', tab !== 'login');
    $('registerForm').classList.toggle('hidden', tab !== 'register');
  }
  function showPanel(name) {
    ['events','reservations','manage','admin'].forEach(view => {
      $(`${view}Panel`).classList.toggle('hidden', view !== name);
      const nav = document.querySelector(`[data-view="${view}"]`);
      if (nav) nav.classList.toggle('active', view === name);
    });
    if (name === 'reservations') loadReservations();
    if (name === 'manage') renderManagedEvents();
    if (name === 'admin') loadAdmin();
  }

  async function loadEvents() {
    $('eventsGrid').innerHTML = '<div class="empty-state">Loading events…</div>';
    try {
      state.events = await api('/api/events') || [];
      renderEvents();
    } catch (e) {
      $('eventsGrid').innerHTML = `<div class="empty-state">${escapeHtml(e.message)}</div>`;
      notify(e.message, true);
    }
  }
  function renderEvents() {
    if (!state.events.length) {
      $('eventsGrid').innerHTML = '<div class="empty-state">No events found yet. Check again later.</div>';
      return;
    }
    $('eventsGrid').innerHTML = state.events.map(event => `
      <article class="event-card">
        <div class="event-top"><span class="event-tag">LIVE EVENT</span><span class="muted">${event.availableSeats} seats left</span></div>
        <h3>${escapeHtml(event.name)}</h3>
        <p class="description">${escapeHtml(event.description || 'Join us for this event.')}</p>
        <div class="event-meta"><span>⌖ ${escapeHtml(event.venue)}</span><span>◷ ${escapeHtml(dateText(event.eventDate))}</span></div>
        <div class="event-footer"><span class="price">${money(event.ticketPrice)}</span>
          ${role() === 'CUSTOMER' ? `<button class="btn btn-primary btn-small" data-book="${escapeHtml(event.id)}" ${event.availableSeats < 1 ? 'disabled' : ''}>Reserve</button>` : ''}
        </div>
      </article>`).join('');
  }

  async function loadReservations() {
    $('reservationsTable').innerHTML = '<p class="muted">Loading reservations…</p>';
    try {
      const path = role() === 'CUSTOMER' ? '/api/reservations/my' : '/api/reservations';
      state.reservations = await api(path) || [];
      renderReservations($('reservationsTable'), state.reservations, role() === 'CUSTOMER');
    } catch (e) {
      $('reservationsTable').innerHTML = `<p class="muted">${escapeHtml(e.message)}</p>`;
      notify(e.message, true);
    }
  }
  function renderReservations(target, rows, customerView) {
    if (!rows.length) { target.innerHTML = '<div class="empty-state">No reservations to display.</div>'; return; }
    const eventNames = Object.fromEntries(state.events.map(e => [e.id,e.name]));
    target.innerHTML = `<table><thead><tr><th>Ticket</th>${customerView ? '' : '<th>Customer</th>'}<th>Event</th><th>Seats</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><strong>${escapeHtml(r.reservationCode)}</strong></td>${customerView ? '' : `<td>${escapeHtml(r.customer)}</td>`}<td>${escapeHtml(eventNames[r.eventId] || r.eventId)}</td><td>${r.seats}</td><td>${money(r.amount)}</td><td><span class="status ${String(r.status).toLowerCase()}">${escapeHtml(r.status)}</span></td><td>${r.status === 'CONFIRMED' && customerView ? `<div class="table-actions"><button class="btn btn-outline btn-small" data-edit-reservation="${escapeHtml(r.id)}" data-event-id="${escapeHtml(r.eventId)}" data-seats="${r.seats}">Change tickets</button><button class="btn btn-outline btn-small" data-cancel="${escapeHtml(r.id)}">Cancel</button></div>` : r.status === 'CONFIRMED' && isAdmin() ? `<button class="btn btn-outline btn-small" data-cancel="${escapeHtml(r.id)}">Cancel</button>` : '—'}</td></tr>`).join('')}
    </tbody></table>`;
  }

  function renderManagedEvents() {
    const rows = state.events.filter(e => isAdmin() || e.organizer === state.user.username);
    if (!rows.length) { $('managedEvents').innerHTML = '<div class="empty-state">No events to manage. Create your first event.</div>'; return; }
    $('managedEvents').innerHTML = `<table><thead><tr><th>Event</th><th>Date</th><th>Seats</th><th>Price</th><th>Actions</th></tr></thead><tbody>
      ${rows.map(e => `<tr><td><strong>${escapeHtml(e.name)}</strong><br><span class="muted">${escapeHtml(e.venue)}</span></td><td>${escapeHtml(dateText(e.eventDate))}</td><td>${e.availableSeats}/${e.totalSeats}</td><td>${money(e.ticketPrice)}</td><td><div class="table-actions"><button class="btn btn-outline btn-small" data-edit-event="${escapeHtml(e.id)}">Edit</button>${isAdmin() ? `<button class="btn btn-outline btn-small" data-delete-event="${escapeHtml(e.id)}">Delete</button>` : ''}</div></td></tr>`).join('')}
    </tbody></table>`;
  }

  async function loadAdmin() {
    $('statsGrid').innerHTML = '<p class="muted">Loading statistics…</p>';
    try {
      const [stats, users, reservations, events] = await Promise.all([
        api('/api/admin/stats'), api('/api/admin/users'), api('/api/reservations'), api('/api/events')
      ]);
      state.stats = stats; state.users = users || []; state.reservations = reservations || []; state.events = events || [];
      $('statsGrid').innerHTML = [
        ['Users',stats.users],['Events',stats.events],['Tickets sold',stats.ticketsSold],['Revenue',money(stats.revenue)]
      ].map(([label,value]) => `<div class="stat-card"><span>${label}</span><strong>${value}</strong></div>`).join('');
      renderUsers();
      renderReservations($('adminReservations'), state.reservations, false);
    } catch (e) {
      $('statsGrid').innerHTML = `<div class="empty-state">${escapeHtml(e.message)}</div>`;
      notify(e.message, true);
    }
  }
  function renderUsers() {
    $('usersTable').innerHTML = `<table><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Actions</th></tr></thead><tbody>
      ${state.users.map(u => `<tr><td>${escapeHtml(u.fullName)}</td><td>${escapeHtml(u.username)}</td><td>${escapeHtml(u.role)}</td><td><div class="table-actions"><button class="btn btn-outline btn-small" data-edit-user="${escapeHtml(u.id)}">Edit</button><button class="btn btn-outline btn-small" data-delete-user="${escapeHtml(u.id)}" ${u.username === state.user.username ? 'disabled title="You cannot delete your own account"' : ''}>Delete</button></div></td></tr>`).join('')}
    </tbody></table>`;
  }

  function openEventDialog(event = null) {
    const form = $('eventForm');
    form.reset();
    form.elements.id.value = event?.id || '';
    form.elements.name.value = event?.name || '';
    form.elements.description.value = event?.description || '';
    form.elements.venue.value = event?.venue || '';
    form.elements.eventDate.value = event ? localDateTime(event.eventDate) : '';
    form.elements.totalSeats.value = event?.totalSeats ?? 20;
    form.elements.ticketPrice.value = event?.ticketPrice ?? 1000;
    $('eventDialogTitle').textContent = event ? 'Edit event' : 'Create event';
    $('eventDialog').showModal();
  }
  async function submitEvent(form) {
    const id = form.elements.id.value;
    const payload = {
      name: form.elements.name.value.trim(),
      description: form.elements.description.value.trim(),
      venue: form.elements.venue.value.trim(),
      eventDate: form.elements.eventDate.value ? `${form.elements.eventDate.value}:00` : null,
      totalSeats: Number(form.elements.totalSeats.value),
      ticketPrice: Number(form.elements.ticketPrice.value)
    };
    await api(id ? `/api/events/${id}` : '/api/events', { method: id ? 'PUT' : 'POST', body: payload });
    $('eventDialog').close();
    notify(id ? 'Event updated successfully.' : 'Event created successfully.');
    await loadEvents();
    if (!isAdmin() && role() === 'ORGANIZER') renderManagedEvents();
  }
  function openUserDialog(user) {
    const form = $('userForm');
    form.elements.id.value = user.id;
    form.elements.username.value = user.username;
    form.elements.fullName.value = user.fullName;
    $('userDialog').showModal();
  }

  $('loginForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const result = await api('/api/auth/login', { method: 'POST', token: '', body: { username: form.username.value.trim(), password: form.password.value } });
      state.token = result.token;
      localStorage.setItem('tickethub_token', state.token);
      state.user = await api('/api/auth/me');
      showApp();
      notify(`Welcome, ${state.user.fullName}!`);
    } catch (e) { notify(e.message, true); }
  });
  $('registerForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api('/api/auth/register', { method: 'POST', token: '', body: { username: form.username.value.trim(), password: form.password.value, fullName: form.fullName.value.trim(), role: form.role.value } });
      notify('Account created. Please sign in.');
      $('loginForm').elements.username.value = form.username.value.trim();
      switchAuthTab('login');
      form.reset();
    } catch (e) { notify(e.message, true); }
  });
  document.querySelectorAll('[data-auth-tab]').forEach(button => button.addEventListener('click', () => switchAuthTab(button.dataset.authTab)));
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => showPanel(button.dataset.view)));
  $('logoutBtn').addEventListener('click', () => { clearSession(); notify('You have signed out.'); });
  $('brandHome').addEventListener('click', event => { event.preventDefault(); if (state.user) showPanel('events'); });
  $('refreshEvents').addEventListener('click', loadEvents);
  $('refreshReservations').addEventListener('click', loadReservations);
  $('refreshAdmin').addEventListener('click', loadAdmin);
  $('newEventBtn').addEventListener('click', () => openEventDialog());
  $('eventForm').addEventListener('submit', async event => { event.preventDefault(); try { await submitEvent(event.currentTarget); } catch(e) { notify(e.message,true); } });
  $('userForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api(`/api/admin/users/${form.elements.id.value}`, { method:'PUT', body:{ fullName: form.elements.fullName.value.trim() } });
      $('userDialog').close(); notify('User updated.'); await loadAdmin();
    } catch(e) { notify(e.message,true); }
  });
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => $(button.dataset.close).close()));

  document.addEventListener('click', async event => {
    const book = event.target.closest('[data-book]');
    const editReservation = event.target.closest('[data-edit-reservation]');
    const cancel = event.target.closest('[data-cancel]');
    const editEvent = event.target.closest('[data-edit-event]');
    const deleteEvent = event.target.closest('[data-delete-event]');
    const editUser = event.target.closest('[data-edit-user]');
    const deleteUser = event.target.closest('[data-delete-user]');
    try {
      if (book) {
        const eventId = book.dataset.book;
        const eventInfo = state.events.find(item => item.id === eventId);
        if (!eventInfo) { notify('Event details are unavailable. Refresh the events list and try again.', true); return; }
        const maxSeats = eventInfo.availableSeats;
        const seatsText = prompt(`How many seats would you like to reserve? (1–${maxSeats})`, String(Math.min(2, maxSeats)));
        if (seatsText === null) return;
        const seats = Number(seatsText);
        if (!Number.isSafeInteger(seats) || seats < 1 || seats > maxSeats) { notify(`Enter a whole number from 1 to ${maxSeats}.`,true); return; }
        const result = await api('/api/reservations', { method:'POST', body:{ eventId, seats } });
        notify(`Reservation confirmed: ${result.reservationCode}`);
        await loadEvents();
        return;
      }
      if (editReservation) {
        const eventInfo = state.events.find(item => item.id === editReservation.dataset.eventId);
        if (!eventInfo) { notify('Event details are unavailable. Refresh the events list and try again.', true); return; }
        const maxSeats = eventInfo.availableSeats + Number(editReservation.dataset.seats);
        const seatsText = prompt(`How many tickets would you like to have? (1–${maxSeats})`, editReservation.dataset.seats);
        if (seatsText === null) return;
        const seats = Number(seatsText);
        if (!Number.isSafeInteger(seats) || seats < 1 || seats > maxSeats) { notify(`Enter a whole number from 1 to ${maxSeats}.`,true); return; }
        await api(`/api/reservations/${editReservation.dataset.editReservation}`, { method:'PUT', body:{ seats } });
        notify('Ticket count updated.');
        await loadEvents();
        await loadReservations();
        return;
      }
      if (cancel) {
        if (!confirm('Cancel this reservation? The seats will be returned to the event.')) return;
        await api(`/api/reservations/${cancel.dataset.cancel}`, { method:'DELETE' });
        notify('Reservation cancelled.');
        await loadEvents();
        if (isAdmin()) await loadAdmin(); else await loadReservations();
        return;
      }
      if (editEvent) {
        const item = state.events.find(e => e.id === editEvent.dataset.editEvent);
        if (item) openEventDialog(item);
        return;
      }
      if (deleteEvent) {
        if (!confirm('Delete this event? Events with reservations cannot be deleted.')) return;
        await api(`/api/events/${deleteEvent.dataset.deleteEvent}`, { method:'DELETE' });
        notify('Event deleted.'); await loadEvents(); renderManagedEvents(); return;
      }
      if (editUser) {
        const user = state.users.find(u => u.id === editUser.dataset.editUser);
        if (user) openUserDialog(user);
        return;
      }
      if (deleteUser) {
        const user = state.users.find(u => u.id === deleteUser.dataset.deleteUser);
        if (!user || user.username === state.user.username) return;
        if (!confirm(`Delete account "${user.username}"? Accounts with confirmed reservations cannot be deleted.`)) return;
        await api(`/api/admin/users/${user.id}`, { method:'DELETE' });
        notify('User deleted.'); await loadAdmin();
      }
    } catch(e) { notify(e.message,true); }
  });

  async function start() {
    if (!state.token) { showAuth(); return; }
    try {
      state.user = await api('/api/auth/me');
      showApp();
    } catch (_) {
      clearSession();
      notify('Please sign in again.', true);
    }
  }
  start();
})();