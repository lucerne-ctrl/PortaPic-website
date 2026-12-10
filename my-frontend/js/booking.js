// PortaPic Dedicated Booking Page Logic

document.addEventListener('DOMContentLoaded', () => {
  initBookingPage();
});

function initBookingPage() {
  const form = document.getElementById('booking-form');
  const scrollBox = document.getElementById('booking-form-scroll');
  if (!form) return;

  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  // 10 non-logo photostrip templates from assets/images/
  const FRAME_TEMPLATES = [
    { id: 1, code: 'Frame 01', img: 'assets/images/Apophysis.webp' },
    { id: 2, code: 'Frame 02', img: 'assets/images/Craft-Fest.webp' },
    { id: 3, code: 'Frame 03', img: 'assets/images/Dentastic.webp' },
    { id: 4, code: 'Frame 04', img: 'assets/images/Digifest.webp' },
    { id: 5, code: 'Frame 05', img: 'assets/images/Gignovus.webp' },
    { id: 6, code: 'Frame 06', img: 'assets/images/M-Awards.webp' },
    { id: 7, code: 'Frame 07', img: 'assets/images/Mapres-Psikologi.webp' },
    { id: 8, code: 'Frame 08', img: 'assets/images/Olimpiade.webp' },
    { id: 9, code: 'Frame 09', img: 'assets/images/SPECTRA-2.0.webp' },
    { id: 10, code: 'Frame 10', img: 'assets/images/Wonderia.webp' },
  ];

  const state = {
    selectedDate: '',
    businessModel: '',
    packageId: null,
    packageName: '',
    packagePrice: 0,
    psSessions: 50,
    selectedFrames: new Set(),
    customFrame: null,
  };

  // Load saved custom frame from custom-frame.html if present
  try {
    const rawCf =
      sessionStorage.getItem('portapic_custom_frame') ||
      localStorage.getItem('portapic_custom_frame');
    if (rawCf) state.customFrame = JSON.parse(rawCf);
  } catch (_) {
    state.customFrame = null;
  }

  // Pre-fill from URL query parameters or localStorage (strictly allowlisted)
  const params = new URLSearchParams(window.location.search);
  const preDate = params.get('date') || localStorage.getItem('portapic_selected_date') || '';
  const rawModel = (params.get('model') || '').toLowerCase();
  const ALLOWED_MODELS = new Set(['reguler', 'rental', 'partnership', 'profit_sharing']);
  const preModel = ALLOWED_MODELS.has(rawModel) ? rawModel : '';
  const prePkg = (params.get('paket') || '').slice(0, 60);
  const preSessions = Number(params.get('sessions') || '');

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth() + 1;

  if (/^\d{4}-\d{2}-\d{2}$/.test(preDate) && preDate >= todayStr) {
    state.selectedDate = preDate;
    const [y, m] = preDate.split('-').map(Number);
    viewYear = y;
    viewMonth = m;
  }

  // DOM References
  const calGrid = document.getElementById('bcal-grid');
  const calLabel = document.getElementById('bcal-month-label');
  const calPrev = document.getElementById('bcal-prev');
  const calNext = document.getElementById('bcal-next');

  const inputFullName = document.getElementById('input-full-name');
  const inputWhatsapp = document.getElementById('input-whatsapp');
  const inputPrivacyConsent = document.getElementById('input-privacy-consent');
  const inputEventName = document.getElementById('input-event-name');
  const inputEventType = document.getElementById('input-event-type');
  const inputEventDateDisplay = document.getElementById('input-event-date-display');
  const inputEventDate = document.getElementById('input-event-date');
  const inputLocation = document.getElementById('input-location');
  const inputStartHour = document.getElementById('input-start-hour');
  const inputStartMin = document.getElementById('input-start-min');
  const inputStartTime = document.getElementById('input-start-time');
  const inputEndHour = document.getElementById('input-end-hour');
  const inputEndMin = document.getElementById('input-end-min');
  const inputEndTime = document.getElementById('input-end-time');
  const inputGuests = document.getElementById('input-guests');
  const inputPic = document.getElementById('input-pic');
  const inputPsSessions = document.getElementById('input-ps-sessions');
  const inputPsSessionsNum = document.getElementById('input-ps-sessions-num');
  const psTooltip = document.getElementById('ps-slider-tooltip');
  const psTierBadge = document.getElementById('ps-tier-badge');
  const psGrossEst = document.getElementById('ps-gross-est');
  const psShareEst = document.getElementById('ps-share-est');
  const psSessionsLabel = document.getElementById('ps-sessions-label');
  const sumSessionsRow = document.getElementById('sum-sessions-row');

  const railWindow = document.getElementById('booking-rail-window');
  const railTrack = document.getElementById('booking-rail-track');
  const lineSegments = Array.from(document.querySelectorAll('[data-line-seg]'));
  const mobileStepBtns = Array.from(document.querySelectorAll('[data-mobile-step-btn]'));
  const mobileLineSegments = Array.from(document.querySelectorAll('[data-mobile-line-seg]'));
  const stepBtns = Array.from(document.querySelectorAll('[data-step-btn]'));
  const stepSections = stepBtns.map((btn) => document.getElementById(btn.dataset.stepTarget)).filter(Boolean);
  let activeStageIdx = 0;
  let railHeight = 0;

  const validationAlert = document.getElementById('validation-alert');
  const alertIcon = document.getElementById('alert-icon');
  const alertTitle = document.getElementById('alert-title');
  const alertDesc = document.getElementById('alert-desc');

  const availabilityCache = new Map();

  function formatIdr(amount) {
    return `Rp${Number(amount || 0).toLocaleString('id-ID')}`;
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
  }

  function syncDateInputs() {
    if (inputEventDate) inputEventDate.value = state.selectedDate;
    if (inputEventDateDisplay) inputEventDateDisplay.value = formatDisplayDate(state.selectedDate);
  }

  // ---- Step 1: Calendar (Pre-fetched + 0ms Cached Month Switching) ----
  let availabilityPromise = null;
  let availabilityMap = null;
  let initialCalendarSignaled = false;

  async function fetchScheduleAvailability() {
    if (availabilityMap) return availabilityMap;
    if (!availabilityPromise) {
      const baseUrl = window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.API_BASE_URL;
      const prefetched = window.PORTAPIC_SCHEDULE_PROMISE;
      availabilityPromise = (
        prefetched
          ? prefetched
          : baseUrl
            ? fetch(`${baseUrl}/schedule?all=true`, { cache: 'no-store' })
                .then((res) => (res.ok ? res.json() : null))
                .catch(() => null)
            : Promise.resolve(null)
      ).then((data) => {
        const map = new Map();
        if (data) {
          const maxSlots = Number(data.maxBookingsPerDay) || 2;
          const counts = data.bookingCounts && typeof data.bookingCounts === 'object' ? data.bookingCounts : {};
          Object.keys(counts).forEach((dateStr) => {
            const cnt = Number(counts[dateStr] || 0);
            if (cnt >= maxSlots) {
              map.set(dateStr, { date: dateStr, status: 'booked', remaining_slots: 0 });
            } else if (cnt > 0) {
              map.set(dateStr, { date: dateStr, status: 'limited', remaining_slots: maxSlots - cnt });
            }
          });
          (data.bookedDates || []).forEach((dateStr) => {
            map.set(dateStr, { date: dateStr, status: 'booked', remaining_slots: 0 });
          });
        }
        availabilityMap = map;
        return map;
      });
    }
    return availabilityPromise;
  }

  async function renderCalendar() {
    if (!calGrid || !calLabel) return;
    calLabel.textContent = `${MONTHS_ID[viewMonth - 1]} ${viewYear}`;
    const availability = await fetchScheduleAvailability();

    const firstDayJs = new Date(viewYear, viewMonth - 1, 1).getDay();
    const startOffset = (firstDayJs + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();

    calGrid.textContent = '';
    for (let i = 0; i < startOffset; i += 1) {
      const spacer = document.createElement('div');
      spacer.setAttribute('aria-hidden', 'true');
      calGrid.appendChild(spacer);
    }

    // Clear stale pre-selected date if it became booked/blocked or past
    if (state.selectedDate) {
      const selInfo = availability.get(state.selectedDate);
      if (state.selectedDate < todayStr || (selInfo && selInfo.status === 'booked')) {
        state.selectedDate = '';
        localStorage.removeItem('portapic_selected_date');
        syncDateInputs();
        updateSummaryAndProgress();
      }
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const info = availability.get(dateStr);
      const status = info ? info.status : 'available';
      const isBooked = status === 'booked';
      const isLimited = status === 'limited';
      const isPast = dateStr < todayStr;
      const isToday = dateStr === todayStr;
      const isDisabled = isBooked || isPast;
      const isSelected = !isDisabled && dateStr === state.selectedDate;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = isDisabled;
      if (isDisabled) {
        btn.setAttribute('aria-disabled', 'true');
      } else {
        btn.setAttribute('aria-pressed', String(isSelected));
      }

      let cls = 'bg-[#FFFBEF] text-[#2E4365] hover:bg-[#A9CEE7]/40 cursor-pointer';
      if (isPast) {
        cls = 'bg-[#2E4365]/10 text-[#2E4365]/40 cursor-not-allowed';
      } else if (isBooked) {
        cls = 'bg-[#FF949A]/50 text-[#970A12] border-[#970A12] cursor-not-allowed opacity-80';
      } else if (isSelected) {
        cls = 'bg-[#2E4365] text-[#FFF1C1] border-[#2E4365] font-bold rounded-sm cursor-pointer';
      } else if (isLimited) {
        cls = 'bg-[#F2D595] text-[#2E4365] hover:bg-[#EBBA5E] cursor-pointer';
      }

      btn.className = `w-full min-w-0 aspect-square border border-[#2E4365] p-1 flex items-start justify-start font-mono text-[11px] transition-all ${cls}`;
      const daySpan = document.createElement('span');
      const dayColor = isToday ? 'text-[#FF0210] font-bold' : isSelected ? 'text-[#FFF1C1] font-bold' : '';
      if (dayColor) daySpan.className = dayColor;
      daySpan.textContent = String(day);
      btn.appendChild(daySpan);

      if (!isDisabled) {
        btn.addEventListener('click', () => {
          if (state.selectedDate === dateStr) {
            state.selectedDate = '';
            localStorage.removeItem('portapic_selected_date');
          } else {
            state.selectedDate = dateStr;
            localStorage.setItem('portapic_selected_date', dateStr);
          }
          syncDateInputs();
          renderCalendar();
          updateSummaryAndProgress();
        });
      }
      calGrid.appendChild(btn);
    }

    if (!initialCalendarSignaled) {
      initialCalendarSignaled = true;
      window.__PORTAPIC_CALENDAR_RENDERED = true;
      window.dispatchEvent(new Event('portapic:calendar-ready'));
    }
  }

  if (calPrev) {
    calPrev.addEventListener('click', () => {
      viewMonth -= 1;
      if (viewMonth < 1) { viewMonth = 12; viewYear -= 1; }
      renderCalendar();
    });
  }
  if (calNext) {
    calNext.addEventListener('click', () => {
      viewMonth += 1;
      if (viewMonth > 12) { viewMonth = 1; viewYear += 1; }
      renderCalendar();
    });
  }

  // ---- Step 4: Service Model ----
  const serviceCards = Array.from(document.querySelectorAll('[data-service-card]'));
  const paidWrapper = document.getElementById('paid-packages-wrapper');
  const partnershipWrapper = document.getElementById('partnership-info-wrapper');

  function setBusinessModel(model) {
    // Allow unselecting when clicking the currently active service card
    state.businessModel = state.businessModel === model ? '' : model;
    if (state.businessModel !== 'rental') {
      state.packageId = null;
      state.packageName = '';
      state.packagePrice = 0;
      pkgCards.forEach((c) => {
        c.classList.remove('bg-[#E87F00]', 'shadow-[3px_3px_0px_#2E4365]');
        c.classList.add('bg-[#FFFBEF]', 'hover:bg-[#FFF1C1]');
      });
    }

    serviceCards.forEach((card) => {
      const isSelected = Boolean(state.businessModel) && card.dataset.serviceCard === state.businessModel;
      const radio = card.querySelector('input[type="radio"]');
      if (radio) radio.checked = isSelected;
      card.setAttribute('aria-checked', String(isSelected));
      card.classList.toggle('border-[#E87F00]', isSelected);
      card.classList.toggle('bg-[#FFF1C1]', isSelected);
      card.classList.toggle('border-[#2E4365]', !isSelected);
      card.classList.toggle('bg-[#FFFBEF]', !isSelected);
    });
    if (paidWrapper && partnershipWrapper) {
      paidWrapper.classList.toggle('hidden', state.businessModel === 'profit_sharing');
      partnershipWrapper.classList.toggle('hidden', state.businessModel !== 'profit_sharing');
    }
    updateSummaryAndProgress();
  }

  serviceCards.forEach((card) => {
    card.addEventListener('click', (e) => {
      e.preventDefault();
      setBusinessModel(card.dataset.serviceCard);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setBusinessModel(card.dataset.serviceCard);
      }
    });
  });

  // ---- Step 5: Package Tabs & Cards ----
  const pkgTabs = Array.from(document.querySelectorAll('[data-pkg-tab]'));
  const pkgPanels = Array.from(document.querySelectorAll('[data-pkg-panel]'));
  const pkgCards = Array.from(document.querySelectorAll('[data-pkg-card]'));

  function activatePkgTab(tabKey) {
    pkgTabs.forEach((tab) => {
      const active = tab.dataset.pkgTab === tabKey;
      tab.setAttribute('aria-selected', String(active));
      tab.classList.toggle('bg-[#FFFBEF]', active);
      tab.classList.toggle('border-b-0', active);
      tab.classList.toggle('pt-2', active);
      tab.classList.toggle('pb-2.5', active);
      tab.classList.toggle('bg-[#E87F00]', !active);
      tab.classList.toggle('hover:bg-[#C05700]', !active);
      tab.classList.toggle('py-2', !active);
    });
    pkgPanels.forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.pkgPanel !== tabKey);
    });
  }

  function selectPackageCard(card) {
    const clickedId = Number(card.dataset.pkgId);
    // Allow unselecting when clicking the currently selected package
    if (state.packageId === clickedId) {
      state.packageId = null;
      state.packageName = '';
      state.packagePrice = 0;
    } else {
      state.packageId = clickedId;
      state.packageName = card.dataset.pkgName;
      state.packagePrice = Number(card.dataset.pkgPrice);
      if (state.businessModel !== 'rental') {
        state.businessModel = 'rental';
        serviceCards.forEach((sc) => {
          const isRental = sc.dataset.serviceCard === 'rental';
          const radio = sc.querySelector('input[type="radio"]');
          if (radio) radio.checked = isRental;
          sc.classList.toggle('border-[#E87F00]', isRental);
          sc.classList.toggle('bg-[#FFF1C1]', isRental);
          sc.classList.toggle('border-[#2E4365]', !isRental);
          sc.classList.toggle('bg-[#FFFBEF]', !isRental);
        });
      }
    }

    pkgCards.forEach((c) => {
      const active = state.packageId !== null && Number(c.dataset.pkgId) === state.packageId;
      c.classList.toggle('bg-[#E87F00]', active);
      c.classList.toggle('shadow-[3px_3px_0px_#2E4365]', active);
      c.classList.toggle('bg-[#FFFBEF]', !active);
      c.classList.toggle('hover:bg-[#FFF1C1]', !active);
    });
    updateSummaryAndProgress();
  }

  pkgTabs.forEach((tab) => tab.addEventListener('click', () => activatePkgTab(tab.dataset.pkgTab)));
  pkgCards.forEach((card) => card.addEventListener('click', () => selectPackageCard(card)));

  // ---- Step 5 (Partnership): Session Count Slider & Manual Input ----
  function syncPartnershipSlider(source) {
    if (!inputPsSessions) return;
    const min = Number(inputPsSessions.min) || 20;
    const max = Number(inputPsSessions.max) || 200;
    let val = Number(inputPsSessions.value) || 50;

    if (source === 'manual' && inputPsSessionsNum) {
      const digits = inputPsSessionsNum.value.replace(/\D/g, '');
      if (!digits) return;
      val = Math.max(min, Math.min(max, Number(digits)));
      inputPsSessions.value = String(val);
    } else if (inputPsSessionsNum) {
      inputPsSessionsNum.value = String(val);
    }

    state.psSessions = val;

    const pct = ((val - min) / (max - min)) * 100;
    inputPsSessions.style.background = `linear-gradient(to right, #E87F00 0%, #E87F00 ${pct}%, #F2D595 ${pct}%, #F2D595 100%)`;

    if (psTooltip) {
      // Exact thumb-center offset for 36px-wide pill thumb (18px half-width)
      const offsetPx = 18 - pct * 0.36;
      psTooltip.style.left = `calc(${pct}% + ${offsetPx.toFixed(2)}px)`;
      psTooltip.firstChild.nodeValue = `${val} `;
    }
    const sharePct = val >= 50 ? 20 : 15;
    const gross = val * 25000;
    const shareAmount = Math.round((gross * sharePct) / 100);

    if (psTierBadge) psTierBadge.textContent = `sesi ${sharePct}% bagi hasil`;
    if (psSessionsLabel) psSessionsLabel.textContent = String(val);
    if (psGrossEst) psGrossEst.textContent = formatIdr(gross);
    if (psShareEst) psShareEst.textContent = formatIdr(shareAmount);
  }

  if (inputPsSessions) {
    inputPsSessions.addEventListener('input', () => {
      syncPartnershipSlider('slider');
      updateSummaryAndProgress();
    });
    if (inputPsSessionsNum) {
      inputPsSessionsNum.addEventListener('input', () => {
        inputPsSessionsNum.value = inputPsSessionsNum.value.replace(/\D/g, '');
        syncPartnershipSlider('manual');
        updateSummaryAndProgress();
      });
      inputPsSessionsNum.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const min = Number(inputPsSessions.min) || 20;
          const max = Number(inputPsSessions.max) || 200;
          const clamped = Math.max(min, Math.min(max, Number(inputPsSessionsNum.value) || min));
          inputPsSessionsNum.value = String(clamped);
          inputPsSessions.value = String(clamped);
          syncPartnershipSlider('slider');
          updateSummaryAndProgress();
        }
      });
      inputPsSessionsNum.addEventListener('blur', () => {
        const min = Number(inputPsSessions.min) || 20;
        const max = Number(inputPsSessions.max) || 200;
        const clamped = Math.max(min, Math.min(max, Number(inputPsSessionsNum.value) || min));
        inputPsSessionsNum.value = String(clamped);
        inputPsSessions.value = String(clamped);
        syncPartnershipSlider('slider');
        updateSummaryAndProgress();
      });
    }
    syncPartnershipSlider('slider');
  }

  // ---- Step 6: Frame Templates Grid ----
  const frameGrid = document.getElementById('frame-grid');
  const frameCountBadge = document.getElementById('frame-count-badge');
  const frameCountText = document.getElementById('frame-count-text');
  const customFrameStatus = document.getElementById('custom-frame-status');

  function saveBookingDraft() {
    try {
      const draft = {
        selectedDate: state.selectedDate,
        businessModel: state.businessModel,
        packageId: state.packageId,
        packageName: state.packageName,
        packagePrice: state.packagePrice,
        psSessions: state.psSessions,
        selectedFrames: Array.from(state.selectedFrames),
        fullName: inputFullName ? inputFullName.value : '',
        whatsapp: inputWhatsapp ? inputWhatsapp.value : '',
        privacyConsent: inputPrivacyConsent ? inputPrivacyConsent.checked : false,
        eventName: inputEventName ? inputEventName.value : '',
        eventType: inputEventType ? inputEventType.value : '',
        location: inputLocation ? inputLocation.value : '',
        startHour: inputStartHour ? inputStartHour.value : '',
        startMin: inputStartMin ? inputStartMin.value : '',
        endHour: inputEndHour ? inputEndHour.value : '',
        endMin: inputEndMin ? inputEndMin.value : '',
        guests: inputGuests ? inputGuests.value : '',
        pic: inputPic ? inputPic.value : '',
      };
      sessionStorage.setItem('portapic_booking_draft', JSON.stringify(draft));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function saveBookingScroll() {
    try {
      const scrollState = {
        windowY: window.scrollY || window.pageYOffset || 0,
        formScrollTop: scrollBox ? scrollBox.scrollTop : 0,
      };
      sessionStorage.setItem('portapic_booking_scroll', JSON.stringify(scrollState));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function goToCustomFrame() {
    saveBookingDraft();
    saveBookingScroll();
    if (window.PORTAPIC_TRANSITION && window.PORTAPIC_TRANSITION.go) {
      window.PORTAPIC_TRANSITION.go('/custom-frame');
    } else {
      window.location.href = (window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.resolveUrl) ? window.PORTAPIC_CONFIG.resolveUrl('/custom-frame') : '/custom-frame';
    }
  }

  function renderCustomFrameStatus() {
    if (!customFrameStatus) return;
    customFrameStatus.textContent = '';

    if (!state.customFrame) {
      const emptyPill = document.createElement('span');
      emptyPill.className = 'inline-block bg-[#FFFBEF] border-2 border-[#2E4365] rounded-full px-3.5 py-1 font-mono text-[11px] text-[#2E4365]';
      emptyPill.textContent = 'Belum ada custom frame';
      customFrameStatus.appendChild(emptyPill);
      return;
    }

    const summary = String(state.customFrame.summary || state.customFrame.theme || 'Custom Frame Tersimpan');
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-wrap items-center justify-between gap-2 bg-[#FFF1C1] border-2 border-[#2E4365] rounded-md px-3.5 py-2 font-mono text-[11px] text-[#2E4365]';

    const labelSpan = document.createElement('span');
    const strong = document.createElement('strong');
    strong.textContent = 'Custom Frame: ';
    labelSpan.appendChild(strong);
    labelSpan.appendChild(document.createTextNode(summary));

    const actions = document.createElement('div');
    actions.className = 'inline-flex items-center gap-2';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.id = 'btn-edit-cf';
    editBtn.className = 'underline font-bold cursor-pointer';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', goToCustomFrame);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.id = 'btn-remove-cf';
    removeBtn.className = 'underline text-[#970A12] font-bold cursor-pointer';
    removeBtn.textContent = 'Hapus';
    removeBtn.addEventListener('click', () => {
      state.customFrame = null;
      sessionStorage.removeItem('portapic_custom_frame');
      localStorage.removeItem('portapic_custom_frame');
      renderFrameGrid();
      renderCustomFrameStatus();
      updateSummaryAndProgress();
    });

    actions.appendChild(editBtn);
    actions.appendChild(removeBtn);
    wrap.appendChild(labelSpan);
    wrap.appendChild(actions);
    customFrameStatus.appendChild(wrap);
  }

  function renderFrameGrid() {
    if (!frameGrid) return;
    frameGrid.textContent = '';

    FRAME_TEMPLATES.forEach((tpl) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.setAttribute('role', 'checkbox');
      card.setAttribute('aria-checked', String(state.selectedFrames.has(tpl.code)));
      card.dataset.frameId = String(tpl.id);
      const selected = state.selectedFrames.has(tpl.code);

      card.className = `bg-[#FFFBEF] border-2 ${selected ? 'border-[#E87F00] ring-2 ring-[#E87F00]' : 'border-[#2E4365]'} rounded-md p-1.5 flex flex-col justify-between text-left transition-all cursor-pointer`;

      const img = document.createElement('img');
      img.src = tpl.img;
      img.alt = tpl.code;
      img.width = 160;
      img.height = 96;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.className = 'w-full h-24 object-cover rounded-sm block';

      const footer = document.createElement('div');
      footer.className = 'flex items-center justify-between mt-1.5 px-0.5';

      const codeSpan = document.createElement('span');
      codeSpan.className = 'font-mono text-[10px] font-bold text-[#2E4365]';
      codeSpan.textContent = tpl.code;

      const checkSpan = document.createElement('span');
      checkSpan.className = `w-4 h-4 rounded-sm border border-[#2E4365] flex items-center justify-center font-mono text-[10px] font-bold ${selected ? 'bg-[#2E4365] text-[#FFF1C1]' : 'bg-[#FFFBEF] text-transparent'}`;
      checkSpan.textContent = '✓';

      footer.append(codeSpan, checkSpan);
      card.append(img, footer);
      card.addEventListener('click', () => {
        if (state.selectedFrames.has(tpl.code)) state.selectedFrames.delete(tpl.code);
        else state.selectedFrames.add(tpl.code);
        renderFrameGrid();
        updateSummaryAndProgress();
      });
      frameGrid.appendChild(card);
    });

    // 11th card: + CUSTOM FRAME -> saves draft and navigates to custom-frame.html
    const hasCustom = Boolean(state.customFrame);
    const customBtn = document.createElement('button');
    customBtn.type = 'button';
    customBtn.className = `border-2 ${hasCustom ? 'border-[#E87F00] bg-[#FFF1C1] ring-2 ring-[#E87F00]' : 'border-dashed border-[#2E4365] bg-[#FFFBEF]/80 hover:bg-[#FFF1C1]'} rounded-md p-2 flex flex-col items-center justify-center text-center min-h-[124px] transition-colors cursor-pointer`;
    customBtn.innerHTML = `
      <span class="font-display font-black text-2xl text-[#2E4365] leading-none">${hasCustom ? '✓' : '+'}</span>
      <span class="font-display font-bold uppercase text-[11px] text-[#2E4365] mt-1">CUSTOM FRAME</span>
      <span class="font-mono text-[9px] text-[#2E4365]/80 mt-0.5">${hasCustom ? 'Desain tersimpan (Edit)' : 'Ajukan desain baru'}</span>
    `;
    customBtn.addEventListener('click', goToCustomFrame);
    frameGrid.appendChild(customBtn);
  }

  // ---- Box-Height Vertical Progress Rail Sync & Click-to-Scroll ----
  function syncRailHeight() {
    if (!railWindow || !scrollBox) return;
    if (window.innerWidth >= 1024) {
      const h = scrollBox.offsetHeight;
      if (h > 0) {
        railHeight = h;
        railWindow.style.setProperty('--rail-h', `${h}px`);
      }
    }
  }

  function applyActiveStageVisuals(completion) {
    const comp = completion || getStepCompletion();
    const total = stepBtns.length;
    const clampedIdx = Math.max(0, Math.min(total - 1, activeStageIdx));

    stepBtns.forEach((btn, idx) => {
      const circle = btn.querySelector('[data-step-circle]');
      const done = Boolean(comp[idx]);
      const isActive = idx === clampedIdx;

      btn.classList.toggle('is-active', isActive);
      btn.classList.toggle('is-done', done);
      if (isActive) {
        btn.setAttribute('aria-current', 'step');
      } else {
        btn.removeAttribute('aria-current');
      }

      if (circle) {
        circle.textContent = done ? '✓' : String(idx + 1);
      }
    });

    if (railTrack && window.innerWidth >= 1024) {
      const h = railHeight || (railWindow ? railWindow.offsetHeight : 0);
      if (h > 0) {
        railTrack.style.transform = `translate3d(0, ${-clampedIdx * h}px, 0)`;
      }
    }

    // Color each incoming segment (N-1 -> N) strictly when destination stage N is filled:
    // seg 0 (1->2) <- Stage 2 (comp[1]), seg 1 (2->3) <- Stage 3 (comp[2]), ..., seg 4 (5->6) <- Stage 6 (comp[5])
    lineSegments.forEach((seg, idx) => {
      const destStageFilled = Boolean(comp[idx + 1]);
      seg.classList.toggle('is-filled', destStageFilled);
    });

    // Update mobile/tablet 6-step horizontal timeline strictly from field completion (no scroll updates)
    mobileStepBtns.forEach((btn, idx) => {
      const circle = btn.querySelector('[data-mobile-step-circle]');
      const done = Boolean(comp[idx]);
      btn.classList.toggle('is-done', done);
      if (circle) {
        circle.textContent = done ? '✓' : String(idx + 1);
      }
    });

    mobileLineSegments.forEach((seg, idx) => {
      const destStageFilled = Boolean(comp[idx + 1]);
      seg.classList.toggle('is-filled', destStageFilled);
    });
  }

  function detectActiveStageFromScroll() {
    if (window.innerWidth < 1024 || !stepSections.length || !scrollBox) return;
    let nextIdx = 0;

    const maxScroll = scrollBox.scrollHeight - scrollBox.clientHeight;
    if (maxScroll > 0 && scrollBox.scrollTop >= maxScroll - 24) {
      nextIdx = stepSections.length - 1;
    } else {
      const threshold = scrollBox.scrollTop + scrollBox.clientHeight * 0.35;
      for (let i = 0; i < stepSections.length; i += 1) {
        if (stepSections[i].offsetTop <= threshold) {
          nextIdx = i;
        }
      }
    }

    if (nextIdx !== activeStageIdx) {
      activeStageIdx = nextIdx;
      applyActiveStageVisuals();
    }
  }

  let railScrollRaf = null;
  function scheduleStageSync() {
    if (window.innerWidth < 1024 || railScrollRaf !== null) return;
    railScrollRaf = requestAnimationFrame(() => {
      railScrollRaf = null;
      detectActiveStageFromScroll();
    });
  }

  if (scrollBox) {
    scrollBox.addEventListener('scroll', scheduleStageSync, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        syncRailHeight();
        applyActiveStageVisuals();
      });
      ro.observe(scrollBox);
    }
  }
  window.addEventListener(
    'resize',
    () => {
      syncRailHeight();
      detectActiveStageFromScroll();
      applyActiveStageVisuals();
    },
    { passive: true }
  );

  stepBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.stepTarget;
      const targetEl = document.getElementById(targetId);
      if (!targetEl) return;
      activeStageIdx = idx;
      applyActiveStageVisuals();
      if (window.innerWidth >= 1024 && scrollBox && scrollBox.contains(targetEl)) {
        scrollBox.scrollTo({ top: targetEl.offsetTop - 16, behavior: 'smooth' });
      } else {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

  mobileStepBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.stepTarget;
      const targetEl = document.getElementById(targetId);
      if (!targetEl) return;
      const stickyBar = document.querySelector('.booking-mobile-stage');
      const offset = stickyBar ? stickyBar.offsetHeight + 20 : 88;
      const top = targetEl.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    });
  });

  // ---- Live Summary & 6-Step Completion ----
  function getStepCompletion() {
    const s1 = Boolean(state.selectedDate);
    const consentChecked = !inputPrivacyConsent || inputPrivacyConsent.checked;
    const waDigits = inputWhatsapp.value.replace(/\D/g, '');
    const s2 = Boolean(inputFullName.value.trim() && waDigits.length >= 8 && consentChecked);
    const validTimes = Boolean(inputStartTime.value && inputEndTime.value && inputEndTime.value > inputStartTime.value);
    const s3 = Boolean(
      inputEventName.value.trim() &&
      inputEventType.value &&
      state.selectedDate &&
      inputLocation.value.trim() &&
      validTimes &&
      inputGuests.value.trim() &&
      Number(inputGuests.value) > 0 &&
      inputPic.value.trim()
    );
    const s4 = Boolean(state.businessModel);
    const s5 = state.businessModel === 'profit_sharing' || Boolean(state.packageId);
    const s6 = state.selectedFrames.size > 0 || Boolean(state.customFrame);
    const s7 = s1 && s2 && s3 && s4 && s5;
    return [s1, s2, s3, s4, s5, s6, s7];
  }

  function updateSummaryAndProgress() {
    const completion = getStepCompletion();
    applyActiveStageVisuals(completion);

    // Update Summary Card
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    const selectedList = Array.from(state.selectedFrames);
    if (frameCountBadge) frameCountBadge.textContent = String(selectedList.length);
    if (frameCountText) frameCountText.textContent = String(selectedList.length);

    const customSummary = state.customFrame
      ? (state.customFrame.summary || state.customFrame.theme || 'Tersimpan')
      : '';

    setText('sum-name', inputFullName.value.trim() || '-');
    setText('sum-wa', inputWhatsapp.value.trim() || '-');
    setText('sum-event', inputEventName.value.trim() || '-');
    setText('sum-date', state.selectedDate ? formatDisplayDate(state.selectedDate) : '-');
    setText('sum-location', inputLocation.value.trim() || '-');
    setText('sum-pic', inputPic.value.trim() || '-');
    setText(
      'sum-service',
      state.businessModel === 'rental'
        ? 'Paket Reguler'
        : state.businessModel === 'profit_sharing'
          ? 'Partnership / Sharing Profit'
          : '-'
    );
    setText(
      'sum-package',
      state.businessModel === 'profit_sharing'
        ? 'Zero Cost Collaboration'
        : state.packageName || '-'
    );
    if (sumSessionsRow) {
      sumSessionsRow.classList.toggle('hidden', state.businessModel !== 'profit_sharing');
    }
    const psSharePct = state.psSessions >= 50 ? 20 : 15;
    setText('sum-sessions', `${state.psSessions} sesi (${psSharePct}%)`);
    setText('sum-frames', String(selectedList.length));
    setText('sum-custom', customSummary || 'Tidak ada');
    setText(
      'sum-price',
      state.businessModel === 'profit_sharing'
        ? 'Bagi Hasil (Rp0)'
        : state.packageId
          ? formatIdr(state.packagePrice)
          : '-'
    );
    setText('sum-start', inputStartTime.value || '-');
    setText('sum-end', inputEndTime.value || '-');
    setText('sum-guests', inputGuests.value ? `${inputGuests.value} orang` : '-');
    setText('sum-frame-list', selectedList.length ? selectedList.join(', ') : 'Belum ada');
  }

  // Input sanitization & mobile keyboard ergonomics
  if (inputFullName) {
    inputFullName.addEventListener('input', () => {
      inputFullName.value = inputFullName.value.replace(/[^a-zA-Z\u00C0-\u024F\s'.-]/g, '');
    });
  }
  if (inputWhatsapp) {
    inputWhatsapp.addEventListener('input', () => {
      const raw = inputWhatsapp.value;
      const hasLeadingPlus = raw.startsWith('+');
      const digits = raw.replace(/\D/g, '');
      inputWhatsapp.value = (hasLeadingPlus ? '+' : '') + digits;
    });
  }
  if (inputGuests) {
    inputGuests.addEventListener('input', () => {
      const digits = inputGuests.value.replace(/\D/g, '');
      inputGuests.value = digits ? String(Math.min(10000, Number(digits))) : '';
    });
  }
  if (inputEventDateDisplay) {
    inputEventDateDisplay.addEventListener('click', () => {
      const step1 = document.getElementById('step-1');
      if (!step1) return;
      if (window.innerWidth >= 1024 && scrollBox) {
        scrollBox.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        step1.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  [
    inputFullName, inputWhatsapp, inputEventName, inputEventType,
    inputLocation, inputStartTime, inputEndTime, inputGuests,
    inputPic,
  ].forEach((el) => {
    if (!el) return;
    el.addEventListener('input', updateSummaryAndProgress);
    el.addEventListener('change', updateSummaryAndProgress);
  });
  if (inputPrivacyConsent) {
    inputPrivacyConsent.addEventListener('change', updateSummaryAndProgress);
  }

  // Wire HH : MM time input pairs (clamp 00-23 / 00-59, sync to hidden HH:MM)
  function wireTimePair(hourEl, minEl, hiddenEl) {
    if (!hourEl || !minEl || !hiddenEl) return;
    function sync() {
      const hRaw = hourEl.value.replace(/\D/g, '').slice(0, 2);
      const mRaw = minEl.value.replace(/\D/g, '').slice(0, 2);
      const h = hRaw !== '' ? String(Math.min(23, Number(hRaw))) : '';
      const m = mRaw !== '' ? String(Math.min(59, Number(mRaw))) : '';
      hourEl.value = hRaw.length === 2 ? h.padStart(2, '0') : h;
      minEl.value = mRaw.length === 2 ? m.padStart(2, '0') : m;
      hiddenEl.value = h !== '' && m !== '' ? `${h.padStart(2, '0')}:${m.padStart(2, '0')}` : '';
      updateSummaryAndProgress();
    }
    hourEl.addEventListener('input', () => {
      sync();
      if (hourEl.value.length === 2) minEl.focus();
    });
    hourEl.addEventListener('blur', () => {
      if (hourEl.value.length === 1) hourEl.value = hourEl.value.padStart(2, '0');
      sync();
    });
    hourEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' && hourEl.selectionEnd === hourEl.value.length) {
        e.preventDefault();
        minEl.focus();
        minEl.select();
      }
    });
    minEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' && minEl.selectionStart === 0) {
        e.preventDefault();
        hourEl.focus();
        hourEl.select();
      }
    });
    minEl.addEventListener('input', sync);
    minEl.addEventListener('blur', () => {
      if (minEl.value.length === 1) minEl.value = minEl.value.padStart(2, '0');
      sync();
    });
  }

  wireTimePair(inputStartHour, inputStartMin, inputStartTime);
  wireTimePair(inputEndHour, inputEndMin, inputEndTime);

  // Press Enter to move focus to the next form field (including hour -> minute -> next field)
  const enterOrder = [
    inputFullName,
    inputWhatsapp,
    inputEventName,
    inputEventType,
    inputLocation,
    inputStartHour,
    inputStartMin,
    inputEndHour,
    inputEndMin,
    inputGuests,
    inputPic,
  ].filter(Boolean);

  enterOrder.forEach((field, idx) => {
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const nextField = enterOrder[idx + 1];
        if (nextField) {
          nextField.focus();
          if (typeof nextField.select === 'function') nextField.select();
        }
      }
    });
  });

  // ---- Form Submission ----
  function showAlert(type, title, desc) {
    if (!validationAlert) return;
    validationAlert.classList.remove('hidden');
    alertTitle.textContent = title;
    alertDesc.textContent = desc;
    if (type === 'success') {
      alertIcon.textContent = '✓';
      alertIcon.className = 'w-6 h-6 shrink-0 rounded-full bg-[#2E4365] border-2 border-[#2E4365] flex items-center justify-center font-mono text-xs font-bold text-[#FFF1C1]';
    } else {
      alertIcon.textContent = '!';
      alertIcon.className = 'w-6 h-6 shrink-0 rounded-full bg-[#F2D595] border-2 border-[#2E4365] flex items-center justify-center font-mono text-xs font-bold text-[#2E4365]';
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (inputPrivacyConsent && !inputPrivacyConsent.checked) {
      showAlert(
        'error',
        'PERSETUJUAN DATA DIPERLUKAN',
        'Centang persetujuan penggunaan data di bagian Identitas Pemesan sebelum mengirim booking.'
      );
      inputPrivacyConsent.focus();
      return;
    }
    const completion = getStepCompletion();
    if (!completion[6]) {
      showAlert('error', 'PENGAJUAN BELUM BISA DIKIRIM', 'Lengkapi field wajib yang ditandai lalu coba lagi.');
      return;
    }
    if (inputEndTime.value <= inputStartTime.value) {
      showAlert('error', 'JAM ACARA TIDAK VALID', 'Jam selesai harus lebih akhir daripada jam mulai.');
      return;
    }

    const baseUrl = window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.API_BASE_URL;
    const submitBtn = document.getElementById('submit-booking-btn');
    const selectedPkgCard = pkgCards.find((c) => Number(c.dataset.pkgId) === state.packageId);
    const serviceType = state.businessModel === 'profit_sharing' ? 'partnership' : 'reguler';
    const pkgNameLower = (state.packageName || '').toLowerCase();
    const packageCategory =
      serviceType === 'reguler'
        ? pkgNameLower.includes('quota')
          ? 'quota'
          : 'unlimited'
        : null;

    const payload = {
      customer_name: inputFullName.value.trim(),
      whatsapp_number: inputWhatsapp.value.trim(),
      event_name: inputEventName.value.trim(),
      event_type: inputEventType.value || null,
      event_date: state.selectedDate,
      event_location: inputLocation.value.trim(),
      start_time: inputStartTime.value,
      end_time: inputEndTime.value,
      estimated_guests: inputGuests.value ? Number(inputGuests.value) : null,
      pic_contact: inputPic.value.trim() || null,
      service_type: serviceType,
      package_category: packageCategory,
      package_name: serviceType === 'partnership' ? 'Zero Cost Collaboration' : state.packageName || null,
      estimated_price: serviceType === 'partnership' ? 0 : state.packagePrice || 0,
      selected_frames: Array.from(state.selectedFrames),
      privacy_consent: inputPrivacyConsent ? Boolean(inputPrivacyConsent.checked) : true,
      ...(state.customFrame
        ? {
            customFrame: {
              theme_name: state.customFrame.theme || state.customFrame.textMain || state.customFrame.summary || 'Custom Frame',
              print_format: state.customFrame.format || null,
              orientation: state.customFrame.orientation || null,
              photo_count: state.customFrame.photoCount ? Number(state.customFrame.photoCount) : null,
              layout_arrangement: state.customFrame.layout || null,
              photo_ratio: state.customFrame.ratio || null,
              photo_spacing: state.customFrame.gap || null,
              corner_radius: state.customFrame.radius || null,
              photo_border_style: state.customFrame.style || null,
              background_color: state.customFrame.bgColor || null,
              font_style: state.customFrame.font || null,
              logo_position: state.customFrame.logoPos || null,
              primary_text: state.customFrame.textMain || null,
              secondary_text: state.customFrame.textSub || null,
              frame_event_date: state.customFrame.textDate || null,
              design_notes: state.customFrame.notes || null,
              desired_elements: state.customFrame.elements || null,
              ornaments: state.customFrame.ornaments || null,
              logo_url: state.customFrame.logoUrl || null,
              reference_file_url: state.customFrame.referenceFileUrl || null,
            },
          }
        : {}),
    };

    const confirmationRecord = {
      bookingCode: '',
      booking_code: '',
      status: 'pending',
      fullName: inputFullName.value.trim(),
      whatsappNumber: inputWhatsapp.value.trim(),
      eventName: inputEventName.value.trim(),
      eventDate: state.selectedDate,
      startTime: inputStartTime.value,
      endTime: inputEndTime.value,
      locationName: inputLocation.value.trim(),
      businessModel: state.businessModel,
      packageName: serviceType === 'partnership' ? 'Zero Cost Collaboration' : state.packageName,
      packageDesc:
        serviceType === 'partnership'
          ? `${state.psSessions} sesi · ${state.psSessions >= 50 ? 20 : 15}% bagi hasil`
          : selectedPkgCard
            ? selectedPkgCard.dataset.pkgDesc
            : '',
      packagePrice: serviceType === 'partnership' ? 0 : state.packagePrice,
      selectedFrames: Array.from(state.selectedFrames),
      customFrameNote: state.customFrame ? state.customFrame.summary || state.customFrame.textMain || 'Custom Frame' : '',
    };

    const origBtnText = submitBtn ? submitBtn.textContent : 'Submit Booking';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('opacity-70', 'cursor-wait');
      submitBtn.textContent = 'Mengirim pengajuan...';
    }

    const loaderOverlay = document.getElementById('booking-loading-overlay');
    const loaderFlash = document.getElementById('booking-loading-flash');
    const loaderBar = document.getElementById('booking-loader-bar');
    const loaderPct = document.getElementById('booking-loader-pct');
    const loaderPrintCard = document.getElementById('booking-print-card');
    const loaderStatus = document.getElementById('booking-loader-status');
    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = null;
    let cancelled = false;
    let apiDone = false;

    function setLoaderProgress(pct) {
      const clamped = Math.max(0, Math.min(100, pct));
      const rounded = Math.round(clamped);
      if (loaderBar) loaderBar.style.width = `${clamped.toFixed(1)}%`;
      if (loaderPct) loaderPct.textContent = `${rounded}%`;
      if (loaderPrintCard) {
        const yPct = -108 + (clamped / 100) * 108;
        loaderPrintCard.style.transform = `translateY(${yPct.toFixed(2)}%)`;
      }
    }

    function closeLoader() {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (loaderFlash) {
        loaderFlash.classList.remove('opacity-100');
        loaderFlash.classList.add('opacity-0');
      }
      if (loaderOverlay) loaderOverlay.classList.add('hidden');
      document.body.style.overflow = '';
    }

    if (loaderOverlay) {
      setLoaderProgress(prefersReducedMotion ? 100 : 0);
      if (loaderStatus) loaderStatus.textContent = 'Menyiapkan Konfirmasi Booking...';
      loaderOverlay.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }

    const animDuration = prefersReducedMotion ? 0 : Math.floor(Math.random() * 900) + 1100;

    const minAnimationPromise = new Promise((resolve) => {
      if (prefersReducedMotion || !loaderOverlay) {
        setLoaderProgress(100);
        resolve();
        return;
      }
      const startTime = performance.now();
      function tick(now) {
        if (cancelled) return;
        const elapsed = now - startTime;
        const rawT = Math.min(1, elapsed / animDuration);
        // Smooth ease-out curve; hold gently at 92% if API is still running
        const eased = 1 - Math.pow(1 - rawT, 2.2);
        const visualPct = apiDone ? eased * 100 : Math.min(92, eased * 96);
        setLoaderProgress(visualPct);

        if (rawT < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          resolve();
        }
      }
      rafId = requestAnimationFrame(tick);
    });

    const apiPromise = (async () => {
      const res = await fetch(`${baseUrl}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      apiDone = true;
      return { ok: res.ok, status: res.status, data };
    })();

    let apiResult;
    try {
      [apiResult] = await Promise.all([apiPromise, minAnimationPromise]);
    } catch (err) {
      console.error('Booking submit error:', err);
      closeLoader();
      showAlert('error', 'KONEKSI GAGAL', 'Tidak dapat terhubung ke server Porta Pic. Pastikan backend aktif lalu coba lagi.');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-70', 'cursor-wait');
        submitBtn.textContent = origBtnText;
      }
      return;
    }

    if (!apiResult.ok) {
      closeLoader();
      showAlert('error', 'PENGAJUAN GAGAL', (apiResult.data && apiResult.data.message) || 'Periksa kembali data booking Anda.');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-70', 'cursor-wait');
        submitBtn.textContent = origBtnText;
      }
      return;
    }

    confirmationRecord.bookingCode = apiResult.data.booking_code || '';
    confirmationRecord.booking_code = apiResult.data.booking_code || '';
    confirmationRecord.status = apiResult.data.status || 'pending';

    try {
      const serialized = JSON.stringify(confirmationRecord);
      sessionStorage.setItem('portapic_last_booking', serialized);
      localStorage.setItem('portapic_last_booking', serialized);
      sessionStorage.removeItem('portapic_booking_draft');
      sessionStorage.removeItem('portapic_booking_scroll');
      sessionStorage.removeItem('portapic_custom_frame');
      localStorage.removeItem('portapic_custom_frame');
    } catch (_) {
      // Ignore storage quota errors
    }

    // Complete print card to 100% and trigger camera-flash handoff into confirmation.html
    setLoaderProgress(100);
    if (loaderStatus) loaderStatus.textContent = 'Booking Berhasil! Membuka Konfirmasi...';

    if (!prefersReducedMotion && loaderFlash) {
      await new Promise((r) => setTimeout(r, 140));
      loaderFlash.classList.remove('opacity-0');
      loaderFlash.classList.add('opacity-100');
      await new Promise((r) => setTimeout(r, 220));
    }

    window.location.href = (window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.resolveUrl) ? window.PORTAPIC_CONFIG.resolveUrl('/confirmation') : '/confirmation';
  });

  // Restore in-progress booking draft when returning from custom-frame.html
  try {
    const rawDraft = sessionStorage.getItem('portapic_booking_draft');
    if (rawDraft) {
      const d = JSON.parse(rawDraft);
      if (d.selectedDate && !state.selectedDate) state.selectedDate = d.selectedDate;
      if (d.fullName && inputFullName) inputFullName.value = d.fullName;
      if (d.whatsapp && inputWhatsapp) inputWhatsapp.value = d.whatsapp;
      if (d.privacyConsent && inputPrivacyConsent) inputPrivacyConsent.checked = true;
      if (d.eventName && inputEventName) inputEventName.value = d.eventName;
      if (d.eventType && inputEventType) inputEventType.value = d.eventType;
      if (d.location && inputLocation) inputLocation.value = d.location;
      if (d.startHour && inputStartHour) inputStartHour.value = d.startHour;
      if (d.startMin && inputStartMin) inputStartMin.value = d.startMin;
      if (d.startHour && d.startMin && inputStartTime) inputStartTime.value = `${d.startHour}:${d.startMin}`;
      if (d.endHour && inputEndHour) inputEndHour.value = d.endHour;
      if (d.endMin && inputEndMin) inputEndMin.value = d.endMin;
      if (d.endHour && d.endMin && inputEndTime) inputEndTime.value = `${d.endHour}:${d.endMin}`;
      if (d.guests && inputGuests) inputGuests.value = d.guests;
      if (d.pic && inputPic) inputPic.value = d.pic;
      if (d.psSessions && inputPsSessions) {
        inputPsSessions.value = String(d.psSessions);
        syncPartnershipSlider('slider');
      }
      if (Array.isArray(d.selectedFrames)) {
        d.selectedFrames.forEach((f) => state.selectedFrames.add(f));
      }
      if (d.businessModel) setBusinessModel(d.businessModel);
      if (d.packageId) {
        const card = pkgCards.find((c) => Number(c.dataset.pkgId) === Number(d.packageId));
        if (card) selectPackageCard(card);
      }
    }
  } catch (_) {
    // Ignore draft parse errors
  }

  // Apply URL pre-selections
  if (preModel === 'profit_sharing') {
    setBusinessModel('profit_sharing');
    if (Number.isFinite(preSessions) && preSessions >= 20 && preSessions <= 200 && inputPsSessions) {
      inputPsSessions.value = String(preSessions);
      syncPartnershipSlider('slider');
    }
  }
  if (prePkg) {
    const matchCard = pkgCards.find((c) => c.dataset.pkgName.toLowerCase() === prePkg.toLowerCase());
    if (matchCard) selectPackageCard(matchCard);
  }

  function restoreBookingScroll(calendarPromise) {
    let savedScroll = null;
    try {
      const raw = sessionStorage.getItem('portapic_booking_scroll');
      if (raw) {
        sessionStorage.removeItem('portapic_booking_scroll');
        savedScroll = JSON.parse(raw);
      }
    } catch (_) {
      savedScroll = null;
    }
    if (!savedScroll || preModel || prePkg) return;

    const targetWindowY = Number(savedScroll.windowY) || 0;
    const targetFormTop = Number(savedScroll.formScrollTop) || 0;
    if (targetWindowY <= 0 && targetFormTop <= 0) return;

    let userInteracted = false;
    const interactEvents = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const cleanup = () => {
      interactEvents.forEach((evt) => window.removeEventListener(evt, markInteracted));
    };
    const markInteracted = () => {
      if (document.getElementById('home-fizz-loader')) return;
      userInteracted = true;
      cleanup();
    };
    interactEvents.forEach((evt) => window.addEventListener(evt, markInteracted, { passive: true }));

    const applyScroll = () => {
      if (userInteracted) return;
      if (scrollBox && targetFormTop > 0) {
        scrollBox.scrollTop = targetFormTop;
      }
      if (targetWindowY > 0) {
        const root = document.documentElement;
        const prevBehavior = root.style.scrollBehavior;
        root.style.scrollBehavior = 'auto';
        window.scrollTo(0, targetWindowY);
        root.style.scrollBehavior = prevBehavior;
      }
      detectActiveStageFromScroll();
    };

    requestAnimationFrame(applyScroll);

    const loadDone =
      document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));
    const calDone =
      calendarPromise && typeof calendarPromise.then === 'function'
        ? calendarPromise.catch(() => {})
        : Promise.resolve();

    calDone.then(() => requestAnimationFrame(applyScroll));
    loadDone.then(() => requestAnimationFrame(applyScroll));
    Promise.all([calDone, loadDone]).finally(() => {
      requestAnimationFrame(() => {
        applyScroll();
        cleanup();
      });
    });
  }

  window.addEventListener('pageshow', (e) => {
    if (e.persisted) restoreBookingScroll(null);
  });

  syncDateInputs();
  const calendarPromise = renderCalendar();
  renderFrameGrid();
  renderCustomFrameStatus();
  syncRailHeight();
  detectActiveStageFromScroll();
  updateSummaryAndProgress();
  restoreBookingScroll(calendarPromise);
}
