// Porta Pic Admin Portal — Hardened Login Gate, Booking Dashboard & Booking Detail (Zero innerHTML)

document.addEventListener('DOMContentLoaded', () => {
  initAdminPortal();
});

function initAdminPortal() {
  const cfg = window.PORTAPIC_CONFIG || {};
  const apiBase = cfg.API_BASE_URL || '/api';
  const fetchCredentials = cfg.isLocal ? 'include' : 'same-origin';

  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  // DOM: Login Gate
  const loginGate = document.getElementById('admin-login-gate');
  const loginCard = document.getElementById('admin-login-card');
  const loginForm = document.getElementById('admin-login-form');
  const inputWrap = document.getElementById('admin-input-wrap');
  const passwordInput = document.getElementById('admin-password');
  const honeypotInput = document.getElementById('admin-company-url');
  const eyeToggle = document.getElementById('admin-eye-toggle');
  const iconEyeOpen = document.getElementById('icon-eye-open');
  const iconEyeClosed = document.getElementById('icon-eye-closed');
  const submitBtn = document.getElementById('admin-submit-btn');
  const statusBanner = document.getElementById('admin-status-banner');
  const statusIcon = document.getElementById('admin-status-icon');
  const statusText = document.getElementById('admin-status-text');

  // DOM: App Shell & Navbar
  const appShell = document.getElementById('admin-app-shell');
  const navHomeBtn = document.getElementById('nav-home-btn');
  const refreshBtn = document.getElementById('btn-admin-refresh');
  const logoutBtn = document.getElementById('admin-logout-btn');

  // DOM: Dashboard View
  const dashboardView = document.getElementById('admin-dashboard-view');
  const kpiPending = document.getElementById('kpi-pending');
  const kpiConfirmed = document.getElementById('kpi-confirmed');
  const kpiConfirmedSub = document.getElementById('kpi-confirmed-sub');
  const kpiCustomFrame = document.getElementById('kpi-custom-frame');
  const kpiThisMonth = document.getElementById('kpi-this-month');
  const statusFilterBtns = Array.from(document.querySelectorAll('[data-status-filter]'));
  const packageFilterBtns = Array.from(document.querySelectorAll('[data-package-filter]'));
  const searchInput = document.getElementById('admin-search-input');
  const sortDropdown = document.getElementById('sort-dropdown');
  const sortBtn = document.getElementById('admin-sort-btn');
  const sortMenu = document.getElementById('admin-sort-menu');
  const sortOptionBtns = Array.from(document.querySelectorAll('[data-sort-option]'));
  const tableBody = document.getElementById('booking-table-body');
  const paginationInfo = document.getElementById('pagination-info');
  const paginationControls = document.getElementById('pagination-controls');

  // DOM: Calendar & Block Date
  const calPrevBtn = document.getElementById('cal-prev-btn');
  const calNextBtn = document.getElementById('cal-next-btn');
  const calMonthDropdown = document.getElementById('cal-month-dropdown');
  const calMonthBtn = document.getElementById('cal-month-btn');
  const calMonthBtnText = document.getElementById('cal-month-btn-text');
  const calMonthMenu = document.getElementById('cal-month-menu');
  const calYearDropdown = document.getElementById('cal-year-dropdown');
  const calYearBtn = document.getElementById('cal-year-btn');
  const calYearBtnText = document.getElementById('cal-year-btn-text');
  const calYearMenu = document.getElementById('cal-year-menu');
  const calGrid = document.getElementById('admin-cal-grid');
  const calDayBookings = document.getElementById('calendar-day-bookings');
  const blockForm = document.getElementById('block-date-form');
  const blockDateInput = document.getElementById('block-date-input');
  const blockReasonInput = document.getElementById('block-reason-input');
  const blockSubmitBtn = document.getElementById('btn-block-date');
  const blockFeedback = document.getElementById('block-date-feedback');
  const blockedDatesList = document.getElementById('blocked-dates-list');

  // DOM: Detail View
  const detailView = document.getElementById('admin-detail-view');
  const detailRefreshError = document.getElementById('detail-refresh-error');
  const backDashboardBtn = document.getElementById('btn-back-dashboard');
  const copyCodeBtn = document.getElementById('btn-copy-code');
  const copyWaBtn = document.getElementById('btn-copy-wa');

  // DOM: Modal
  const confirmModal = document.getElementById('admin-confirm-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalTarget = document.getElementById('modal-target');
  const modalCancelBtn = document.getElementById('modal-cancel-btn');
  const modalConfirmBtn = document.getElementById('modal-confirm-btn');

  // CSP-safe logo resolver (retries root-relative path on /admin/ before falling back to PP badge)
  document.querySelectorAll('[data-emblem-img]').forEach((img) => {
    function handleLogoError() {
      if (!img.dataset.retriedRoot) {
        img.dataset.retriedRoot = '1';
        img.src = '/assets/logos/logo-portapic.png';
        return;
      }
      img.classList.add('is-hidden');
      const fb = img.nextElementSibling;
      if (fb) fb.classList.add('is-visible');
    }

    img.addEventListener('error', handleLogoError);
    if (img.complete && img.naturalWidth === 0) {
      handleLogoError();
    }
  });

  if (!loginForm || !passwordInput || !submitBtn) return;

  // App State
  const now = new Date();
  const state = {
    authenticated: false,
    view: 'dashboard', // 'dashboard' | 'detail'
    statusFilter: 'all',
    packageFilter: 'all',
    sortBy: 'status_priority',
    search: '',
    page: 1,
    limit: 10,
    allBookings: [],
    bookingsLoaded: false,
    selectedBookingId: null,
    activeDetail: null,
    calYear: now.getFullYear(),
    calMonth: now.getMonth() + 1,
    selectedCalDate: null,
    scheduleMap: new Map(),
    scheduleLoaded: false,
    maxBookingsPerDay: 2,
    allBlockedDates: [],
    pendingModalAction: null,
  };

  let isSubmitting = false;
  let lockoutTimer = null;
  let lockoutUntil = 0;

  // ---- Security & Formatting Helpers ----
  function adminHeaders(extra = {}) {
    return { 'X-Requested-With': 'PortaPicAdmin', ...extra };
  }

  async function apiFetch(path, options = {}) {
    const res = await fetch(`${apiBase}${path}`, {
      cache: 'no-store',
      ...options,
      headers: adminHeaders(options.headers || {}),
      credentials: fetchCredentials,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && state.authenticated) {
      showLoginGate();
    }
    return { ok: res.ok, status: res.status, headers: res.headers, data };
  }

  function isSafeAssetOrBlobUrl(url) {
    if (!url || typeof url !== 'string') return false;
    if (/^\/?assets\//i.test(url)) return true;
    try {
      const u = new URL(url, window.location.origin);
      if (u.protocol === 'https:' && u.hostname.endsWith('.public.blob.vercel-storage.com')) {
        return true;
      }
      if (
        cfg.isLocal &&
        (u.hostname === 'localhost' || u.hostname === '127.0.0.1') &&
        u.pathname.startsWith('/uploads/')
      ) {
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
  }

  function formatIdr(amount) {
    return `Rp${Number(amount || 0).toLocaleString('id-ID')}`;
  }

  function formatDateShort(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return `${DAYS_SHORT[dt.getDay()]}, ${d} ${MONTHS_SHORT[m - 1]} ${y}`;
  }

  function formatDateLong(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
    const [y, m, d] = dateStr.split('-').map(Number);
    return `${d} ${MONTHS_ID[m - 1]} ${y}`;
  }

  function buildWhatsAppUrl(phone, bookingCode, customerName) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
    const msg = `Halo ${customerName || 'Kak'}, ini dari tim Porta Pic terkait booking ${bookingCode || ''}.`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val == null || val === '' ? '-' : String(val);
  }

  // ---- Login Gate UI Helpers ----
  function setStatus(type, message) {
    if (!statusBanner || !statusText || !statusIcon) return;
    statusBanner.classList.remove('is-visible', 'is-error', 'is-warning', 'is-success');
    if (!type || !message) {
      statusText.textContent = '';
      return;
    }
    statusText.textContent = String(message);
    statusIcon.textContent = type === 'success' ? '✓' : '!';
    statusBanner.classList.add('is-visible', type === 'error' ? 'is-error' : type === 'warning' ? 'is-warning' : 'is-success');
  }

  function triggerShake() {
    if (!loginCard) return;
    loginCard.classList.remove('is-shaking');
    void loginCard.offsetWidth;
    loginCard.classList.add('is-shaking');
  }

  function clearLockout() {
    if (lockoutTimer) {
      clearInterval(lockoutTimer);
      lockoutTimer = null;
    }
    lockoutUntil = 0;
    passwordInput.disabled = false;
    if (eyeToggle) eyeToggle.disabled = false;
    if (inputWrap) inputWrap.classList.remove('is-locked');
    submitBtn.disabled = false;
    submitBtn.classList.remove('is-locked');
    submitBtn.textContent = 'Masuk Dashboard';
  }

  function startLockout(seconds) {
    clearLockout();
    const safeSec = Math.max(1, Math.ceil(Number(seconds) || 60));
    lockoutUntil = Date.now() + safeSec * 1000;
    passwordInput.value = '';
    passwordInput.disabled = true;
    if (eyeToggle) eyeToggle.disabled = true;
    if (inputWrap) {
      inputWrap.classList.remove('is-error');
      inputWrap.classList.add('is-locked');
    }
    submitBtn.disabled = true;
    submitBtn.classList.remove('is-loading');
    submitBtn.classList.add('is-locked');
    submitBtn.textContent = 'Terkunci Sementara';

    function updateCountdown() {
      const remaining = Math.ceil((lockoutUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        clearLockout();
        setStatus(null, '');
        passwordInput.focus();
        return;
      }
      setStatus('warning', `Terlalu banyak percobaan. Coba lagi dalam ${remaining} detik.`);
    }
    updateCountdown();
    lockoutTimer = setInterval(updateCountdown, 1000);
  }

  let dashboardLoadSeq = 0;
  let detailLoadSeq = 0;

  async function loadDashboardWithSkeleton(minMs = 280) {
    const seq = ++dashboardLoadSeq;
    if (dashboardView) dashboardView.setAttribute('aria-busy', 'true');
    showRefreshSkeletons();

    const schedulePromise = loadAdminSchedule({ deferRender: true });
    const bookingsPromise = loadBookings({ deferRender: true });
    const minShimmer = new Promise((resolve) => setTimeout(resolve, minMs));

    let kpiData = null;
    try {
      const results = await Promise.allSettled([schedulePromise, bookingsPromise, minShimmer]);
      if (results[1].status === 'fulfilled') {
        kpiData = results[1].value;
      }
    } finally {
      if (seq === dashboardLoadSeq) {
        if (state.view === 'dashboard') {
          renderKpi(kpiData || state.lastKpi || {});
          applyClientFiltersAndRender();
          renderCalendar();
          renderCalendarDayBookings();
          renderBlockedDatesList();
        }
        if (dashboardView) dashboardView.removeAttribute('aria-busy');
      }
    }
  }

  function enterAuthenticatedApp(immediate = false, prefetched = false) {
    state.authenticated = true;
    passwordInput.value = '';
    document.body.classList.add('is-authenticated');

    const params = new URLSearchParams(window.location.search);
    const deepCode = params.get('code');
    const hasDeepCode = Boolean(deepCode && /^PP-\d{4}-[A-Z0-9]{4,}$/i.test(deepCode));

    if (!prefetched) {
      if (hasDeepCode) {
        loadAdminSchedule();
      } else {
        state.view = 'dashboard';
        loadDashboardWithSkeleton(280);
      }
    }

    const reveal = () => {
      loginGate.classList.add('is-hidden');
      loginGate.classList.remove('is-exiting');
      appShell.classList.remove('is-hidden');

      if (hasDeepCode) {
        openBookingDetail(deepCode);
      } else {
        state.view = 'dashboard';
        detailView.classList.add('is-hidden');
        dashboardView.classList.remove('is-hidden');
      }
    };

    if (immediate) {
      reveal();
    } else {
      loginGate.classList.add('is-exiting');
      setTimeout(reveal, 180);
    }
  }

  function showLoginGate() {
    state.authenticated = false;
    state.allBookings = [];
    state.bookingsLoaded = false;
    state.scheduleLoaded = false;
    state.activeDetail = null;
    [kpiPending, kpiConfirmed, kpiCustomFrame, kpiThisMonth].forEach((el) => {
      if (!el) return;
      if (el._kpiRafId) {
        cancelAnimationFrame(el._kpiRafId);
        el._kpiRafId = null;
      }
      el.textContent = '0';
    });
    clearLockout();
    setStatus(null, '');
    passwordInput.value = '';
    passwordInput.type = 'password';
    if (iconEyeOpen && iconEyeClosed) {
      iconEyeOpen.classList.remove('is-hidden');
      iconEyeClosed.classList.add('is-hidden');
    }
    if (eyeToggle) eyeToggle.setAttribute('aria-pressed', 'false');
    if (inputWrap) inputWrap.classList.remove('is-error', 'is-locked');
    submitBtn.disabled = false;
    submitBtn.classList.remove('is-loading', 'is-locked');
    submitBtn.textContent = 'Masuk Dashboard';

    document.body.classList.remove('is-authenticated');
    appShell.classList.add('is-hidden');
    loginGate.classList.remove('is-hidden', 'is-exiting');
    passwordInput.focus();
  }

  // ---- View Switching ----
  function showDashboardView(forceReload = false) {
    state.view = 'dashboard';
    detailView.classList.add('is-hidden');
    dashboardView.classList.remove('is-hidden');
    const url = new URL(window.location.href);
    if (url.searchParams.has('code')) {
      url.searchParams.delete('code');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
    if (forceReload || !state.bookingsLoaded) {
      loadDashboardWithSkeleton(280);
    } else {
      applyClientFiltersAndRender();
      renderCalendar();
      renderCalendarDayBookings();
      renderBlockedDatesList();
    }
  }

  function setDetailRefreshError(message) {
    if (!detailRefreshError) return;
    if (!message) {
      detailRefreshError.textContent = '';
      detailRefreshError.classList.add('is-hidden');
      return;
    }
    detailRefreshError.textContent = String(message);
    detailRefreshError.classList.remove('is-hidden');
  }

  async function fetchBookingDetailData(idOrCode) {
    const { ok, data } = await apiFetch(`/admin/bookings/${encodeURIComponent(String(idOrCode))}`);
    if (!ok || !data || !data.data) return null;
    return data.data;
  }

  async function openBookingDetail(idOrCode) {
    const seq = ++detailLoadSeq;
    state.view = 'detail';
    setDetailRefreshError('');
    dashboardView.classList.add('is-hidden');
    detailView.classList.remove('is-hidden');
    if (detailView) detailView.setAttribute('aria-busy', 'true');
    showDetailRefreshSkeletons({ includeCode: true });
    window.scrollTo({ top: 0, behavior: 'instant' });

    const fetchPromise = fetchBookingDetailData(idOrCode);
    const minShimmer = new Promise((resolve) => setTimeout(resolve, 280));

    let b = null;
    try {
      const results = await Promise.allSettled([fetchPromise, minShimmer]);
      if (results[0].status === 'fulfilled') {
        b = results[0].value;
      }
    } finally {
      if (seq === detailLoadSeq) {
        if (detailView) detailView.removeAttribute('aria-busy');
        if (state.view === 'detail') {
          if (b) {
            state.activeDetail = b;
            const url = new URL(window.location.href);
            url.searchParams.set('code', b.booking_code);
            window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
            renderBookingDetail(b);
          } else {
            showDashboardView();
          }
        }
      }
    }
  }

  // ---- Dashboard Data & Instant Client-Side Filtering (Zero innerHTML) ----
  async function loadBookings(opts = {}) {
    const { ok, data } = await apiFetch('/admin/bookings?limit=1000');
    if (!ok) return null;

    state.allBookings = Array.isArray(data.data) ? data.data : [];
    state.bookingsLoaded = true;
    const kpiData = data.kpi || {};
    state.lastKpi = kpiData;
    if (!opts.deferRender) {
      renderKpi(kpiData);
      applyClientFiltersAndRender();
      renderCalendarDayBookings();
    }
    return kpiData;
  }

  const STATUS_PRIORITY = {
    pending: 0,
    confirmed: 1,
    completed: 2,
    rejected: 3,
  };

  function compareBookings(a, b) {
    const dateA = String(a.event_date || '');
    const dateB = String(b.event_date || '');
    const createdA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const createdB = b.created_at ? new Date(b.created_at).getTime() : 0;

    if (state.sortBy === 'event_asc') {
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      return createdB - createdA;
    }
    if (state.sortBy === 'event_desc') {
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return createdB - createdA;
    }
    if (state.sortBy === 'newest') {
      if (createdB !== createdA) return createdB - createdA;
      return (b.id || 0) - (a.id || 0);
    }

    // Default: strict status priority (pending > confirmed > completed > rejected), then upcoming event_date
    const prioA = Object.prototype.hasOwnProperty.call(STATUS_PRIORITY, a.status) ? STATUS_PRIORITY[a.status] : 99;
    const prioB = Object.prototype.hasOwnProperty.call(STATUS_PRIORITY, b.status) ? STATUS_PRIORITY[b.status] : 99;
    if (prioA !== prioB) return prioA - prioB;
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return createdB - createdA;
  }

  function applyClientFiltersAndRender() {
    const statusTarget = state.statusFilter;
    const pkgTarget = state.packageFilter;
    const query = state.search.toLowerCase();

    const filtered = state.allBookings
      .filter((b) => {
        if (statusTarget !== 'all' && b.status !== statusTarget) return false;
        if (pkgTarget !== 'all' && b.service_type !== pkgTarget) return false;
        if (query) {
          const haystack = [
            b.booking_code,
            b.customer_name,
            b.whatsapp_number,
            b.event_location,
            b.event_name,
            b.package_name,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort(compareBookings);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / state.limit));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    const startIdx = (state.page - 1) * state.limit;
    const pageRows = filtered.slice(startIdx, startIdx + state.limit);

    renderBookingTable(pageRows);
    renderPagination({ page: state.page, limit: state.limit, total, totalPages });
  }

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function animateKpiCount(el, targetValue) {
    if (!el) return;
    const end = Math.max(0, Math.round(Number(targetValue) || 0));
    if (el._kpiRafId) {
      cancelAnimationFrame(el._kpiRafId);
      el._kpiRafId = null;
    }

    const start = Math.max(0, parseInt(el.textContent || '0', 10) || 0);
    if (prefersReducedMotion || start === end) {
      el.textContent = String(end);
      return;
    }

    const duration = 550;
    const startTime = performance.now();

    function tick(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(start + (end - start) * eased));
      if (t < 1) {
        el._kpiRafId = requestAnimationFrame(tick);
      } else {
        el.textContent = String(end);
        el._kpiRafId = null;
      }
    }

    el._kpiRafId = requestAnimationFrame(tick);
  }

  function renderKpi(kpi) {
    animateKpiCount(kpiPending, kpi.pending || 0);
    animateKpiCount(kpiConfirmed, kpi.confirmed || 0);
    if (kpiConfirmedSub) {
      kpiConfirmedSub.textContent = kpi.nextConfirmedDate
        ? `Terdekat: ${formatDateShort(kpi.nextConfirmedDate)}.`
        : 'Belum ada jadwal terdekat.';
    }
    animateKpiCount(kpiCustomFrame, kpi.customFrame || 0);
    animateKpiCount(kpiThisMonth, kpi.thisMonth || 0);
  }

  function renderBookingTable(rows) {
    tableBody.textContent = '';

    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.textContent = 'Belum ada booking yang sesuai filter.';
      tr.appendChild(td);
      tableBody.appendChild(tr);
      return;
    }

    rows.forEach((b) => {
      const tr = document.createElement('tr');
      tr.addEventListener('click', () => {
        openBookingDetail(b.booking_code);
      });

      // Col 1: Code + Event Date & Time
      const td1 = document.createElement('td');
      const codeEl = document.createElement('span');
      codeEl.className = 'cell-primary';
      codeEl.textContent = b.booking_code;
      const dateEl = document.createElement('span');
      dateEl.className = 'cell-sub';
      dateEl.textContent = formatDateShort(b.event_date);
      const timeEl = document.createElement('span');
      timeEl.className = 'cell-sub';
      timeEl.textContent = `${b.start_time || '-'} - ${b.end_time || '-'}`;
      td1.append(codeEl, dateEl, timeEl);

      // Col 2: Customer & WhatsApp (clickable WA link)
      const td2 = document.createElement('td');
      const nameEl = document.createElement('span');
      nameEl.className = 'cell-primary';
      nameEl.textContent = b.customer_name;
      const waEl = document.createElement('a');
      waEl.className = 'cell-sub cell-wa-link';
      waEl.href = buildWhatsAppUrl(b.whatsapp_number, b.booking_code, b.customer_name);
      waEl.target = '_blank';
      waEl.rel = 'noopener noreferrer';
      waEl.textContent = b.whatsapp_number;
      waEl.addEventListener('click', (e) => {
        e.stopPropagation();
      });
      td2.append(nameEl, waEl);

      // Col 3: Package & Location
      const td3 = document.createElement('td');
      const pkgEl = document.createElement('span');
      pkgEl.className = 'cell-primary';
      pkgEl.textContent = b.service_type === 'partnership' ? 'PARTNERSHIP' : 'PAKET REGULER';
      const locEl = document.createElement('span');
      locEl.className = 'cell-sub';
      locEl.textContent = b.event_location;
      td3.append(pkgEl, locEl);

      // Col 4: Status
      const td4 = document.createElement('td');
      const stEl = document.createElement('span');
      stEl.className = `status-text status-${b.status}`;
      stEl.textContent = String(b.status || '').toUpperCase();
      td4.appendChild(stEl);

      // Col 5: Flat, locked-position Quick Actions with vertical divider
      const td5 = document.createElement('td');
      const wrap = document.createElement('div');
      wrap.className = 'quick-actions';

      const leftSlot = document.createElement('div');
      leftSlot.className = 'quick-actions-left';

      if (b.status === 'pending') {
        const approveBtn = document.createElement('button');
        approveBtn.type = 'button';
        approveBtn.className = 'action-flat-btn is-approve';
        approveBtn.title = 'Konfirmasi Booking';
        approveBtn.setAttribute('aria-label', 'Konfirmasi Booking');
        approveBtn.textContent = '✓';
        approveBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openConfirmModal('confirmed', b);
        });

        const rejectBtn = document.createElement('button');
        rejectBtn.type = 'button';
        rejectBtn.className = 'action-flat-btn is-reject';
        rejectBtn.title = 'Tolak Booking';
        rejectBtn.setAttribute('aria-label', 'Tolak Booking');
        rejectBtn.textContent = 'x';
        rejectBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openConfirmModal('rejected', b);
        });
        leftSlot.append(approveBtn, rejectBtn);
      } else if (b.status === 'confirmed') {
        const completeBtn = document.createElement('button');
        completeBtn.type = 'button';
        completeBtn.className = 'action-flat-btn is-complete';
        completeBtn.textContent = 'Complete';
        completeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openConfirmModal('completed', b);
        });
        leftSlot.appendChild(completeBtn);
      }

      const divider = document.createElement('span');
      divider.className = 'quick-actions-divider';
      divider.setAttribute('aria-hidden', 'true');

      const rightSlot = document.createElement('div');
      rightSlot.className = 'quick-actions-right';

      const detailBtn = document.createElement('button');
      detailBtn.type = 'button';
      detailBtn.className = 'action-flat-btn is-detail';
      detailBtn.title = 'Lihat Detail';
      detailBtn.setAttribute('aria-label', 'Lihat Detail Booking');
      detailBtn.textContent = '>';
      detailBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openBookingDetail(b.booking_code);
      });
      rightSlot.appendChild(detailBtn);

      wrap.append(leftSlot, divider, rightSlot);
      td5.appendChild(wrap);
      tr.append(td1, td2, td3, td4, td5);
      tableBody.appendChild(tr);
    });
  }

  function renderPagination(pg) {
    const total = pg.total || 0;
    const start = total === 0 ? 0 : (pg.page - 1) * pg.limit + 1;
    const end = Math.min(total, pg.page * pg.limit);
    paginationInfo.textContent = `Menampilkan ${start}–${end} dari ${total} booking`;

    paginationControls.textContent = '';
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'page-btn';
    prevBtn.textContent = '‹';
    prevBtn.disabled = pg.page <= 1;
    prevBtn.addEventListener('click', () => {
      state.page = Math.max(1, state.page - 1);
      applyClientFiltersAndRender();
    });
    paginationControls.appendChild(prevBtn);

    for (let p = 1; p <= pg.totalPages; p += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `page-btn${p === pg.page ? ' is-active' : ''}`;
      btn.textContent = String(p);
      btn.addEventListener('click', () => {
        state.page = p;
        applyClientFiltersAndRender();
      });
      paginationControls.appendChild(btn);
    }

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'page-btn';
    nextBtn.textContent = '›';
    nextBtn.disabled = pg.page >= pg.totalPages;
    nextBtn.addEventListener('click', () => {
      state.page = Math.min(pg.totalPages, state.page + 1);
      applyClientFiltersAndRender();
    });
    paginationControls.appendChild(nextBtn);
  }

  // ---- Custom Downward Dropdowns & Calendar (0ms Client-Side Cache) ----
  function closeAllDropdowns() {
    [
      [sortBtn, sortMenu],
      [calMonthBtn, calMonthMenu],
      [calYearBtn, calYearMenu],
    ].forEach(([trigger, menu]) => {
      if (menu) {
        menu.classList.remove('is-open');
        menu.setAttribute('aria-hidden', 'true');
      }
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    });
  }

  function toggleDropdown(trigger, menu) {
    if (!trigger || !menu) return;
    const willOpen = !menu.classList.contains('is-open');
    closeAllDropdowns();
    if (willOpen) {
      menu.classList.add('is-open');
      menu.setAttribute('aria-hidden', 'false');
      trigger.setAttribute('aria-expanded', 'true');
    }
  }

  function getTodayLocalStr() {
    const t = new Date();
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  }

      function renderCalendarDropdownOptions() {
        if (calMonthMenu) {
          calMonthMenu.textContent = '';
          MONTHS_ID.forEach((name, idx) => {
            const mNum = idx + 1;
            const opt = document.createElement('button');
            opt.type = 'button';
            opt.role = 'option';
            opt.className = `retro-dropdown-option${mNum === state.calMonth ? ' is-active' : ''}`;
            opt.setAttribute('aria-selected', String(mNum === state.calMonth));
            opt.textContent = name;
            opt.addEventListener('click', (e) => {
              e.stopPropagation();
              state.calMonth = mNum;
              closeAllDropdowns();
              renderCalendar();
            });
            calMonthMenu.appendChild(opt);
          });
        }

          if (calYearMenu) {
            calYearMenu.textContent = '';
            const baseYear = now.getFullYear();
              const minY = Math.min(baseYear - 1, state.calYear);
              const maxY = Math.max(baseYear + 3, state.calYear);
              for (let y = minY; y <= maxY; y += 1) {
                const opt = document.createElement('button');
                opt.type = 'button';
                opt.role = 'option';
                opt.className = `retro-dropdown-option${y === state.calYear ? ' is-active' : ''}`;
                opt.setAttribute('aria-selected', String(y === state.calYear));
                opt.textContent = String(y);
                opt.addEventListener('click', (e) => {
                  e.stopPropagation();
                  state.calYear = y;
                  closeAllDropdowns();
                  renderCalendar();
                });
                calYearMenu.appendChild(opt);
              }
            }
          }

          function initCalendarSelectors() {
            if (blockDateInput) {
              blockDateInput.min = getTodayLocalStr();
            }
            syncCalendarSelectors();
          }

          function syncCalendarSelectors() {
            if (calMonthBtnText) calMonthBtnText.textContent = MONTHS_ID[state.calMonth - 1] || '-';
            if (calYearBtnText) calYearBtnText.textContent = String(state.calYear);
            renderCalendarDropdownOptions();
          }

          async function loadAdminSchedule(opts = {}) {
            const { ok, data } = await apiFetch('/admin/schedule?all=true');
            if (!ok) return false;

            const map = new Map();
            const counts = data.bookingCounts && typeof data.bookingCounts === 'object' ? data.bookingCounts : {};
            Object.keys(counts).forEach((dateStr) => {
              map.set(dateStr, { confirmedCount: Number(counts[dateStr] || 0), blockedReason: null });
            });

            const blockedList = Array.isArray(data.allBlockedDates) ? data.allBlockedDates : [];
            blockedList.forEach((item) => {
              const existing = map.get(item.date) || { confirmedCount: 0, blockedReason: null };
              map.set(item.date, { ...existing, blockedReason: item.reason || 'Diblokir' });
            });

            state.scheduleMap = map;
            state.scheduleLoaded = true;
            state.maxBookingsPerDay = Number(data.maxBookingsPerDay) || 2;
            state.allBlockedDates = blockedList;
            if (!opts.deferRender) {
              renderCalendar();
              renderBlockedDatesList();
            }
            return true;
          }

          function renderCalendar() {
            syncCalendarSelectors();
            calGrid.textContent = '';

            const firstDayJs = new Date(state.calYear, state.calMonth - 1, 1).getDay();
            const startOffset = (firstDayJs + 6) % 7;
            const daysInMonth = new Date(state.calYear, state.calMonth, 0).getDate();
            const todayStr = getTodayLocalStr();

            for (let i = 0; i < startOffset; i += 1) {
              calGrid.appendChild(document.createElement('div'));
            }

            for (let d = 1; d <= daysInMonth; d += 1) {
              const dateStr = `${state.calYear}-${String(state.calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
              const isPast = dateStr < todayStr;
              const info = state.scheduleMap.get(dateStr) || { confirmedCount: 0, blockedReason: null };
              const confirmedCnt = info.confirmedCount;

              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'cal-day';
              btn.textContent = String(d);

              if (isPast) {
                btn.classList.add('cal-day--past');
                btn.title = 'Tanggal sudah lewat (klik untuk lihat arsip booking)';
              } else {
                if (info.blockedReason) {
                  btn.classList.add('is-blocked');
                  btn.title = `Diblokir: ${info.blockedReason}`;
                } else if (confirmedCnt >= state.maxBookingsPerDay) {
                  btn.classList.add('is-booked');
                  btn.title = `Penuh (${confirmedCnt}/${state.maxBookingsPerDay} booking terkonfirmasi)`;
                } else if (confirmedCnt > 0) {
                  btn.classList.add('is-booked-partial');
                  btn.title = `${confirmedCnt}/${state.maxBookingsPerDay} slot terisi (masih tersedia ${state.maxBookingsPerDay - confirmedCnt} slot)`;
                }
              }

              if (state.selectedCalDate && dateStr === state.selectedCalDate) {
                btn.classList.add('is-selected');
                btn.setAttribute('aria-pressed', 'true');
              } else {
                btn.setAttribute('aria-pressed', 'false');
              }

              btn.addEventListener('click', () => {
                if (state.selectedCalDate === dateStr) {
                  state.selectedCalDate = null;
                  if (blockDateInput && blockDateInput.value === dateStr) {
                    blockDateInput.value = '';
                  }
                  setBlockFeedback(null, '');
                } else {
                  state.selectedCalDate = dateStr;
                  if (isPast) {
                    if (blockDateInput) blockDateInput.value = '';
                    setBlockFeedback('error', 'Tanggal sudah lewat — hanya dapat melihat arsip, tidak bisa diblokir.', 3500);
                  } else {
                    if (blockDateInput) blockDateInput.value = dateStr;
                    setBlockFeedback(null, '');
                  }
                }
                renderCalendar();
              });

              calGrid.appendChild(btn);
            }

            renderCalendarDayBookings();
          }

          function renderCalendarDayBookings() {
            if (!calDayBookings) return;
            calDayBookings.textContent = '';

            if (!state.selectedCalDate) {
              calDayBookings.classList.add('is-hidden');
              return;
            }

            const dateStr = state.selectedCalDate;
            const info = state.scheduleMap.get(dateStr) || { confirmedCount: 0, blockedReason: null };
            const dayBookings = state.allBookings
              .filter((b) => b.event_date === dateStr && b.status === 'confirmed')
              .sort((a, b) => String(a.start_time || '').localeCompare(String(b.start_time || '')));

            calDayBookings.classList.remove('is-hidden');

            const head = document.createElement('div');
            head.className = 'cal-day-bookings-head';
            const titleEl = document.createElement('span');
            titleEl.textContent = formatDateShort(dateStr);
            const metaEl = document.createElement('span');
            metaEl.className = 'cal-day-bookings-meta';
            metaEl.textContent = info.blockedReason
              ? 'Diblokir'
              : `${info.confirmedCount}/${state.maxBookingsPerDay} terkonfirmasi`;
            head.append(titleEl, metaEl);
            calDayBookings.appendChild(head);

            if (info.blockedReason) {
              const note = document.createElement('div');
              note.className = 'cal-day-blocked-note';
              note.textContent = `Diblokir: ${info.blockedReason}`;
              calDayBookings.appendChild(note);
            }

            if (!dayBookings.length) {
              const empty = document.createElement('p');
              empty.className = 'kpi-sub';
              empty.textContent = 'Tidak ada booking pada tanggal ini.';
              calDayBookings.appendChild(empty);
              return;
            }

            dayBookings.forEach((b) => {
              const card = document.createElement('button');
              card.type = 'button';
              card.className = 'cal-day-booking-item';
              card.addEventListener('click', () => openBookingDetail(b.booking_code));

              const top = document.createElement('div');
              top.className = 'cal-day-booking-top';
              const codeEl = document.createElement('span');
              codeEl.textContent = b.booking_code;
              const statusEl = document.createElement('span');
              statusEl.className = `status-text status-${b.status}`;
              statusEl.textContent = String(b.status || '').toUpperCase();
              top.append(codeEl, statusEl);

              const sub1 = document.createElement('span');
              sub1.className = 'cal-day-booking-sub';
              sub1.textContent = `${b.customer_name} • ${b.start_time || '-'}–${b.end_time || '-'}`;

              const sub2 = document.createElement('span');
              sub2.className = 'cal-day-booking-sub';
              sub2.textContent = `${b.event_name || b.package_name || '-'}`;

              card.append(top, sub1, sub2);
              calDayBookings.appendChild(card);
            });
          }

          initCalendarSelectors();

          function renderBlockedDatesList() {
            blockedDatesList.textContent = '';
            if (!state.allBlockedDates.length) {
              const empty = document.createElement('p');
              empty.className = 'kpi-sub';
              empty.textContent = 'Belum ada tanggal yang diblokir.';
              blockedDatesList.appendChild(empty);
              return;
            }

            state.allBlockedDates.forEach((item) => {
              const card = document.createElement('div');
              card.className = 'blocked-item';

              const info = document.createElement('div');
              const dt = document.createElement('span');
              dt.className = 'cell-primary';
              dt.textContent = formatDateShort(item.date);
              const rs = document.createElement('span');
              rs.className = 'cell-sub';
              rs.textContent = item.reason;
              info.append(dt, rs);

              const unblockBtn = document.createElement('button');
              unblockBtn.type = 'button';
              unblockBtn.className = 'unblock-btn';
              unblockBtn.textContent = 'Buka Blokir';
              unblockBtn.addEventListener('click', async () => {
                const prevAllBlocked = state.allBlockedDates.slice();
                const prevEntry = state.scheduleMap.get(item.date);

                // Optimistic instant UI update
                state.allBlockedDates = state.allBlockedDates.filter((x) => x.date !== item.date);
                if (prevEntry) {
                  state.scheduleMap.set(item.date, { ...prevEntry, blockedReason: null });
                }
                renderCalendar();
                renderBlockedDatesList();

                try {
                  const { ok, data } = await apiFetch(`/admin/schedule/block/${encodeURIComponent(item.date)}`, {
                    method: 'DELETE',
                  });
                  if (!ok) {
                    state.allBlockedDates = prevAllBlocked;
                    if (prevEntry) state.scheduleMap.set(item.date, prevEntry);
                    renderCalendar();
                    renderBlockedDatesList();
                    setBlockFeedback('error', (data && (data.message || data.error)) || 'Gagal membuka blokir tanggal.');
                  }
                } catch (_) {
                  state.allBlockedDates = prevAllBlocked;
                  if (prevEntry) state.scheduleMap.set(item.date, prevEntry);
                  renderCalendar();
                  renderBlockedDatesList();
                  setBlockFeedback('error', 'Tidak dapat terhubung ke server.');
                }
              });

              card.append(info, unblockBtn);
              blockedDatesList.appendChild(card);
            });
          }

          // ---- Booking Detail Rendering (Zero innerHTML) ----
          function renderBookingDetail(b) {
            setText('detail-code', b.booking_code);
            setText('detail-package-badge', b.service_type === 'partnership' ? 'Partnership' : 'Paket Reguler');
            setText('detail-status-badge', String(b.status || '').toUpperCase());
            setText('detail-meta-line', `Acara ${formatDateLong(b.event_date)} • ${b.start_time || '-'}–${b.end_time || '-'} WIB`);

            setText('det-customer-name', b.customer_name);
            setText('det-customer-email', 'Tidak diberikan');
            setText('det-customer-wa', b.whatsapp_number);

            const waHref = buildWhatsAppUrl(b.whatsapp_number, b.booking_code, b.customer_name);
            const detWaLink = document.getElementById('det-wa-link');
            if (detWaLink) detWaLink.href = waHref;

            setText('det-event-date', formatDateLong(b.event_date));
            setText('det-event-time', `${b.start_time || '-'} – ${b.end_time || '-'} WIB`);
            setText('det-event-name', b.event_name);
            setText('det-event-type', b.event_type || '-');
            setText('det-event-location', b.event_location);
            setText('det-event-guests', b.estimated_guests ? `${b.estimated_guests} orang` : '-');
            setText('det-event-pic', b.pic_contact || '-');

            const callout = document.getElementById('det-schedule-callout');
            const sc = b.schedule_check || { available: true, confirmedCount: 0, maxBookingsPerDay: 2, blockedReason: null };
            const maxSlots = Number(sc.maxBookingsPerDay) || 2;
            const usedSlots = Number(sc.confirmedCount || 0);
            if (callout) {
              callout.classList.toggle('is-conflict', !sc.available);
              setText('det-schedule-title', sc.available ? 'JADWAL TERSEDIA' : 'KUOTA PENUH / DIBLOKIR');
              setText(
                'det-schedule-desc',
                sc.available
                  ? `Slot terisi ${usedSlots}/${maxSlots} pada tanggal ini.`
                  : sc.blockedReason
                    ? `Tanggal diblokir: ${sc.blockedReason}`
                    : `Kuota tanggal ini sudah penuh (${usedSlots}/${maxSlots} booking terkonfirmasi).`
              );
            }

            setText('det-service-type', b.service_type === 'partnership' ? 'Partnership / Sharing Profit' : 'Paket Reguler');
            setText('det-package-name', b.package_name || '-');
            setText('det-package-category', b.package_category ? b.package_category.toUpperCase() : '-');

            // Selected Frame Templates
            const tplWrap = document.getElementById('det-frame-templates');
            if (tplWrap) {
              tplWrap.textContent = '';
              if (!b.selected_frames || !b.selected_frames.length) {
                const p = document.createElement('p');
                p.className = 'kpi-sub';
                p.textContent = 'Tidak ada template frame yang dipilih.';
                tplWrap.appendChild(p);
              } else {
                b.selected_frames.forEach((code) => {
                  const chip = document.createElement('span');
                  chip.className = 'template-chip';
                  chip.textContent = String(code);
                  tplWrap.appendChild(chip);
                });
              }
            }

            // Status Card & Contextual Actions
            const statusDescriptions = {
              pending: ['MENUNGGU KONFIRMASI', 'Booking baru menunggu konfirmasi admin.'],
              confirmed: ['BOOKING TERKONFIRMASI', 'Booking diterima. Jadwal dikunci untuk pelanggan.'],
              completed: ['BOOKING SELESAI', 'Acara telah selesai. Seluruh informasi disimpan sebagai arsip.'],
              rejected: ['BOOKING DITOLAK', 'Booking telah ditolak dan jadwal telah dilepas kembali.'],
            };
            const [stTitle, stDesc] = statusDescriptions[b.status] || ['STATUS', '-'];
            setText('det-status-heading', stTitle);
            setText('det-status-desc', stDesc);

            const actionsWrap = document.getElementById('det-status-actions');
            if (actionsWrap) {
              actionsWrap.textContent = '';
              if (b.status === 'pending') {
                const btnConfirm = document.createElement('button');
                btnConfirm.type = 'button';
                btnConfirm.className = 'btn-primary-orange';
                btnConfirm.textContent = 'Konfirmasi Booking';
                btnConfirm.addEventListener('click', () => openConfirmModal('confirmed', b));

                const btnReject = document.createElement('button');
                btnReject.type = 'button';
                btnReject.className = 'btn-danger-red';
                btnReject.textContent = 'Tolak Booking';
                btnReject.addEventListener('click', () => openConfirmModal('rejected', b));

                const waBtn = document.createElement('a');
                waBtn.href = waHref;
                waBtn.target = '_blank';
                waBtn.rel = 'noopener noreferrer';
                waBtn.className = 'btn-secondary-cream';
                waBtn.textContent = 'Hubungi via WhatsApp ↗';
                actionsWrap.append(btnConfirm, btnReject, waBtn);
              } else if (b.status === 'confirmed') {
                const btnComplete = document.createElement('button');
                btnComplete.type = 'button';
                btnComplete.className = 'btn-primary-orange';
                btnComplete.textContent = 'Tandai Selesai';
                btnComplete.addEventListener('click', () => openConfirmModal('completed', b));

                const waBtn = document.createElement('a');
                waBtn.href = waHref;
                waBtn.target = '_blank';
                waBtn.rel = 'noopener noreferrer';
                waBtn.className = 'btn-secondary-cream';
                waBtn.textContent = 'Hubungi via WhatsApp ↗';
                actionsWrap.append(btnComplete, waBtn);
              } else if (b.status === 'rejected') {
                const btnUndoReject = document.createElement('button');
                btnUndoReject.type = 'button';
                btnUndoReject.className = 'btn-secondary-cream';
                btnUndoReject.textContent = 'Batalkan Penolakan';
                btnUndoReject.addEventListener('click', () => openConfirmModal('pending', b));
                actionsWrap.appendChild(btnUndoReject);
              }
            }

            // Price Estimate
            const priceLabel = b.service_type === 'partnership' ? 'Bagi Hasil (Rp0)' : formatIdr(b.estimated_price);
            setText('det-price-label', b.package_name || 'Paket');
            setText('det-price-base', priceLabel);
            setText('det-price-total', priceLabel);

            // Summary KV
            const sumWrap = document.getElementById('det-summary-kv');
            if (sumWrap) {
              sumWrap.textContent = '';
              const pairs = [
                ['Kode booking', b.booking_code],
                ['Pelanggan', b.customer_name],
                ['Tanggal & jam', `${formatDateShort(b.event_date)} • ${b.start_time || '-'}–${b.end_time || '-'}`],
                ['Lokasi', b.event_location],
                ['Layanan & paket', `${b.service_type === 'partnership' ? 'Partnership' : 'Paket Reguler'} — ${b.package_name || '-'}`],
                ['Template frame', b.selected_frames.length ? b.selected_frames.join(', ') : 'Tidak ada'],
                ['Custom frame', b.custom_frame ? 'Ya — 1 desain custom' : 'Tidak ada'],
                ['Estimasi total', priceLabel],
                ['Status', String(b.status || '').toUpperCase()],
              ];
              pairs.forEach(([k, v]) => {
                const row = document.createElement('div');
                row.className = 'summary-kv-row';
                const kEl = document.createElement('span');
                kEl.textContent = k;
                const vEl = document.createElement('strong');
                vEl.textContent = String(v);
                row.append(kEl, vEl);
                sumWrap.appendChild(row);
              });
            }

            // Custom Frame Design Section
            const cfBody = document.getElementById('det-custom-frame-body');
            if (cfBody) {
              cfBody.textContent = '';
              if (!b.custom_frame) {
                const p = document.createElement('p');
                p.className = 'kpi-sub';
                p.textContent = 'Tidak ada custom frame pada booking ini.';
                cfBody.appendChild(p);
              } else {
                const cf = b.custom_frame;
                const specsGrid = document.createElement('div');
                specsGrid.className = 'cf-specs-grid';
                const specs = [
                  ['Tema', cf.theme_name],
                  ['Format Cetak', cf.print_format],
                  ['Orientasi', cf.orientation],
                  ['Jumlah Foto', cf.photo_count ? `${cf.photo_count} foto` : null],
                  ['Rasio Foto', cf.photo_ratio],
                  ['Warna Latar', cf.background_color],
                  ['Teks Utama', cf.primary_text],
                  ['Teks Sekunder', cf.secondary_text],
                  ['Catatan Desain', cf.design_notes],
                ].filter(([, val]) => val);

                specs.forEach(([label, val]) => {
                  const pill = document.createElement('div');
                  pill.className = 'cf-spec-pill';
                  const lEl = document.createElement('span');
                  lEl.className = 'info-item-label';
                  lEl.textContent = label;
                  const vEl = document.createElement('span');
                  vEl.className = 'info-item-value';
                  vEl.textContent = String(val);
                  pill.append(lEl, vEl);
                  specsGrid.appendChild(pill);
                });
                cfBody.appendChild(specsGrid);

                // Uploaded Blob Files (strictly validated domain)
                const files = [];
                if (cf.logo_url && isSafeAssetOrBlobUrl(cf.logo_url)) {
                  files.push({ label: 'Logo', url: cf.logo_url });
                }
                if (cf.reference_file_url && isSafeAssetOrBlobUrl(cf.reference_file_url)) {
                  files.push({ label: 'Referensi', url: cf.reference_file_url });
                }

                function detectFileExt(url, mimeType = '') {
                  try {
                    const pathname = new URL(url, window.location.origin).pathname.toLowerCase();
                    const match = /\.(png|jpe?g|webp|pdf)$/i.exec(pathname);
                    if (match) return match[1] === 'jpeg' ? '.jpg' : `.${match[1]}`;
                  } catch (_) {
                    // Ignore URL parse error
                  }
                  const mimeMap = {
                    'image/png': '.png',
                    'image/jpeg': '.jpg',
                    'image/webp': '.webp',
                    'application/pdf': '.pdf',
                  };
                  return mimeMap[String(mimeType || '').toLowerCase()] || '';
                }

                if (files.length) {
                  const safeCode = String(b.booking_code || 'PP').replace(/[^A-Za-z0-9-]/g, '');
                  const filesGrid = document.createElement('div');
                  filesGrid.className = 'cf-files-grid';
                  files.forEach((f) => {
                    const card = document.createElement('div');
                    card.className = 'cf-file-card';

                    const extFromUrl = detectFileExt(f.url);
                    if (extFromUrl !== '.pdf') {
                      const img = document.createElement('img');
                      img.src = f.url;
                      img.alt = f.label;
                      img.className = 'cf-file-thumb';
                      card.appendChild(img);
                    } else {
                      const pdfBox = document.createElement('div');
                      pdfBox.className = 'cf-file-thumb';
                      pdfBox.textContent = 'PDF';
                      card.appendChild(pdfBox);
                    }

                    const name = document.createElement('span');
                    name.className = 'cell-primary';
                    name.textContent = f.label;
                    card.appendChild(name);

                    const act = document.createElement('div');
                    act.className = 'cf-file-actions';

                    const prevLink = document.createElement('a');
                    prevLink.href = f.url;
                    prevLink.target = '_blank';
                    prevLink.rel = 'noopener noreferrer';
                    prevLink.className = 'btn-secondary-cream';
                    prevLink.textContent = 'Preview ↗';

                    const dlBtn = document.createElement('button');
                    dlBtn.type = 'button';
                    dlBtn.className = 'btn-secondary-cream';
                    dlBtn.textContent = 'Unduh ↓';
                    dlBtn.addEventListener('click', async () => {
                      dlBtn.disabled = true;
                      try {
                        const res = await fetch(f.url);
                        if (!res.ok) throw new Error('Download failed');
                        const blob = await res.blob();
                        const ext = extFromUrl || detectFileExt(f.url, blob.type);
                        const fileName = `${f.label}-${safeCode}${ext}`;
                        const objUrl = URL.createObjectURL(blob);
                        const tmp = document.createElement('a');
                        tmp.href = objUrl;
                        tmp.download = fileName;
                        document.body.appendChild(tmp);
                        tmp.click();
                        tmp.remove();
                        setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
                      } catch (_) {
                        window.open(f.url, '_blank', 'noopener,noreferrer');
                      } finally {
                        dlBtn.disabled = false;
                      }
                    });

                    act.append(prevLink, dlBtn);
                    card.appendChild(act);
                    filesGrid.appendChild(card);
                  });
                  cfBody.appendChild(filesGrid);
                }
              }
            }
          }

          // ---- 3-Variant Confirmation Modal ----
          const MODAL_CONFIG = {
            confirmed: {
              title: 'Konfirmasi Booking?',
              desc: 'Booking akan diterima. Tanggal dan jam acara akan dikunci untuk pelanggan.',
              confirmLabel: 'Ya, Konfirmasi',
              confirmClass: 'btn-primary-orange',
            },
            rejected: {
              title: 'Tolak Booking?',
              desc: 'Booking akan ditolak. Jadwal yang sebelumnya dicadangkan akan dilepas.',
              confirmLabel: 'Ya, Tolak',
              confirmClass: 'btn-danger-red',
            },
            completed: {
              title: 'Selesaikan Booking?',
              desc: 'Pastikan acara telah selesai. Booking akan ditandai selesai dan disimpan sebagai arsip.',
              confirmLabel: 'Ya, Selesaikan',
              confirmClass: 'btn-primary-orange',
            },
            pending: {
              title: 'Batalkan Penolakan?',
              desc: 'Booking akan dikembalikan ke status Pending untuk ditinjau ulang.',
              confirmLabel: 'Ya, Kembalikan',
              confirmClass: 'btn-primary-orange',
            },
          };

          function openConfirmModal(nextStatus, booking) {
            const m = MODAL_CONFIG[nextStatus];
            if (!m || !confirmModal) return;
            state.pendingModalAction = { nextStatus, booking };
            modalTitle.textContent = m.title;
            modalDesc.textContent = m.desc;
            modalTarget.textContent = `${booking.booking_code} · ${booking.customer_name}`;
            modalConfirmBtn.textContent = m.confirmLabel;
            modalConfirmBtn.className = m.confirmClass;
            modalConfirmBtn.disabled = false;
            confirmModal.classList.remove('is-hidden');
          }

          function closeConfirmModal() {
            state.pendingModalAction = null;
            if (confirmModal) confirmModal.classList.add('is-hidden');
          }

          if (modalCancelBtn) modalCancelBtn.addEventListener('click', closeConfirmModal);
          if (confirmModal) {
            confirmModal.addEventListener('click', (e) => {
              if (e.target === confirmModal) closeConfirmModal();
            });
          }
          if (modalConfirmBtn) {
            modalConfirmBtn.addEventListener('click', async () => {
              if (!state.pendingModalAction) return;
              const { nextStatus, booking } = state.pendingModalAction;
              modalConfirmBtn.disabled = true;
              const { ok, data } = await apiFetch(`/admin/bookings/${encodeURIComponent(String(booking.id))}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: nextStatus }),
              });
              if (!ok) {
                modalDesc.textContent = (data && data.message) || 'Gagal memperbarui status booking.';
                modalConfirmBtn.disabled = false;
                return;
              }
              closeConfirmModal();
              loadAdminSchedule();
              loadBookings();
              if (state.view === 'detail' && state.activeDetail) {
                openBookingDetail(state.activeDetail.booking_code);
              }
            });
          }

          // ---- Event Listeners ----
          if (eyeToggle) {
            eyeToggle.addEventListener('click', () => {
              const reveal = passwordInput.type === 'password';
              passwordInput.type = reveal ? 'text' : 'password';
              eyeToggle.setAttribute('aria-pressed', String(reveal));
              if (iconEyeOpen && iconEyeClosed) {
                iconEyeOpen.classList.toggle('is-hidden', reveal);
                iconEyeClosed.classList.toggle('is-hidden', !reveal);
              }
              passwordInput.focus();
            });
          }

          passwordInput.addEventListener('input', () => {
            if (inputWrap && inputWrap.classList.contains('is-error')) {
              inputWrap.classList.remove('is-error');
              setStatus(null, '');
            }
          });

          loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isSubmitting || Date.now() < lockoutUntil) return;

            if (!passwordInput.value) {
              if (inputWrap) inputWrap.classList.add('is-error');
              setStatus('error', 'Masukkan password terlebih dahulu.');
              triggerShake();
              passwordInput.focus();
              return;
            }

            isSubmitting = true;
            if (inputWrap) inputWrap.classList.remove('is-error');
            setStatus(null, '');
            submitBtn.disabled = true;
            submitBtn.classList.add('is-loading');
            submitBtn.textContent = 'Memverifikasi...';

            try {
              const { status, headers, data } = await apiFetch('/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  password: passwordInput.value,
                  website: honeypotInput ? honeypotInput.value : '',
                }),
              });

              if (status === 200) {
                passwordInput.value = '';
                state.authenticated = true;
                setStatus('success', data.message || 'Login berhasil! Membuka dashboard...');
                submitBtn.textContent = 'Berhasil ✓';
                // Prefetch dashboard data with skeleton ready during the short transition
                const params = new URLSearchParams(window.location.search);
                const deepCode = params.get('code');
                const hasDeepCode = Boolean(deepCode && /^PP-\d{4}-[A-Z0-9]{4,}$/i.test(deepCode));
                if (hasDeepCode) {
                  loadAdminSchedule();
                } else {
                  state.view = 'dashboard';
                  loadDashboardWithSkeleton(650);
                }
                setTimeout(() => enterAuthenticatedApp(false, true), 220);
                return;
              }

              if (status === 429) {
                const retryHeader = Number(headers.get('Retry-After') || 0);
                startLockout(retryHeader || Number(data.retryAfter || 0) || 60);
                return;
              }

              passwordInput.value = '';
              if (inputWrap) inputWrap.classList.add('is-error');
              setStatus('error', data.message || 'Password salah. Silakan periksa kembali.');
              triggerShake();
              submitBtn.disabled = false;
              submitBtn.classList.remove('is-loading');
              submitBtn.textContent = 'Masuk Dashboard';
              passwordInput.focus();
            } catch (_) {
              setStatus('error', 'Tidak dapat terhubung ke server. Coba lagi beberapa saat.');
              triggerShake();
              submitBtn.disabled = false;
              submitBtn.classList.remove('is-loading');
              submitBtn.textContent = 'Masuk Dashboard';
              passwordInput.focus();
            } finally {
              isSubmitting = false;
            }
          });

          if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
              try {
                await apiFetch('/admin/logout', { method: 'POST' });
              } catch (_) {
                // Ignore network errors on logout
              }
              showLoginGate();
            });
          }

          if (navHomeBtn) navHomeBtn.addEventListener('click', () => showDashboardView(false));
          if (backDashboardBtn) backDashboardBtn.addEventListener('click', () => showDashboardView(false));
          function showRefreshSkeletons() {
            // 1. KPI cards
            [kpiPending, kpiConfirmed, kpiCustomFrame, kpiThisMonth].forEach((el) => {
              if (!el) return;
              if (el._kpiRafId) {
                cancelAnimationFrame(el._kpiRafId);
                el._kpiRafId = null;
              }
              el.textContent = '';
              const bar = document.createElement('span');
              bar.className = 'skeleton skeleton-kpi';
              bar.setAttribute('aria-hidden', 'true');
              el.appendChild(bar);
            });

            // 2. Booking table (5 retro-cream skeleton rows)
            if (tableBody) {
              tableBody.textContent = '';
              for (let r = 0; r < 5; r += 1) {
                const tr = document.createElement('tr');
                tr.className = 'skeleton-row';
                tr.setAttribute('aria-hidden', 'true');

                const colSpecs = [
                  ['skeleton-line--lg', 'skeleton-line--sm'],
                  ['skeleton-line--lg', 'skeleton-line--md'],
                  ['skeleton-line--md', 'skeleton-line--sm'],
                  ['skeleton-line--xs'],
                  ['skeleton-line--xs'],
                ];
                colSpecs.forEach((lines) => {
                  const td = document.createElement('td');
                  lines.forEach((cls) => {
                    const line = document.createElement('span');
                    line.className = `skeleton skeleton-line ${cls}`;
                    td.appendChild(line);
                  });
                  tr.appendChild(td);
                });
                tableBody.appendChild(tr);
              }
            }

            // 3. Calendar grid
            if (calGrid) {
              calGrid.textContent = '';
              const firstDayJs = new Date(state.calYear, state.calMonth - 1, 1).getDay();
              const startOffset = (firstDayJs + 6) % 7;
              const daysInMonth = new Date(state.calYear, state.calMonth, 0).getDate();
              for (let i = 0; i < startOffset; i += 1) {
                calGrid.appendChild(document.createElement('div'));
              }
              for (let d = 1; d <= daysInMonth; d += 1) {
                const cell = document.createElement('div');
                cell.className = 'cal-day skeleton';
                cell.setAttribute('aria-hidden', 'true');
                calGrid.appendChild(cell);
              }
            }

            // 4. Blocked dates list
            if (blockedDatesList) {
              blockedDatesList.textContent = '';
              for (let i = 0; i < 2; i += 1) {
                const item = document.createElement('div');
                item.className = 'skeleton skeleton-block-item';
                item.setAttribute('aria-hidden', 'true');
                blockedDatesList.appendChild(item);
              }
            }
          }

          function showDetailRefreshSkeletons(opts = {}) {
            const setSkeleton = (id, className) => {
              const el = document.getElementById(id);
              if (!el) return;
              el.textContent = '';
              const bar = document.createElement('span');
              bar.className = `skeleton ${className}`;
              bar.setAttribute('aria-hidden', 'true');
              el.appendChild(bar);
            };

            // Hero booking code (on initial open so stale code never flashes), badges & meta
            if (opts.includeCode) {
              setSkeleton('detail-code', 'skeleton-det-code');
            }
            setSkeleton('detail-package-badge', 'skeleton-det-badge');
            setSkeleton('detail-status-badge', 'skeleton-det-badge');
            setSkeleton('detail-meta-line', 'skeleton-det-meta');

            // Customer info
            setSkeleton('det-customer-name', 'skeleton-det-val');
            setSkeleton('det-customer-email', 'skeleton-det-val skeleton-det-val--sm');
            setSkeleton('det-customer-wa', 'skeleton-det-val');

            // Event info & schedule callout
            setSkeleton('det-event-date', 'skeleton-det-val');
            setSkeleton('det-event-time', 'skeleton-det-val');
            setSkeleton('det-event-name', 'skeleton-det-val skeleton-det-val--lg');
            setSkeleton('det-event-type', 'skeleton-det-val skeleton-det-val--sm');
            setSkeleton('det-event-location', 'skeleton-det-val skeleton-det-val--lg');
            setSkeleton('det-event-guests', 'skeleton-det-val skeleton-det-val--sm');
            setSkeleton('det-event-pic', 'skeleton-det-val');
            setSkeleton('det-schedule-title', 'skeleton-det-val skeleton-det-val--sm');
            setSkeleton('det-schedule-desc', 'skeleton-det-val skeleton-det-val--lg');

            // Service & package
            setSkeleton('det-service-type', 'skeleton-det-val');
            setSkeleton('det-package-name', 'skeleton-det-val');
            setSkeleton('det-package-category', 'skeleton-det-val skeleton-det-val--sm');

            // Frame template chips
            const tplWrap = document.getElementById('det-frame-templates');
            if (tplWrap) {
              tplWrap.textContent = '';
              for (let i = 0; i < 3; i += 1) {
                const chip = document.createElement('span');
                chip.className = 'skeleton skeleton-det-chip';
                chip.setAttribute('aria-hidden', 'true');
                tplWrap.appendChild(chip);
              }
            }

            // Status card & action buttons
            setSkeleton('det-status-heading', 'skeleton-det-val');
            setSkeleton('det-status-desc', 'skeleton-det-val skeleton-det-val--lg');
            const actionsWrap = document.getElementById('det-status-actions');
            if (actionsWrap) {
              actionsWrap.textContent = '';
              for (let i = 0; i < 2; i += 1) {
                const btnBar = document.createElement('span');
                btnBar.className = 'skeleton skeleton-det-btn';
                btnBar.setAttribute('aria-hidden', 'true');
                actionsWrap.appendChild(btnBar);
              }
            }

            // Pricing
            setSkeleton('det-price-base', 'skeleton-det-val skeleton-det-val--sm');
            setSkeleton('det-price-total', 'skeleton-det-total');

            // Summary KV list
            const summaryWrap = document.getElementById('det-summary-kv');
            if (summaryWrap) {
              summaryWrap.textContent = '';
              for (let i = 0; i < 6; i += 1) {
                const row = document.createElement('span');
                row.className = 'skeleton skeleton-det-kv';
                row.setAttribute('aria-hidden', 'true');
                summaryWrap.appendChild(row);
              }
            }

            // Custom frame section
            const cfBody = document.getElementById('det-custom-frame-body');
            if (cfBody) {
              cfBody.textContent = '';
              for (let i = 0; i < 2; i += 1) {
                const line = document.createElement('span');
                line.className = i === 0 ? 'skeleton skeleton-det-val' : 'skeleton skeleton-det-val skeleton-det-val--sm';
                line.setAttribute('aria-hidden', 'true');
                cfBody.appendChild(line);
              }
            }
          }

          if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
              if (state.isRefreshing) return;
              state.isRefreshing = true;
              refreshBtn.classList.add('is-refreshing');
              refreshBtn.disabled = true;

              const onDashboard = state.view === 'dashboard';
              const onDetail = state.view === 'detail' && Boolean(state.activeDetail);
              const activeCode = onDetail ? state.activeDetail.booking_code : null;

              if (onDashboard) {
                dashboardLoadSeq += 1;
                if (dashboardView) dashboardView.setAttribute('aria-busy', 'true');
                showRefreshSkeletons();
              } else if (onDetail) {
                detailLoadSeq += 1;
                setDetailRefreshError('');
                if (detailView) detailView.setAttribute('aria-busy', 'true');
                showDetailRefreshSkeletons({ includeCode: false });
              }

              const schedulePromise = loadAdminSchedule({ deferRender: onDashboard });
              const bookingsPromise = loadBookings({ deferRender: onDashboard });
              const minShimmer = new Promise((resolve) => setTimeout(resolve, onDetail ? 320 : 450));
              const detailPromise = onDetail ? fetchBookingDetailData(activeCode) : Promise.resolve(null);

              let kpiData = null;
              let freshDetail = null;
              let detailFailed = false;
              try {
                const results = await Promise.allSettled([schedulePromise, bookingsPromise, detailPromise, minShimmer]);
                if (results[1].status === 'fulfilled') {
                  kpiData = results[1].value;
                }
                if (onDetail) {
                  if (results[2].status === 'fulfilled' && results[2].value) {
                    freshDetail = results[2].value;
                  } else {
                    detailFailed = true;
                  }
                }
              } finally {
                if (onDashboard && state.view === 'dashboard') {
                  renderKpi(kpiData || state.lastKpi || {});
                  applyClientFiltersAndRender();
                  renderCalendar();
                  renderCalendarDayBookings();
                  renderBlockedDatesList();
                } else if (onDetail && state.view === 'detail') {
                  if (freshDetail) {
                    state.activeDetail = freshDetail;
                    renderBookingDetail(freshDetail);
                    setDetailRefreshError('');
                  } else if (state.activeDetail) {
                    renderBookingDetail(state.activeDetail);
                    if (detailFailed) {
                      setDetailRefreshError('Gagal memuat ulang detail booking. Menampilkan data terakhir.');
                    }
                  }
                }
                if (dashboardView) dashboardView.removeAttribute('aria-busy');
                if (detailView) detailView.removeAttribute('aria-busy');
                refreshBtn.classList.remove('is-refreshing');
                refreshBtn.disabled = false;
                state.isRefreshing = false;
              }
            });
          }

          statusFilterBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
              statusFilterBtns.forEach((b) => b.classList.remove('is-active'));
              btn.classList.add('is-active');
              state.statusFilter = btn.dataset.statusFilter || 'all';
              state.page = 1;
              applyClientFiltersAndRender();
            });
          });

          packageFilterBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
              packageFilterBtns.forEach((b) => b.classList.remove('is-active'));
              btn.classList.add('is-active');
              state.packageFilter = btn.dataset.packageFilter || 'all';
              state.page = 1;
              applyClientFiltersAndRender();
            });
          });

          if (searchInput) {
            searchInput.addEventListener('input', () => {
              state.search = searchInput.value.trim();
              state.page = 1;
              applyClientFiltersAndRender();
            });
          }

          if (sortBtn && sortMenu) {
            sortBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              toggleDropdown(sortBtn, sortMenu);
            });
          }

          sortOptionBtns.forEach((btn) => {
            btn.addEventListener('click', (e) => {
              e.stopPropagation();
              const mode = btn.dataset.sortOption || 'status_priority';
              state.sortBy = mode;
              state.page = 1;
              sortOptionBtns.forEach((opt) => {
                const active = opt === btn;
                opt.classList.toggle('is-active', active);
                opt.setAttribute('aria-selected', String(active));
              });
              if (sortBtn) sortBtn.classList.toggle('is-filtered', mode !== 'status_priority');
              closeAllDropdowns();
              applyClientFiltersAndRender();
            });
          });

          if (calPrevBtn) {
            calPrevBtn.addEventListener('click', () => {
              state.calMonth -= 1;
              if (state.calMonth < 1) { state.calMonth = 12; state.calYear -= 1; }
              closeAllDropdowns();
              renderCalendar();
            });
          }

          if (calNextBtn) {
            calNextBtn.addEventListener('click', () => {
              state.calMonth += 1;
              if (state.calMonth > 12) { state.calMonth = 1; state.calYear += 1; }
              closeAllDropdowns();
              renderCalendar();
            });
          }

              if (calMonthBtn && calMonthMenu) {
                calMonthBtn.addEventListener('click', (e) => {
                  e.stopPropagation();
                  toggleDropdown(calMonthBtn, calMonthMenu);
                });
              }

                  if (calYearBtn && calYearMenu) {
                    calYearBtn.addEventListener('click', (e) => {
                      e.stopPropagation();
                      toggleDropdown(calYearBtn, calYearMenu);
                    });
                  }

                  document.addEventListener('click', (e) => {
                    const insideSort = sortDropdown && sortDropdown.contains(e.target);
                    const insideMonth = calMonthDropdown && calMonthDropdown.contains(e.target);
                    const insideYear = calYearDropdown && calYearDropdown.contains(e.target);
                    if (!insideSort && !insideMonth && !insideYear) {
                      closeAllDropdowns();
                    }
                  });

                  document.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape') {
                      closeAllDropdowns();
                      closeConfirmModal();
                    }
                  });

                  let blockFeedbackTimer = null;
                  function setBlockFeedback(type, msg, autoHideMs = 0) {
                    if (!blockFeedback) return;
                    if (blockFeedbackTimer) {
                      clearTimeout(blockFeedbackTimer);
                      blockFeedbackTimer = null;
                    }
                    blockFeedback.classList.remove('is-hidden', 'is-error', 'is-success');
                    if (!type || !msg) {
                      blockFeedback.classList.add('is-hidden');
                      blockFeedback.textContent = '';
                      return;
                    }
                    blockFeedback.textContent = String(msg);
                    blockFeedback.classList.add(type === 'success' ? 'is-success' : 'is-error');
                    if (autoHideMs > 0) {
                      blockFeedbackTimer = setTimeout(() => {
                        blockFeedback.classList.add('is-hidden');
                        blockFeedback.textContent = '';
                        blockFeedbackTimer = null;
                      }, autoHideMs);
                    }
                  }

                  if (blockForm) {
                    blockForm.addEventListener('submit', async (e) => {
                      e.preventDefault();
                      setBlockFeedback(null, '');
                      const dateVal = blockDateInput ? blockDateInput.value.trim() : '';
                      const reasonVal = blockReasonInput ? blockReasonInput.value.trim() : '';

                      if (!dateVal || !/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
                        if (state.selectedCalDate && state.selectedCalDate < getTodayLocalStr()) {
                          setBlockFeedback('error', 'Tanggal sudah lewat tidak dapat diblokir. Pilih tanggal hari ini atau mendatang.', 3500);
                        } else {
                          setBlockFeedback('error', 'Pilih tanggal terlebih dahulu pada kalender atau kolom tanggal.', 3500);
                        }
                        if (blockDateInput) blockDateInput.focus();
                        return;
                      }

                      if (dateVal < getTodayLocalStr()) {
                        setBlockFeedback('error', 'Tanggal sudah lewat tidak dapat diblokir. Pilih tanggal hari ini atau mendatang.', 3500);
                        if (blockDateInput) blockDateInput.focus();
                        return;
                      }

                      const finalReason = reasonVal || 'Acara internal / offline';
                      const prevEntry = state.scheduleMap.get(dateVal);
                      const prevAllBlocked = state.allBlockedDates.slice();

                      // Optimistic instant UI update (0ms feedback, no second GET round-trip)
                      state.scheduleMap.set(dateVal, {
                        confirmedCount: prevEntry ? prevEntry.confirmedCount : 0,
                        blockedReason: finalReason,
                      });
                      const nextBlocked = state.allBlockedDates.filter((x) => x.date !== dateVal);
                      nextBlocked.push({ date: dateVal, reason: finalReason });
                      nextBlocked.sort((a, b) => a.date.localeCompare(b.date));
                      state.allBlockedDates = nextBlocked;
                      if (blockReasonInput) blockReasonInput.value = '';
                      renderCalendar();
                      renderBlockedDatesList();
                      setBlockFeedback('success', `Tanggal ${formatDateShort(dateVal)} berhasil diblokir ✓`, 3000);

                      if (blockSubmitBtn) blockSubmitBtn.disabled = true;

                      try {
                        const { ok, data } = await apiFetch('/admin/schedule/block', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ date: dateVal, reason: finalReason }),
                        });

                        if (!ok) {
                          if (prevEntry) state.scheduleMap.set(dateVal, prevEntry);
                          else state.scheduleMap.delete(dateVal);
                          state.allBlockedDates = prevAllBlocked;
                          renderCalendar();
                          renderBlockedDatesList();
                          setBlockFeedback('error', (data && (data.message || data.error)) || 'Gagal memblokir tanggal.');
                        }
                      } catch (_) {
                        if (prevEntry) state.scheduleMap.set(dateVal, prevEntry);
                        else state.scheduleMap.delete(dateVal);
                        state.allBlockedDates = prevAllBlocked;
                        renderCalendar();
                        renderBlockedDatesList();
                        setBlockFeedback('error', 'Tidak dapat terhubung ke server. Coba lagi.');
                      } finally {
                        if (blockSubmitBtn) blockSubmitBtn.disabled = false;
                      }
                    });
                  }

                  function flashCopyIcon(btn) {
                    btn.classList.add('is-copied');
                    if (btn._copyTimer) clearTimeout(btn._copyTimer);
                    btn._copyTimer = setTimeout(() => {
                      btn.classList.remove('is-copied');
                    }, 1500);
                  }

                  if (copyCodeBtn) {
                    copyCodeBtn.addEventListener('click', () => {
                      if (!state.activeDetail || !navigator.clipboard) return;
                      navigator.clipboard.writeText(state.activeDetail.booking_code).then(() => {
                        flashCopyIcon(copyCodeBtn);
                      }).catch(() => { });
                    });
                  }

                  if (copyWaBtn) {
                    copyWaBtn.addEventListener('click', () => {
                      if (!state.activeDetail || !navigator.clipboard) return;
                      navigator.clipboard.writeText(state.activeDetail.whatsapp_number).then(() => {
                        flashCopyIcon(copyWaBtn);
                      }).catch(() => { });
                    });
                  }

                  // Initial session check
                  (async function checkSession() {
                    try {
                      const { ok } = await apiFetch('/admin/me', { method: 'GET' });
                      if (ok) enterAuthenticatedApp(true);
                    } catch (_) {
                      // Stay on login gate
                    }
                  })();
                }
