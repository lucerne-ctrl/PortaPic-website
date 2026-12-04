// Porta Pic Admin Portal — Hardened 6-State Login Gate & Session Handler

document.addEventListener('DOMContentLoaded', () => {
  initAdminPortal();
});

function initAdminPortal() {
  const cfg = window.PORTAPIC_CONFIG || {};
  const apiBase = cfg.API_BASE_URL || '/api';
  const fetchCredentials = cfg.isLocal ? 'include' : 'same-origin';

  const loginGate = document.getElementById('admin-login-gate');
  const loginCard = document.getElementById('admin-login-card');
  const loginForm = document.getElementById('admin-login-form');
  const inputWrap = document.getElementById('admin-input-wrap');
  const passwordInput = document.getElementById('admin-password');
  const eyeToggle = document.getElementById('admin-eye-toggle');
  const iconEyeOpen = document.getElementById('icon-eye-open');
  const iconEyeClosed = document.getElementById('icon-eye-closed');
  const submitBtn = document.getElementById('admin-submit-btn');
  const statusBanner = document.getElementById('admin-status-banner');
  const statusIcon = document.getElementById('admin-status-icon');
  const statusText = document.getElementById('admin-status-text');
  const dashboardView = document.getElementById('admin-dashboard-view');
  const logoutBtn = document.getElementById('admin-logout-btn');

  // CSP-safe logo fallback without inline onerror
  document.querySelectorAll('[data-emblem-img]').forEach((img) => {
    img.addEventListener('error', () => {
      img.classList.add('is-hidden');
      const fallback = img.nextElementSibling;
      if (fallback) fallback.classList.add('is-visible');
    });
  });

  if (!loginForm || !passwordInput || !submitBtn) return;

  let isSubmitting = false;
  let lockoutTimer = null;
  let lockoutUntil = 0;

  function adminHeaders(extra = {}) {
    return {
      'X-Requested-With': 'PortaPicAdmin',
      ...extra,
    };
  }

  function setStatus(type, message) {
    if (!statusBanner || !statusText || !statusIcon) return;
    statusBanner.classList.remove('is-visible', 'is-error', 'is-warning', 'is-success');
    if (!type || !message) {
      statusText.textContent = '';
      return;
    }
    statusText.textContent = String(message);
    if (type === 'error') {
      statusIcon.textContent = '!';
      statusBanner.classList.add('is-visible', 'is-error');
    } else if (type === 'warning') {
      statusIcon.textContent = '!';
      statusBanner.classList.add('is-visible', 'is-warning');
    } else if (type === 'success') {
      statusIcon.textContent = '✓';
      statusBanner.classList.add('is-visible', 'is-success');
    }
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

  function showDashboard(immediate = false) {
    if (!loginGate || !dashboardView) return;
    passwordInput.value = '';
    if (immediate) {
      loginGate.classList.add('is-hidden');
      dashboardView.classList.remove('is-hidden');
      return;
    }
    loginGate.classList.add('is-exiting');
    setTimeout(() => {
      loginGate.classList.add('is-hidden');
      loginGate.classList.remove('is-exiting');
      dashboardView.classList.remove('is-hidden');
    }, 280);
  }

  function showLoginGate() {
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

    if (dashboardView) dashboardView.classList.add('is-hidden');
    if (loginGate) loginGate.classList.remove('is-hidden', 'is-exiting');
    passwordInput.focus();
  }

  // State 3: Password visibility toggle (no layout shift, no plaintext storage)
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

  // Submit handler (States 4, 5, 6)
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
      const res = await fetch(`${apiBase}/admin/login`, {
        method: 'POST',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        credentials: fetchCredentials,
        body: JSON.stringify({ password: passwordInput.value }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 200) {
        passwordInput.value = '';
        setStatus('success', data.message || 'Login berhasil! Membuka dashboard...');
        submitBtn.textContent = 'Berhasil ✓';
        setTimeout(() => {
          showDashboard(false);
        }, 650);
        return;
      }

      if (res.status === 429) {
        const retryHeader = Number(res.headers.get('Retry-After') || 0);
        const retryBody = Number(data.retryAfter || 0);
        startLockout(retryHeader || retryBody || 60);
        return;
      }

      // State 4: Invalid Credentials (401) — clear password field and shake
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
        await fetch(`${apiBase}/admin/logout`, {
          method: 'POST',
          headers: adminHeaders(),
          credentials: fetchCredentials,
        });
      } catch (_) {
        // Proceed to local gate reset
      }
      showLoginGate();
    });
  }

  // Check existing session on load via GET /api/admin/me
  (async function checkSession() {
    try {
      const res = await fetch(`${apiBase}/admin/me`, {
        method: 'GET',
        headers: adminHeaders(),
        credentials: fetchCredentials,
      });
      if (res.ok) {
        showDashboard(true);
      }
    } catch (_) {
      // Stay on login gate
    }
  })();
}
