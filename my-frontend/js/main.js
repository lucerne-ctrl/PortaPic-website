// PortaPic main frontend UI logic

function bootPortaPicMain() {
  try {
    sessionStorage.removeItem('portapic_booking_scroll');
  } catch (_) {
    // Ignore storage errors
  }
  initSmoothScroll();
  initWatercolorBackground();
  initTopGrainOverlay();
  initHeaderNavigation();
  initPartnerMarquee();
  initServiceTabs();
  initHomePartnershipSlider();
  initGalleryCarousel();
  initScrollReveal();
  initHeroGradientText();
  initEventCalendar();
  initFaqAccordion();
  initBookingLinks();
  initWaBubbleCycle();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootPortaPicMain, { once: true });
} else {
  bootPortaPicMain();
}

function initScrollReveal() {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') return;

  // Observe only top-level reveal targets (Gallery carousel is intentionally excluded)
  const revealTargets = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!revealTargets.length) return;

  // Apply container delays (--card-delay) and inner detail order indices (--detail-i) via CSS variables
  revealTargets.forEach((el) => {
    const rawDelay = Number(el.dataset.cardDelay || el.dataset.revealDelay || 0);
    if (rawDelay > 0) {
      el.style.setProperty('--card-delay', `${rawDelay}ms`);
    }
    el.querySelectorAll('.reveal-detail').forEach((detail) => {
      const idx = Number(detail.dataset.detailI || 0);
      detail.style.setProperty('--detail-i', String(idx));
    });
  });

  // Gate hidden states behind .js-reveal-ready so content is never stuck invisible if JS fails
  document.documentElement.classList.add('js-reveal-ready');

  function scheduleCleanup(el) {
    if (!el.hasAttribute('data-reveal-cleanup')) return;
    const cardDelay = Number(el.dataset.cardDelay || el.dataset.revealDelay || 0);
    const details = Array.from(el.querySelectorAll('.reveal-detail'));
    const maxDetailIdx = details.reduce((max, d) => Math.max(max, Number(d.dataset.detailI || 0)), -1);

    let containerSettled = false;
    function settleContainer() {
      if (containerSettled) return;
      containerSettled = true;
      el.classList.add('reveal-box-settled');
    }

    el.addEventListener(
      'transitionend',
      (e) => {
        if (e.target === el && e.propertyName === 'transform') {
          settleContainer();
        }
      },
      { once: true }
    );
    setTimeout(settleContainer, cardDelay + 520);

    // Strip all reveal classes cleanly once inner follow-through details have also finished
    const totalMs = maxDetailIdx >= 0 ? cardDelay + 150 + maxDetailIdx * 60 + 480 : cardDelay + 540;
    setTimeout(() => {
      el.classList.remove('reveal-box', 'reveal-text', 'is-revealed', 'reveal-box-settled');
      el.style.removeProperty('--card-delay');
      details.forEach((d) => d.style.removeProperty('--detail-i'));
    }, totalMs);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const target = entry.target;
        target.classList.add('is-revealed');
        observer.unobserve(target);
        scheduleCleanup(target);
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
  );

  revealTargets.forEach((el) => observer.observe(el));
}

function initPartnerMarquee() {
  const track = document.getElementById('partner-marquee-track');
  if (!track) return;

  // All 32 partner logos in assets/logos/ (excluding logo-portapic.png)
  const PARTNER_LOGOS = [
    { file: 'akasia.webp', alt: 'Akasia' },
    { file: 'aphopysis.webp', alt: 'Apophysis' },
    { file: 'bem-feb.webp', alt: 'BEM FEB' },
    { file: 'code.webp', alt: 'CODE' },
    { file: 'edufest-fkip.webp', alt: 'Edufest FKIP' },
    { file: 'gignovus.webp', alt: 'Gignovus' },
    { file: 'icon-srf.webp', alt: 'SRF' },
    { file: 'img-4177.webp', alt: 'Partner Event Porta Pic' },
    { file: 'logo-biru.webp', alt: 'Partner Biru' },
    { file: 'logo-depa.webp', alt: 'DEPA' },
    { file: 'logo-depas.webp', alt: 'DEPAS' },
    { file: 'logo-girl-up.webp', alt: 'Girl Up' },
    { file: 'logo-nhv-xiv.webp', alt: 'NHV XIV' },
    { file: 'logo-nlf.webp', alt: 'NLF' },
    { file: 'logo-olim.webp', alt: 'Olimpiade' },
    { file: 'logo-slc.webp', alt: 'SLC' },
    { file: 'logo-stikes-pk-putih.webp', alt: 'STIKES PK' },
    { file: 'logo-stikes.webp', alt: 'STIKES' },
    { file: 'manajemen-uns.webp', alt: 'Manajemen UNS' },
    { file: 'maskot-ecofair.webp', alt: 'Ecofair' },
    { file: 'maskot-edufest-fkip.webp', alt: 'Maskot Edufest FKIP' },
    { file: 'maskot-pkkmb-fk.webp', alt: 'PKKMB FK' },
    { file: 'maskot-scope.webp', alt: 'SCOPE' },
    { file: 'mention-manajemen.webp', alt: 'Mention Manajemen' },
    { file: 'merge.webp', alt: 'Merge' },
    { file: 'mj.webp', alt: 'MJ' },
    { file: 'muhi.webp', alt: 'Muhi' },
    { file: 'pkkmb-fmipa.webp', alt: 'PKKMB FMIPA' },
    { file: 'politeknik-nest.webp', alt: 'Politeknik Nest' },
    { file: 'sano.webp', alt: 'Sano' },
    { file: 'sdm.webp', alt: 'SDM' },
    { file: 'smait-nh.webp', alt: 'SMAIT Nur Hidayah' },
  ];

  const viewport = track.closest('.partner-marquee-viewport') || track.parentElement;
  const ribbonContainer = track.closest('.partner-ribbon') || viewport;

  function buildGroup(isClone) {
    const group = document.createElement('div');
    group.className = 'partner-marquee-group';
    if (isClone) group.setAttribute('aria-hidden', 'true');

    PARTNER_LOGOS.forEach(({ file, alt }) => {
      const img = document.createElement('img');
      img.className = 'partner-logo-img';
      img.src = `assets/logos/${file}`;
      img.alt = isClone ? '' : alt;
      img.height = 42;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;
      group.appendChild(img);
    });

    return group;
  }

  track.textContent = '';
  const primaryGroup = buildGroup(false);
  const cloneGroup = buildGroup(true);
  track.append(primaryGroup, cloneGroup);

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return;

  const BASE_SPEED = 60;
  let currentSpeed = BASE_SPEED;
  let targetSpeed = BASE_SPEED;
  let offset = 0;
  let halfTrackWidth = 0;
  let rafId = null;
  let lastTime = 0;
  let isVisible = typeof IntersectionObserver === 'undefined';

  function measure() {
    const measured = primaryGroup.getBoundingClientRect().width || track.scrollWidth / 2;
    if (measured > 0) {
      halfTrackWidth = measured;
      if (offset >= halfTrackWidth) {
        offset %= halfTrackWidth;
      }
    }
  }

  function step(now) {
    rafId = null;
    if (!isVisible || document.hidden) {
      lastTime = 0;
      return;
    }

    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 5.5);
    if (targetSpeed === 0 && currentSpeed < 0.1) {
      currentSpeed = 0;
    }

    if (currentSpeed > 0) {
      if (!halfTrackWidth) measure();
      offset += currentSpeed * dt;
      if (halfTrackWidth > 0 && offset >= halfTrackWidth) {
        offset -= halfTrackWidth;
      }
      track.style.transform = `translate3d(${-offset}px, 0, 0)`;
    }

    if (currentSpeed > 0 || targetSpeed > 0) {
      rafId = requestAnimationFrame(step);
    } else {
      lastTime = 0;
    }
  }

  function startLoop() {
    if (!isVisible || document.hidden || rafId !== null) return;
    if (currentSpeed <= 0 && targetSpeed <= 0) return;
    lastTime = 0;
    rafId = requestAnimationFrame(step);
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTime = 0;
  }

  if (viewport) {
    viewport.addEventListener('pointerenter', () => {
      targetSpeed = 0;
    });
    viewport.addEventListener('pointerleave', () => {
      targetSpeed = BASE_SPEED;
      startLoop();
    });
  }

  track.querySelectorAll('img').forEach((img) => {
    if (!img.complete) {
      img.addEventListener('load', measure, { once: true });
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(measure);
    ro.observe(primaryGroup);
  }
  window.addEventListener('resize', measure, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else if (isVisible) {
      startLoop();
    }
  });

  if (ribbonContainer && typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0] && entries[0].isIntersecting);
        if (isVisible && !document.hidden) {
          measure();
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(ribbonContainer);
  }

  measure();
  if (isVisible && !document.hidden) startLoop();
}

function initHeaderNavigation() {
  const menuToggle = document.getElementById('mobile-menu-toggle');
  const primaryNav = document.getElementById('primary-nav');
  const hamburgerIcon = document.getElementById('hamburger-icon');
  const closeIcon = document.getElementById('close-icon');
  const navLinks = document.querySelectorAll('[data-nav-link]');
  if (!primaryNav || !navLinks.length) return;

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Inject single sliding pill indicator via document.createElement (no innerHTML)
  const pillIndicator = document.createElement('span');
  pillIndicator.className = 'nav-pill-indicator';
  pillIndicator.setAttribute('aria-hidden', 'true');
  primaryNav.insertBefore(pillIndicator, primaryNav.firstChild);

  let activeLink = null;
  let activeAnim = null;
  let pillRect = null;
  let clickLockUntil = 0;

  function readLinkBox(link) {
    return {
      left: link.offsetLeft,
      top: link.offsetTop,
      width: link.offsetWidth,
      height: link.offsetHeight,
    };
  }

  function applyPillBox(box) {
    pillIndicator.style.left = `${box.left}px`;
    pillIndicator.style.top = `${box.top}px`;
    pillIndicator.style.width = `${box.width}px`;
    pillIndicator.style.height = `${box.height}px`;
    pillRect = { ...box };
  }

  function movePillTo(targetLink, animate = true) {
    if (!targetLink) {
      if (activeAnim) {
        activeAnim.cancel();
        activeAnim = null;
      }
      pillIndicator.classList.remove('is-visible');
      pillRect = null;
      return;
    }

    const to = readLinkBox(targetLink);
    if (to.width <= 0 || to.height <= 0) return;

    const wasVisible = pillIndicator.classList.contains('is-visible') && pillRect;
    pillIndicator.classList.add('is-visible');

    if (!animate || !wasVisible || prefersReducedMotion || typeof pillIndicator.animate !== 'function') {
      if (activeAnim) {
        activeAnim.cancel();
        activeAnim = null;
      }
      applyPillBox(to);
      return;
    }

    // Read current live geometry if interrupting a mid-flight animation
    const from = activeAnim
      ? {
        left: pillIndicator.offsetLeft,
        top: pillIndicator.offsetTop,
        width: pillIndicator.offsetWidth,
        height: pillIndicator.offsetHeight,
      }
      : { ...pillRect };

    if (activeAnim) {
      activeAnim.cancel();
      activeAnim = null;
    }

    const dx = to.left - from.left;
    const dy = to.top - from.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(to.width - from.width) < 0.5) {
      applyPillBox(to);
      return;
    }

    // Subtle border-safe stretch: cap extra stretch to a small amount (max 18px), never scaleX
    const baseMidWidth = from.width + (to.width - from.width) * 0.5;
    const baseMidHeight = from.height + (to.height - from.height) * 0.5;
    let midLeft = from.left + dx * 0.5;
    let midWidth = baseMidWidth;
    let midTop = from.top + dy * 0.5;
    let midHeight = baseMidHeight;

    if (Math.abs(dx) >= Math.abs(dy)) {
      const extraStretch = Math.min(18, Math.abs(dx) * 0.12);
      midWidth = baseMidWidth + extraStretch;
      midLeft = from.left + dx * 0.5 - (dx > 0 ? extraStretch * 0.35 : extraStretch * 0.65);
      midTop = to.top;
      midHeight = to.height;
    } else {
      const extraStretch = Math.min(10, Math.abs(dy) * 0.12);
      midHeight = baseMidHeight + extraStretch;
      midTop = from.top + dy * 0.5 - (dy > 0 ? extraStretch * 0.35 : extraStretch * 0.65);
      midLeft = to.left;
      midWidth = to.width;
    }

    const dist = Math.hypot(dx, dy);
    const duration = Math.max(300, Math.min(440, Math.round(280 + dist * 0.32)));

    // Commit final box immediately on element so post-animation state is locked
    applyPillBox(to);

    activeAnim = pillIndicator.animate(
      [
        { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` },
        { left: `${midLeft}px`, top: `${midTop}px`, width: `${midWidth}px`, height: `${midHeight}px`, offset: 0.46 },
        { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` },
      ],
      {
        duration,
        easing: 'ease-in-out',
        fill: 'none',
      }
    );

    activeAnim.onfinish = () => {
      activeAnim = null;
      applyPillBox(to);
    };
  }

  function setMenuOpen(isOpen) {
    if (!primaryNav || !menuToggle) return;
    primaryNav.classList.toggle('hidden', !isOpen);
    primaryNav.classList.toggle('flex', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    if (hamburgerIcon && closeIcon) {
      hamburgerIcon.classList.toggle('hidden', isOpen);
      closeIcon.classList.toggle('hidden', !isOpen);
    }
    if (isOpen && activeLink) {
      requestAnimationFrame(() => movePillTo(activeLink, false));
    }
  }

  function setActiveLink(targetLink, animate = true) {
    const changed = targetLink !== activeLink;
    activeLink = targetLink || null;

    navLinks.forEach((link) => {
      const isActive = link === activeLink;
      link.classList.toggle('hover:bg-[#F2D595]/50', !isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    if (changed || (activeLink && !pillRect)) {
      movePillTo(activeLink, animate);
    }
  }

  if (menuToggle && primaryNav) {
    menuToggle.addEventListener('click', () => {
      const isCurrentlyOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isCurrentlyOpen);
    });
  }

  navLinks.forEach((link) => {
    link.addEventListener('click', () => {
      // Lock scroll-spy briefly during smooth anchor scroll so pill stretches directly to destination
      clickLockUntil = performance.now() + 1150;
      setActiveLink(link, true);
      if (window.innerWidth < 768) {
        setMenuOpen(false);
      }
    });
  });

  // Release click-lock early if user scrolls manually
  ['wheel', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, () => { clickLockUntil = 0; }, { passive: true });
  });

  // Scroll-spy: update active nav pill based on current scroll section (excluding hidden sections)
  const sections = Array.from(navLinks)
    .map((link) => {
      const href = link.getAttribute('href');
      if (!href || !href.startsWith('#')) return null;
      const section = document.querySelector(href);
      if (!section || section.hidden || section.classList.contains('hidden')) return null;
      return { link, section };
    })
    .filter(Boolean);

  let scrollTicking = false;
  function updateActiveOnScroll(animate = true) {
    scrollTicking = false;
    if (performance.now() < clickLockUntil) return;
    const scrollOffset = 160;
    let currentLink = null;

    for (const { link, section } of sections) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= scrollOffset) {
        currentLink = link;
      }
    }

    setActiveLink(currentLink, animate);
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(() => updateActiveOnScroll(true));
      }
    },
    { passive: true }
  );

  window.addEventListener('resize', () => {
    if (activeLink) movePillTo(activeLink, false);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (activeLink) movePillTo(activeLink, false);
    });
  }

  updateActiveOnScroll(false);
}

function initServiceTabs() {
  const tabs = document.querySelectorAll('[data-service-tab]');
  const panels = document.querySelectorAll('[data-service-panel]');
  if (!tabs.length || !panels.length) return;

  const ACTIVE_TAB_CLASSES = ['paper-grain', 'bg-[#FFFBEF]', 'border-b-0', 'pt-2.5', 'pb-3', 'md:pt-3', 'md:pb-3.5'];
  const INACTIVE_TAB_CLASSES = ['bg-[#EBBA5E]', 'hover:bg-[#F2D595]', 'py-2.5', 'md:py-3'];

  function activateTab(tabKey) {
    tabs.forEach((tab) => {
      const isActive = tab.dataset.serviceTab === tabKey;
      tab.setAttribute('aria-selected', String(isActive));
      ACTIVE_TAB_CLASSES.forEach((cls) => tab.classList.toggle(cls, isActive));
      INACTIVE_TAB_CLASSES.forEach((cls) => tab.classList.toggle(cls, !isActive));
    });

    panels.forEach((panel) => {
      const isActive = panel.dataset.servicePanel === tabKey;
      panel.classList.toggle('hidden', !isActive);
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activateTab(tab.dataset.serviceTab);
    });
  });
}

function initGalleryCarousel() {
  const track = document.getElementById('gallery-track');
  if (!track) return;

  const originalItems = Array.from(track.querySelectorAll('[data-gallery-item]'));
  if (!originalItems.length) return;

  // Clone items before & after for seamless infinite horizontal looping (preserve loading="lazy")
  const beforeFrag = document.createDocumentFragment();
  const afterFrag = document.createDocumentFragment();
  originalItems.forEach((item) => {
    const c1 = item.cloneNode(true);
    const c2 = item.cloneNode(true);
    beforeFrag.appendChild(c1);
    afterFrag.appendChild(c2);
  });
  track.insertBefore(beforeFrag, track.firstChild);
  track.appendChild(afterFrag);

  // Upgrade lazy gallery images once the gallery section approaches the viewport so horizontal clones load cleanly
  if (typeof IntersectionObserver !== 'undefined') {
    const gallerySection = track.closest('section') || track;
    const eagerIo = new IntersectionObserver(
      (entries) => {
        if (entries[0] && entries[0].isIntersecting) {
          track.querySelectorAll('img[loading="lazy"]').forEach((img) => {
            img.loading = 'eager';
          });
          eagerIo.disconnect();
        }
      },
      { rootMargin: '300px 0px' }
    );
    eagerIo.observe(gallerySection);
  }

  const items = Array.from(track.querySelectorAll('[data-gallery-item]'));
  const cards = items.map((item) => item.querySelector('[data-gallery-card]'));
  const originalCount = originalItems.length;

  function getSetWidth() {
    const firstMiddle = items[originalCount];
    const firstClone = items[0];
    if (!firstMiddle || !firstClone) return 0;
    return firstMiddle.offsetLeft - firstClone.offsetLeft;
  }

  // Start positioned in the middle copy
  let setWidth = getSetWidth();
  track.scrollLeft = setWidth;

  let lastScrollLeft = track.scrollLeft;

  // Per-card organic sway physics (distinct resting tilt, responsiveness, damping & gentle breeze)
  const cardPhysics = items.map(() => ({
    angle: 0,
    baseTilt: (Math.random() - 0.5) * 5,           // -2.5deg to +2.5deg resting tilt
    swayGain: 0.65 + Math.random() * 0.85,         // 0.65x to 1.5x scroll sway sensitivity
    damping: 0.07 + Math.random() * 0.1,           // 0.07 to 0.17 settling speed (out of sync)
    phase: Math.random() * Math.PI * 2,            // random ambient breeze phase
    freq: 0.001 + Math.random() * 0.0012,          // subtle varied breeze frequency
    breezeAmp: 0.8 + Math.random() * 1.4,          // 0.8deg to 2.2deg gentle idle sway
  }));

  // Desktop mouse drag-to-scroll
  let isDragging = false;
  let dragStartX = 0;
  let dragStartScroll = 0;

  track.addEventListener('mousedown', (e) => {
    isDragging = true;
    dragStartX = e.pageX;
    dragStartScroll = track.scrollLeft;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    e.preventDefault();
    const walk = (e.pageX - dragStartX) * 1.25;
    track.scrollLeft = dragStartScroll - walk;
  });

  function stopDrag() {
    isDragging = false;
  }

  window.addEventListener('mouseup', stopDrag);
  track.addEventListener('mouseleave', stopDrag);
  window.addEventListener('resize', () => {
    setWidth = getSetWidth();
  });

  function animate(now) {
    if (setWidth > 0) {
      if (track.scrollLeft < setWidth * 0.5) {
        track.scrollLeft += setWidth;
        lastScrollLeft += setWidth;
        dragStartScroll += setWidth;
      } else if (track.scrollLeft > setWidth * 1.5) {
        track.scrollLeft -= setWidth;
        lastScrollLeft -= setWidth;
        dragStartScroll -= setWidth;
      }
    }

    const scrollLeft = track.scrollLeft;
    const deltaX = scrollLeft - lastScrollLeft;
    lastScrollLeft = scrollLeft;

    const trackRect = track.getBoundingClientRect();
    const viewportCenter = trackRect.left + trackRect.width / 2;
    const maxDistance = Math.max(trackRect.width * 0.6, 1);
    const trackWidth = Math.max(trackRect.width, 1);
    const PARABOLA_SAG = 32; // Matches SVG quadratic curve M0,10 Q720,74 1440,10

    items.forEach((item, index) => {
      const card = cards[index];
      const phys = cardPhysics[index];
      if (!card || !phys) return;

      const rect = item.getBoundingClientRect();
      const itemCenter = rect.left + rect.width / 2;
      const normalizedDist = Math.min(Math.abs(itemCenter - viewportCenter) / maxDistance, 1);
      const scale = 1 - normalizedDist * 0.18; // 1.0 at center -> 0.82 at edges

      // Parabolic vertical offset so each clothespin stays pinned along the curved rope
      const u = Math.max(0, Math.min(1, (itemCenter - trackRect.left) / trackWidth));
      const yOffset = 4 * u * (1 - u) * PARABOLA_SAG;

      // Per-card random scroll sway + subtle out-of-phase ambient breeze
      const scrollImpulse = Math.max(-12, Math.min(12, -deltaX * 0.35 * phys.swayGain));
      const breeze = Math.sin(now * phys.freq + phys.phase) * phys.breezeAmp;
      const targetAngle = phys.baseTilt + breeze + scrollImpulse;
      phys.angle += (targetAngle - phys.angle) * phys.damping;

      card.style.transform = `translateY(${yOffset.toFixed(1)}px) scale(${scale.toFixed(4)}) rotate(${phys.angle.toFixed(2)}deg)`;
    });

    if (!galleryVisible || document.hidden) {
      galleryRafId = null;
      return;
    }
    galleryRafId = requestAnimationFrame(animate);
  }

  let galleryVisible = true;
  let galleryRafId = null;

  function startGalleryLoop() {
    if (!galleryRafId && galleryVisible && !document.hidden) {
      galleryRafId = requestAnimationFrame(animate);
    }
  }

  function stopGalleryLoop() {
    if (galleryRafId) {
      cancelAnimationFrame(galleryRafId);
      galleryRafId = null;
    }
  }

  if (typeof IntersectionObserver !== 'undefined') {
    const section = track.closest('section') || track;
    const io = new IntersectionObserver(
      (entries) => {
        galleryVisible = Boolean(entries[0] && entries[0].isIntersecting);
        if (galleryVisible) startGalleryLoop();
        else stopGalleryLoop();
      },
      { rootMargin: '120px 0px' }
    );
    io.observe(section);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopGalleryLoop();
    else startGalleryLoop();
  });

  startGalleryLoop();
}

function initEventCalendar() {
  const grid = document.getElementById('cal-grid');
  const monthLabel = document.getElementById('cal-month-label');
  const monthBtn = document.getElementById('cal-month-btn');
  const monthDropdown = document.getElementById('cal-month-dropdown');
  const monthList = document.getElementById('cal-month-list');
  const yearLabel = document.getElementById('cal-year-label');
  const yearPrevBtn = document.getElementById('cal-year-prev');
  const yearNextBtn = document.getElementById('cal-year-next');
  const prevBtn = document.getElementById('cal-prev');
  const nextBtn = document.getElementById('cal-next');
  const selectedInfo = document.getElementById('cal-selected-info');
  const bookBtn = document.getElementById('cal-book-btn');
  if (!grid || !monthLabel || !prevBtn || !nextBtn) return;

  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const MONTHS_SHORT_ID = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth() + 1; // 1-12
  let dropdownYear = viewYear;
  let selectedDate = null;
  const availabilityCache = new Map();

  function setDropdownOpen(isOpen) {
    if (!monthDropdown || !monthBtn) return;
    monthDropdown.classList.toggle('hidden', !isOpen);
    monthBtn.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
      dropdownYear = viewYear;
      renderMonthDropdown();
    }
  }

  function renderMonthDropdown() {
    if (!monthList || !yearLabel) return;
    yearLabel.textContent = String(dropdownYear);
    monthList.innerHTML = '';

    MONTHS_SHORT_ID.forEach((shortName, idx) => {
      const m = idx + 1;
      const isCurrent = dropdownYear === viewYear && m === viewMonth;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = shortName;
      btn.className = isCurrent
        ? 'font-mono text-xs font-bold py-1.5 rounded border border-[#2E4365] bg-[#2E4365] text-[#FFF1C1] cursor-pointer'
        : 'font-mono text-xs py-1.5 rounded border border-[#2E4365]/30 text-[#2E4365] hover:bg-[#F2D595] transition-colors cursor-pointer';
      btn.addEventListener('click', () => {
        viewYear = dropdownYear;
        viewMonth = m;
        setDropdownOpen(false);
        render();
      });
      monthList.appendChild(btn);
    });
  }

  if (monthBtn && monthDropdown) {
    monthBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = monthBtn.getAttribute('aria-expanded') === 'true';
      setDropdownOpen(!isOpen);
    });

    document.addEventListener('click', (e) => {
      if (!monthDropdown.classList.contains('hidden') && !monthDropdown.contains(e.target) && !monthBtn.contains(e.target)) {
        setDropdownOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    });
  }

  if (yearPrevBtn) {
    yearPrevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdownYear -= 1;
      renderMonthDropdown();
    });
  }

  if (yearNextBtn) {
    yearNextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdownYear += 1;
      renderMonthDropdown();
    });
  }

  let availabilityPromise = null;
  let availabilityMap = null;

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

  function formatDisplayDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return `${d} ${MONTHS_ID[m - 1]} ${y}`;
  }

  let initialRenderSignaled = false;
  async function render() {
    monthLabel.textContent = `${MONTHS_ID[viewMonth - 1]} ${viewYear}`;
    const availability = await fetchScheduleAvailability();

    const firstDayJs = new Date(viewYear, viewMonth - 1, 1).getDay(); // 0=Sun..6=Sat
    const startOffset = (firstDayJs + 6) % 7; // Convert to Mon=0..Sun=6
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();

    grid.textContent = '';

    for (let i = 0; i < startOffset; i += 1) {
      const spacer = document.createElement('div');
      spacer.setAttribute('aria-hidden', 'true');
      grid.appendChild(spacer);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const info = availability.get(dateStr);
      const status = info ? info.status : 'available';
      const remaining = info ? info.remaining_slots : 2;
      const isBooked = status === 'booked';
      const isLimited = status === 'limited';
      const isPast = dateStr < todayStr;
      const isToday = dateStr === todayStr;
      const isDisabled = isBooked || isPast;
      const isSelected = !isDisabled && dateStr === selectedDate;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = isDisabled;
      btn.dataset.date = dateStr;

      let stateClasses = 'bg-[#FFFBEF] text-[#2E4365] hover:bg-[#A9CEE7]/40 cursor-pointer';
      if (isPast) {
        stateClasses = 'bg-[#2E4365]/10 text-[#2E4365]/40 cursor-not-allowed';
      } else if (isBooked) {
        stateClasses = 'bg-[#FF949A]/50 text-[#970A12] border-[#970A12] cursor-not-allowed opacity-80';
      } else if (isSelected) {
        stateClasses = 'bg-[#2E4365] text-[#FFF1C1] border-[#2E4365] font-bold rounded-sm cursor-pointer';
      } else if (isLimited) {
        stateClasses = 'bg-[#F2D595] text-[#2E4365] hover:bg-[#EBBA5E] cursor-pointer';
      }

      btn.className = `aspect-square border border-[#2E4365] p-1 md:p-1.5 flex flex-col items-start justify-between text-left font-mono text-xs transition-all ${stateClasses}`;
      const dayColorClass = isToday
        ? 'text-[#FF0210] font-bold'
        : isSelected
          ? 'text-[#FFF1C1] font-bold'
          : '';
      const daySpan = document.createElement('span');
      if (dayColorClass) daySpan.className = dayColorClass;
      daySpan.textContent = String(day);
      btn.appendChild(daySpan);

      if (!isDisabled) {
        btn.addEventListener('click', () => {
          if (selectedDate === dateStr) {
            selectedDate = null;
            localStorage.removeItem('portapic_selected_date');
            if (selectedInfo) {
              selectedInfo.textContent = 'Pilih tanggal yang tersedia lalu lanjutkan ke form booking.';
            }
            if (bookBtn) {
              delete bookBtn.dataset.selectedDate;
            }
          } else {
            selectedDate = dateStr;
            if (selectedInfo) {
              selectedInfo.textContent = `Tanggal dipilih: ${formatDisplayDate(dateStr)} (${remaining} slot tersedia).`;
            }
            if (bookBtn) {
              bookBtn.dataset.selectedDate = dateStr;
            }
          }
          render();
        });
      }

      grid.appendChild(btn);
    }

    if (!initialRenderSignaled) {
      initialRenderSignaled = true;
      window.__PORTAPIC_CALENDAR_RENDERED = true;
      window.dispatchEvent(new Event('portapic:calendar-ready'));
    }
  }

  prevBtn.addEventListener('click', () => {
    viewMonth -= 1;
    if (viewMonth < 1) {
      viewMonth = 12;
      viewYear -= 1;
    }
    render();
  });

  nextBtn.addEventListener('click', () => {
    viewMonth += 1;
    if (viewMonth > 12) {
      viewMonth = 1;
      viewYear += 1;
    }
    render();
  });

  render();
}

function initFaqAccordion() {
  const items = Array.from(document.querySelectorAll('[data-faq-item]'));
  if (!items.length) return;

  function setItemState(item, isOpen) {
    const trigger = item.querySelector('[data-faq-trigger]');
    const answer = item.querySelector('[data-faq-answer]');
    if (!trigger || !answer) return;

    item.classList.toggle('is-open', isOpen);
    trigger.setAttribute('aria-expanded', String(isOpen));
    answer.setAttribute('aria-hidden', String(!isOpen));
  }

  items.forEach((item) => {
    const trigger = item.querySelector('[data-faq-trigger]');
    if (!trigger) return;

    setItemState(item, false);

    trigger.addEventListener('click', () => {
      const isCurrentlyOpen = item.classList.contains('is-open');
      setItemState(item, !isCurrentlyOpen);
    });
  });
}

function initWatercolorBackground() {
  const canvas = document.getElementById('bg-canvas');
  const header = document.getElementById('site-header');
  const colorSections = Array.from(document.querySelectorAll('[data-bg-color]')).filter(
    (el) => !el.hidden && !el.classList.contains('hidden')
  );
  if (!colorSections.length) return;

  // Build consecutive color transitions (skipping adjacent sections that share the same color)
  const transitions = [];
  for (let i = 0; i < colorSections.length - 1; i += 1) {
    const fromColor = colorSections[i].dataset.bgColor;
    const toColor = colorSections[i + 1].dataset.bgColor;
    if (fromColor && toColor && fromColor !== toColor) {
      transitions.push({
        trigger: colorSections[i + 1],
        from: fromColor,
        to: toColor,
      });
    }
  }

  const initialColor = colorSections[0].dataset.bgColor || '#2E4365';
  let activeHeaderColor = initialColor;

  const headerPills = header ? Array.from(header.querySelectorAll('[data-header-pill]')) : [];

  function syncHeaderTint() {
    if (!header) return;
    header.style.backgroundColor = 'transparent';
    header.style.backdropFilter = 'none';
    header.style.webkitBackdropFilter = 'none';
    headerPills.forEach((pill) => {
      pill.style.backgroundColor = 'transparent';
      pill.style.backdropFilter = 'none';
      pill.style.webkitBackdropFilter = 'none';
    });
  }

  window.addEventListener('scroll', syncHeaderTint, { passive: true });
  syncHeaderTint();

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setupCssFallback() {
    if (canvas) canvas.classList.add('hidden');
    document.body.style.transition = prefersReducedMotion ? 'none' : 'background-color 450ms ease';
    document.body.style.backgroundColor = initialColor;

    function resolveSectionColor() {
      const vh = Math.max(window.innerHeight, 1);
      const midY = vh * 0.55;
      let nextColor = initialColor;
      for (let i = 0; i < transitions.length; i += 1) {
        const rect = transitions[i].trigger.getBoundingClientRect();
        if (rect.top <= midY) nextColor = transitions[i].to;
      }
      if (nextColor !== activeHeaderColor) {
        activeHeaderColor = nextColor;
        document.body.style.backgroundColor = nextColor;
        syncHeaderTint();
      }
    }

    let ticking = false;
    window.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          resolveSectionColor();
        });
      },
      { passive: true }
    );
    resolveSectionColor();
  }

  if (prefersReducedMotion || !canvas || typeof window.THREE === 'undefined') {
    setupCssFallback();
    return;
  }

  let renderer;
  try {
    renderer = new window.THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (_) {
    setupCssFallback();
    return;
  }

  const THREE = window.THREE;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uColorA: { value: new THREE.Color(initialColor) },
    uColorB: { value: new THREE.Color(transitions[0] ? transitions[0].to : initialColor) },
    uProgress: { value: 0.0 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uTime: { value: 0.0 },
  };

  const vertexShader = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `;

  const fragmentShader = `
    precision highp float;
    varying vec2 vUv;

    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform float uProgress;
    uniform vec2 uResolution;
    uniform float uTime;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = rot * p * 2.02 + vec2(17.1, 31.7);
        a *= 0.5;
      }
      return v;
    }

    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    void main() {
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 aspectUv = vec2(vUv.x * aspect, vUv.y);

      // Pure C-infinity smooth liquid wave (zero grid-cell discontinuities at any zoom level)
      float x = aspectUv.x;
      float morph = uProgress * 2.4;
      float drift = uTime * 0.35;

      float w1 = sin(x * 2.8 + morph + drift) * 0.055;
      float w2 = sin(x * 5.6 - morph * 1.3 + drift * 0.7 + 1.1) * 0.028;
      float w3 = cos(x * 9.2 + morph * 0.8 - drift * 0.5 + 2.4) * 0.014;
      float liquidWave = w1 + w2 + w3;

      // Crisp liquid meniscus rising smoothly from fully off-screen bottom to fully off-screen top
      float edge = mix(-0.26, 1.26, uProgress);
      float dist = (vUv.y + liquidWave) - edge;

      // Floating liquid bubbles near the color edge (bob up/down when scrolling or idle)
      float bubbleActive = smoothstep(0.05, 0.18, uProgress) * smoothstep(0.95, 0.82, uProgress);
      if (bubbleActive > 0.001) {
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float bx = (0.1 + fi * 0.16 + sin(uTime * 0.25 + fi * 1.9) * 0.025) * aspect;
          float bob = sin(uTime * (0.9 + fi * 0.17) + fi * 2.3 + morph * 1.2) * 0.065;
          float by = edge + 0.03 + bob;
          float radius = (0.016 + mod(fi, 3.0) * 0.008) * bubbleActive;
          float dBubble = length(aspectUv - vec2(bx, by)) - radius;
          dist = smin(dist, dBubble, 0.035 * bubbleActive);
        }
      }

      float bleed = smoothstep(0.003, -0.003, dist);

      vec3 col = mix(uColorA, uColorB, bleed);

      // Low-contrast mottled paper texture across both colors
      float wash = fbm(aspectUv * 2.4 + vec2(4.2, 8.7));
      col *= 0.94 + wash * 0.12;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);

  let lastWidth = 0;
  let lastHeight = 0;
  let lastDpr = 0;

  function syncCanvasSize() {
    const w = Math.max(canvas.clientWidth || window.innerWidth, 1);
    const h = Math.max(canvas.clientHeight || window.innerHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== lastWidth || h !== lastHeight || dpr !== lastDpr) {
      lastWidth = w;
      lastHeight = h;
      lastDpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      uniforms.uResolution.value.set(w, h);
    }
  }

  syncCanvasSize();
  window.addEventListener('resize', syncCanvasSize);

  // Deterministic transition resolver — immune to fast jumps from header nav links
  function computeActiveTransition() {
    const vh = Math.max(window.innerHeight, 1);
    const startY = vh * 0.78;
    const endY = vh * 0.28;
    const span = Math.max(startY - endY, 1);

    let fromColor = initialColor;
    let toColor = initialColor;
    let progress = 0;

    for (let i = 0; i < transitions.length; i += 1) {
      const t = transitions[i];
      const top = t.trigger.getBoundingClientRect().top;
      const p = Math.max(0, Math.min(1, (startY - top) / span));
      if (p > 0) {
        fromColor = t.from;
        toColor = t.to;
        progress = p;
      }
    }

    return { fromColor, toColor, progress };
  }

  let lastFrom = initialColor;
  let lastTo = initialColor;
  const clock = new THREE.Clock();

  function renderBg() {
    syncCanvasSize();
    uniforms.uTime.value = prefersReducedMotion ? 0.0 : clock.getElapsedTime();
    const { fromColor, toColor, progress } = computeActiveTransition();

    if (fromColor !== lastFrom) {
      uniforms.uColorA.value.set(fromColor);
      lastFrom = fromColor;
    }
    if (toColor !== lastTo) {
      uniforms.uColorB.value.set(toColor);
      lastTo = toColor;
    }
    uniforms.uProgress.value = progress;

    const nextHeaderColor = progress >= 0.5 ? toColor : fromColor;
    if (nextHeaderColor !== activeHeaderColor) {
      activeHeaderColor = nextHeaderColor;
      syncHeaderTint();
    }

    renderer.render(scene, camera);
    if (!document.hidden) {
      bgRafId = requestAnimationFrame(renderBg);
    } else {
      bgRafId = null;
    }
  }

  let bgRafId = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (bgRafId) {
        cancelAnimationFrame(bgRafId);
        bgRafId = null;
      }
    } else if (!bgRafId) {
      bgRafId = requestAnimationFrame(renderBg);
    }
  });
  bgRafId = requestAnimationFrame(renderBg);
}

function initTopGrainOverlay() {
  const canvas = document.getElementById('grain-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TILE_SIZE = 128;
  const FRAME_COUNT = 6;
  const FPS = 10;
  const FRAME_INTERVAL = 1000 / FPS;

  // Pre-generate independent random dot-grain tiles (no translation/sliding lines)
  const patterns = [];
  for (let f = 0; f < FRAME_COUNT; f += 1) {
    const tile = document.createElement('canvas');
    tile.width = TILE_SIZE;
    tile.height = TILE_SIZE;
    const tctx = tile.getContext('2d');
    const img = tctx.createImageData(TILE_SIZE, TILE_SIZE);
    const data = img.data;

    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = Math.floor(Math.random() * 10); // subtle crisp speckle alpha
    }

    tctx.putImageData(img, 0, 0);
    patterns.push(ctx.createPattern(tile, 'repeat'));
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  resize();
  window.addEventListener('resize', resize);

  let frameIndex = 0;
  let lastDraw = 0;

  function drawFrame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = patterns[frameIndex];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  drawFrame();
  if (prefersReducedMotion) return;

  let grainRafId = null;

  function loop(now) {
    if (document.hidden) {
      grainRafId = null;
      return;
    }
    if (now - lastDraw >= FRAME_INTERVAL) {
      lastDraw = now;
      frameIndex = (frameIndex + 1) % FRAME_COUNT;
      drawFrame();
    }
    grainRafId = requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (grainRafId) {
        cancelAnimationFrame(grainRafId);
        grainRafId = null;
      }
    } else if (!grainRafId) {
      grainRafId = requestAnimationFrame(loop);
    }
  });

  grainRafId = requestAnimationFrame(loop);
}

function initSmoothScroll() {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return;

  // Disable CSS smooth scroll so JS controls wheel speed and anchor jumps without conflict
  document.documentElement.style.scrollBehavior = 'auto';

  let currentY = window.scrollY;
  let targetY = window.scrollY;
  let isAnimating = false;
  let anchorAnim = null;
  let smoothRafId = null;
  const MAX_WHEEL_DELTA = 90; // Caps max scroll step per wheel tick
  const EASE = 0.1;           // Smooth damping factor for wheel scroll

  function getMaxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function step(now) {
    smoothRafId = null;
    if (document.hidden) {
      isAnimating = false;
      anchorAnim = null;
      return;
    }
    // Dedicated fast-start, slow-finish (quartic ease-out) animation for header/anchor clicks
    if (anchorAnim) {
      const elapsed = now - anchorAnim.startTime;
      const t = Math.min(1, elapsed / anchorAnim.duration);
      const eased = 1 - Math.pow(1 - t, 4); // Fast launch, smooth slow arrival
      currentY = anchorAnim.startY + (anchorAnim.endY - anchorAnim.startY) * eased;
      targetY = currentY;
      window.scrollTo(0, currentY);

      if (t >= 1) {
        currentY = anchorAnim.endY;
        targetY = anchorAnim.endY;
        anchorAnim = null;
        isAnimating = false;
        return;
      }
      smoothRafId = requestAnimationFrame(step);
      return;
    }

    const diff = targetY - currentY;
    if (Math.abs(diff) < 0.5) {
      currentY = targetY;
      window.scrollTo(0, currentY);
      isAnimating = false;
      return;
    }
    currentY += diff * EASE;
    window.scrollTo(0, currentY);
    smoothRafId = requestAnimationFrame(step);
  }

  function startScrollTo(y) {
    anchorAnim = null;
    targetY = Math.max(0, Math.min(getMaxScroll(), y));
    if (!isAnimating && !document.hidden) {
      currentY = window.scrollY;
      isAnimating = true;
      smoothRafId = requestAnimationFrame(step);
    }
  }

  function animateAnchorTo(y) {
    const endY = Math.max(0, Math.min(getMaxScroll(), y));
    const startY = window.scrollY;
    const distance = Math.abs(endY - startY);
    const duration = Math.max(550, Math.min(1100, 450 + distance * 0.18));
    anchorAnim = { startY, endY, startTime: performance.now(), duration };
    if (!isAnimating && !document.hidden) {
      currentY = startY;
      isAnimating = true;
      smoothRafId = requestAnimationFrame(step);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && smoothRafId !== null) {
      cancelAnimationFrame(smoothRafId);
      smoothRafId = null;
      isAnimating = false;
      anchorAnim = null;
    }
  });

  // Limit vertical wheel scroll speed while allowing horizontal swipes & page boundaries to pass natively
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;

      const maxScroll = getMaxScroll();
      const scrollY = window.scrollY;
      const atTop = scrollY <= 1.5;
      const atBottom = scrollY >= maxScroll - 1.5;
      if ((atTop && e.deltaY < 0) || (atBottom && e.deltaY > 0)) {
        return;
      }

      e.preventDefault();
      if (!isAnimating) {
        currentY = scrollY;
        targetY = scrollY;
      }
      const clamped = Math.max(-MAX_WHEEL_DELTA, Math.min(MAX_WHEEL_DELTA, e.deltaY));
      startScrollTo(targetY + clamped);
    },
    { passive: false }
  );

  // Keep synced when user drags scrollbar or uses touch/keyboard
  window.addEventListener(
    'scroll',
    () => {
      if (!isAnimating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    },
    { passive: true }
  );

  // Integrate all header & in-page anchor links with fast-to-slow ease-out scroll
  const header = document.getElementById('site-header');
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href) return;
      if (href === '#') {
        e.preventDefault();
        animateAnchorTo(0);
        return;
      }
      const targetEl = document.querySelector(href);
      if (!targetEl || targetEl.hidden || targetEl.classList.contains('hidden')) return;
      e.preventDefault();
      const headerHeight = header ? header.offsetHeight : 72;
      let top;
      if (href === '#paket') {
        top = targetEl.getBoundingClientRect().top + window.scrollY - (headerHeight - 40);
      } else if (href === '#tentang') {
        const innerPadTop = targetEl.firstElementChild
          ? parseFloat(getComputedStyle(targetEl.firstElementChild).paddingTop) || 0
          : 0;
        top = targetEl.getBoundingClientRect().top + window.scrollY + innerPadTop - (headerHeight + 24);
      } else {
        const heading = targetEl.querySelector('h2') || targetEl;
        top = heading.getBoundingClientRect().top + window.scrollY - (headerHeight + 20);
      }
      animateAnchorTo(top);
    });
  });
}

function initBookingLinks() {
  document.querySelectorAll('button[data-open-booking]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const params = new URLSearchParams();
      const selectedDate = btn.dataset.selectedDate || '';
      const model = btn.dataset.bookingModel || '';
      if (selectedDate) {
        params.set('date', selectedDate);
        localStorage.setItem('portapic_selected_date', selectedDate);
      }
      if (model) {
        params.set('model', model);
      }
      const qs = params.toString();
      const target = qs ? `/booking?${qs}` : '/booking';
      if (window.PORTAPIC_TRANSITION && window.PORTAPIC_TRANSITION.go) {
        window.PORTAPIC_TRANSITION.go(target);
      } else {
        const resolve = window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.resolveUrl;
        window.location.href = resolve ? resolve(target) : target;
      }
    });
  });
}

function initHomePartnershipSlider() {
  const slider = document.getElementById('home-ps-sessions');
  const numInput = document.getElementById('home-ps-sessions-num');
  const tooltip = document.getElementById('home-ps-slider-tooltip');
  const tierBadge = document.getElementById('home-ps-tier-badge');
  const grossEl = document.getElementById('home-ps-gross-est');
  const shareEl = document.getElementById('home-ps-share-est');
  const sessionsLabel = document.getElementById('home-ps-sessions-label');
  const bookBtn = document.getElementById('home-ps-book-btn');

  if (!slider) return;

  const formatIdr = (amount) => `Rp${Number(amount || 0).toLocaleString('id-ID')}`;

  function sync(source = 'slider') {
    const min = Number(slider.min) || 20;
    const max = Number(slider.max) || 200;
    let val = Number(slider.value) || 50;

    if (source === 'manual' && numInput) {
      const parsed = Number(numInput.value.replace(/\D/g, ''));
      if (!Number.isNaN(parsed) && parsed > 0) {
        val = Math.min(max, Math.max(min, parsed));
        slider.value = String(val);
      }
    } else if (numInput) {
      numInput.value = String(val);
    }

    const ratio = (val - min) / (max - min);
    const pct = ratio * 100;
    slider.style.background = `linear-gradient(to right, #E87F00 0%, #E87F00 ${pct}%, #F2D595 ${pct}%, #F2D595 100%)`;

    if (tooltip) {
      const thumbHalf = 18;
      tooltip.style.left = `calc(${pct}% + ${thumbHalf - ratio * thumbHalf * 2}px)`;
      tooltip.firstChild.nodeValue = `${val} `;
    }

    const sharePct = val >= 50 ? 20 : 15;
    const gross = val * 25000;
    const share = Math.round((gross * sharePct) / 100);

    if (tierBadge) tierBadge.textContent = `sesi ${sharePct}% bagi hasil`;
    if (grossEl) grossEl.textContent = formatIdr(gross);
    if (shareEl) shareEl.textContent = formatIdr(share);
    if (sessionsLabel) sessionsLabel.textContent = String(val);
    const bookTarget = `/booking?model=profit_sharing&sessions=${val}`;
    const resolve = window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.resolveUrl;
    if (bookBtn) bookBtn.href = resolve ? resolve(bookTarget) : bookTarget;
  }

  slider.addEventListener('input', () => sync('slider'));
  if (numInput) {
    numInput.addEventListener('input', () => {
      numInput.value = numInput.value.replace(/\D/g, '').slice(0, 3);
      if (numInput.value !== '') sync('manual');
    });
    numInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const max = Number(slider.max) || 200;
        const min = Number(slider.min) || 20;
        const parsed = Number(numInput.value.replace(/\D/g, '')) || min;
        const clamped = Math.min(max, Math.max(min, parsed));
        numInput.value = String(clamped);
        slider.value = String(clamped);
        sync('slider');
        numInput.blur();
      }
    });
    numInput.addEventListener('blur', () => {
      const max = Number(slider.max) || 200;
      const min = Number(slider.min) || 20;
      const parsed = Number(numInput.value.replace(/\D/g, '')) || min;
      const clamped = Math.min(max, Math.max(min, parsed));
      numInput.value = String(clamped);
      slider.value = String(clamped);
      sync('slider');
    });
  }

  sync('slider');
}

function initWaBubbleCycle() {
  const bubble = document.getElementById('wa-chat-bubble');
  if (!bubble) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const messages = [
    { text: 'Hubungi Kami', duration: 12000 },
    { text: 'Bingung?', duration: 4000 },
  ];
  let idx = 0;
  let paused = false;
  const parent = bubble.closest('a');
  if (parent) {
    parent.addEventListener('mouseenter', () => { paused = true; });
    parent.addEventListener('mouseleave', () => { paused = false; });
  }

  function scheduleNext() {
    setTimeout(() => {
      if (paused) {
        scheduleNext();
        return;
      }
      bubble.classList.add('is-hidden');
      setTimeout(() => {
        idx = (idx + 1) % messages.length;
        bubble.textContent = messages[idx].text;
        requestAnimationFrame(() => {
          bubble.classList.remove('is-hidden');
        });
        scheduleNext();
      }, 360);
    }, messages[idx].duration);
  }

  scheduleNext();
}

function initHeroGradientText() {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasFinePointer =
    window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (prefersReducedMotion || !hasFinePointer) return;

  // Strictly scoped to the Hero section (headline/tagline + Hero Polaroid frames only)
  const hero = document.getElementById('hero');
  if (!hero) return;

  const heroTextHosts = Array.from(hero.querySelectorAll('.hero-fluid-host'));
  const heroFrames = Array.from(hero.querySelectorAll('.hero-liquid-frame'));
  if (!heroTextHosts.length && !heroFrames.length) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const VERTEX_COUNT = 28;
  const BASE_RADIUS = 158; // 10%-smaller organic non-circular puddle (~145px-170px)
  const BLUR_PAD = 44;     // Covers blur(18px) + stdDeviation="10" feather cleanly
  const TWO_PI = Math.PI * 2;
  const PHI1 = 0.68;
  const PHI2 = 1.42;
  const PHI3 = 2.18;

  // Precomputed unit-circle trig tables for all 28 deformable membrane vertices
  const ANGLES = new Array(VERTEX_COUNT);
  const COS_A = new Array(VERTEX_COUNT);
  const SIN_A = new Array(VERTEX_COUNT);
  for (let i = 0; i < VERTEX_COUNT; i += 1) {
    const theta = (i / VERTEX_COUNT) * TWO_PI;
    ANGLES[i] = theta;
    COS_A[i] = Math.cos(theta);
    SIN_A[i] = Math.sin(theta);
  }

  // Restrained 2-tone warm Porta Pic palette: Warm Amber (#EE8A2E), Golden Yellow (#F4C15D),
  // and subtle Warm-Gold midpoint (#F9D98C)
  const COLOR_STOPS_RGB = [
    [[238, 138, 46], [244, 193, 93], [249, 217, 140]],
    [[244, 193, 93], [238, 138, 46], [244, 193, 93]],
    [[249, 217, 140], [244, 193, 93], [238, 138, 46]],
  ];

  // Single global 28-vertex membrane in viewport coordinates shared across Hero text & frames
  const verts = new Array(VERTEX_COUNT);
  const pass1 = new Array(VERTEX_COUNT);
  const pass2 = new Array(VERTEX_COUNT);
  for (let i = 0; i < VERTEX_COUNT; i += 1) {
    verts[i] = { x: -999, y: -999 };
    pass1[i] = { x: -999, y: -999 };
    pass2[i] = { x: -999, y: -999 };
  }

  const center = { x: -999, y: -999 };
  const colorState = { c1: '#EE8A2E', c2: '#F4C15D', c3: '#F9D98C', angle: 0 };

  let heroInView = true;
  let pointerInsideHero = false;
  let pointerX = -999;
  let pointerY = -999;
  let isAwake = false;
  let shapeFrozen = false;
  let presence = 0;
  let phaseDrift = 0;
  let colorTime = 0;
  let prevCenterX = -999;
  let prevCenterY = -999;
  let smoothVx = 0;
  let smoothVy = 0;
  let rafId = null;
  let lastTs = 0;
  let lastMoveTs = 0;

  // ---- Hero Feathered SVG Mask Defs (position:fixed; width:0; height:0 — NEVER display:none) ----
  const textMaskEntries = [];
  let masksMounted = false;

  function ensureHeroMasks() {
    if (masksMounted || !heroTextHosts.length) return;
    masksMounted = true;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'hero-mask-defs');
    svg.setAttribute('aria-hidden', 'true');

    const defs = document.createElementNS(SVG_NS, 'defs');
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', 'hero-liquid-blur');
    filter.setAttribute('x', '-30%');
    filter.setAttribute('y', '-30%');
    filter.setAttribute('width', '160%');
    filter.setAttribute('height', '160%');

    const blur = document.createElementNS(SVG_NS, 'feGaussianBlur');
    blur.setAttribute('stdDeviation', '10');
    filter.appendChild(blur);
    defs.appendChild(filter);

    heroTextHosts.forEach((host, idx) => {
      const maskId = idx === 0 ? 'hero-liquid-mask' : 'hero-liquid-mask-sub';
      const mask = document.createElementNS(SVG_NS, 'mask');
      mask.setAttribute('id', maskId);
      mask.setAttribute('maskUnits', 'userSpaceOnUse');
      mask.setAttribute('x', '-400');
      mask.setAttribute('y', '-400');
      mask.setAttribute('width', '2800');
      mask.setAttribute('height', '1800');

      const group = document.createElementNS(SVG_NS, 'g');
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('fill', '#FFFFFF');
      path.setAttribute('filter', 'url(#hero-liquid-blur)');
      path.setAttribute('d', '');

      group.appendChild(path);
      mask.appendChild(group);
      defs.appendChild(mask);

      textMaskEntries.push({ host, group, path, active: false });
    });

    svg.appendChild(defs);
    document.body.appendChild(svg);
  }

  // Extract static CSS rotation angle (in degrees) of a tilted Hero Polaroid frame
  function getRotationDeg(el) {
    const tr = getComputedStyle(el).transform;
    if (!tr || tr === 'none') return 0;
    const match = tr.match(/^matrix\(([^)]+)\)$/);
    if (!match) return 0;
    const parts = match[1].split(',').map(Number);
    if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return 0;
    return (Math.atan2(parts[1], parts[0]) * 180) / Math.PI;
  }

  // ---- Hero Polaroid Frame SVG Layers (Strictly createElementNS, zero inline styles) ----
  const frameRecords = heroFrames.map((el, idx) => ({
    el,
    gradId: `pp-hero-frame-grad-${idx + 1}`,
    rotDeg: 0,
    mounted: false,
    active: false,
    group: null,
    path: null,
    grad: null,
    s1: null,
    s2: null,
    s3: null,
  }));

  function ensureFrameSvg(rec) {
    if (rec.mounted) return;
    rec.mounted = true;
    rec.rotDeg = getRotationDeg(rec.el);

    const clip = document.createElement('span');
    clip.setAttribute('class', 'hero-liquid-clip');
    clip.setAttribute('aria-hidden', 'true');

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'hero-liquid-svg');
    svg.setAttribute('aria-hidden', 'true');

    const defs = document.createElementNS(SVG_NS, 'defs');
    const grad = document.createElementNS(SVG_NS, 'linearGradient');
    grad.setAttribute('id', rec.gradId);
    grad.setAttribute('gradientUnits', 'userSpaceOnUse');
    grad.setAttribute('x1', '0');
    grad.setAttribute('y1', '0');
    grad.setAttribute('x2', '320');
    grad.setAttribute('y2', '320');

    const s1 = document.createElementNS(SVG_NS, 'stop');
    s1.setAttribute('offset', '0%');
    s1.setAttribute('stop-color', colorState.c1);

    const s2 = document.createElementNS(SVG_NS, 'stop');
    s2.setAttribute('offset', '52%');
    s2.setAttribute('stop-color', colorState.c2);

    const s3 = document.createElementNS(SVG_NS, 'stop');
    s3.setAttribute('offset', '100%');
    s3.setAttribute('stop-color', colorState.c3);

    grad.appendChild(s1);
    grad.appendChild(s2);
    grad.appendChild(s3);
    defs.appendChild(grad);

    const group = document.createElementNS(SVG_NS, 'g');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', `url(#${rec.gradId})`);
    path.setAttribute('fill-opacity', '0.92');
    path.setAttribute('d', '');

    group.appendChild(path);
    svg.appendChild(defs);
    svg.appendChild(group);
    clip.appendChild(svg);
    rec.el.prepend(clip);

    rec.group = group;
    rec.path = path;
    rec.grad = grad;
    rec.s1 = s1;
    rec.s2 = s2;
    rec.s3 = s3;
  }

  function applyFrameGradient(rec) {
    if (!rec.mounted) return;
    const rad = (colorState.angle * Math.PI) / 180;
    const dx = Math.cos(rad) * 190;
    const dy = Math.sin(rad) * 190;
    rec.grad.setAttribute('x1', (center.x - dx).toFixed(1));
    rec.grad.setAttribute('y1', (center.y - dy).toFixed(1));
    rec.grad.setAttribute('x2', (center.x + dx).toFixed(1));
    rec.grad.setAttribute('y2', (center.y + dy).toFixed(1));
    rec.s1.setAttribute('stop-color', colorState.c1);
    rec.s2.setAttribute('stop-color', colorState.c2);
    rec.s3.setAttribute('stop-color', colorState.c3);
  }

  function stepColors(dt) {
    colorTime += dt;
    colorState.angle = (colorTime * 38) % 360;
    const len = COLOR_STOPS_RGB.length;
    const pos = (colorTime / 3.4) % len;
    const i0 = Math.floor(pos);
    const i1 = (i0 + 1) % len;
    const ease = 0.5 - 0.5 * Math.cos((pos - i0) * Math.PI);
    const mixRgb = (a, b) => {
      const r = Math.round(a[0] + (b[0] - a[0]) * ease);
      const g = Math.round(a[1] + (b[1] - a[1]) * ease);
      const bl = Math.round(a[2] + (b[2] - a[2]) * ease);
      return `rgb(${r}, ${g}, ${bl})`;
    };
    const s0 = COLOR_STOPS_RGB[i0];
    const s1 = COLOR_STOPS_RGB[i1];
    colorState.c1 = mixRgb(s0[0], s1[0]);
    colorState.c2 = mixRgb(s0[1], s1[1]);
    colorState.c3 = mixRgb(s0[2], s1[2]);

    for (let i = 0; i < frameRecords.length; i += 1) {
      if (frameRecords[i].active) applyFrameGradient(frameRecords[i]);
    }
  }

  function harmonicRadius(i, drift) {
    const theta = ANGLES[i];
    return (
      BASE_RADIUS *
      (1 +
        0.22 * Math.sin(2 * theta + PHI1 + drift) +
        0.15 * Math.cos(3 * theta - PHI2 - drift * 0.7) +
        0.08 * Math.sin(5 * theta + PHI3 + drift * 0.5))
    );
  }

  function buildGlobalPathAndBounds() {
    const n = VERTEX_COUNT;
    for (let i = 0; i < n; i += 1) {
      const prev = verts[(i - 1 + n) % n];
      const curr = verts[i];
      const next = verts[(i + 1) % n];
      pass1[i].x = 0.25 * prev.x + 0.5 * curr.x + 0.25 * next.x;
      pass1[i].y = 0.25 * prev.y + 0.5 * curr.y + 0.25 * next.y;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < n; i += 1) {
      const prev = pass1[(i - 1 + n) % n];
      const curr = pass1[i];
      const next = pass1[(i + 1) % n];
      const x = 0.25 * prev.x + 0.5 * curr.x + 0.25 * next.x;
      const y = 0.25 * prev.y + 0.5 * curr.y + 0.25 * next.y;
      pass2[i].x = x;
      pass2[i].y = y;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }

    let d = `M ${pass2[0].x.toFixed(1)} ${pass2[0].y.toFixed(1)}`;
    for (let i = 0; i < n; i += 1) {
      const p0 = pass2[(i - 1 + n) % n];
      const p1 = pass2[i];
      const p2 = pass2[(i + 1) % n];
      const p3 = pass2[(i + 2) % n];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }

    return {
      d: `${d} Z`,
      left: minX - BLUR_PAD,
      top: minY - BLUR_PAD,
      right: maxX + BLUR_PAD,
      bottom: maxY + BLUR_PAD,
    };
  }

  function clearAllTargets() {
    for (let i = 0; i < textMaskEntries.length; i += 1) {
      if (textMaskEntries[i].active) {
        textMaskEntries[i].active = false;
        textMaskEntries[i].host.classList.remove('is-liquid-active');
      }
    }
    for (let i = 0; i < frameRecords.length; i += 1) {
      if (frameRecords[i].active) {
        frameRecords[i].active = false;
        frameRecords[i].el.classList.remove('is-liquid-active');
      }
    }
  }

  function projectToHeroTargets(geom) {
    const { d, left, top, right, bottom } = geom;

    // 1. Project onto Hero headline & tagline feathered SVG masks
    ensureHeroMasks();
    for (let i = 0; i < textMaskEntries.length; i += 1) {
      const entry = textMaskEntries[i];
      const rect = entry.host.getBoundingClientRect();
      const hits =
        rect.width > 0 &&
        rect.height > 0 &&
        rect.right >= left &&
        rect.left <= right &&
        rect.bottom >= top &&
        rect.top <= bottom;

      if (hits) {
        if (!entry.active) {
          entry.active = true;
          entry.host.classList.add('is-liquid-active');
        }
        entry.group.setAttribute('transform', `translate(${(-rect.left).toFixed(1)}, ${(-rect.top).toFixed(1)})`);
        entry.path.setAttribute('d', d);
      } else if (entry.active) {
        entry.active = false;
        entry.host.classList.remove('is-liquid-active');
      }
    }

    // 2. Project onto tilted Hero Polaroid frames (exact inverse-rotation into local SVG space)
    for (let i = 0; i < frameRecords.length; i += 1) {
      const rec = frameRecords[i];
      const rect = rec.el.getBoundingClientRect();
      const hits =
        rect.width > 0 &&
        rect.height > 0 &&
        rect.right >= left &&
        rect.left <= right &&
        rect.bottom >= top &&
        rect.top <= bottom;

      if (hits) {
        ensureFrameSvg(rec);
        if (!rec.active) {
          rec.active = true;
          rec.el.classList.add('is-liquid-active');
        }
        const ow = rec.el.offsetWidth || rect.width;
        const oh = rec.el.offsetHeight || rect.height;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        if (Math.abs(rec.rotDeg) > 0.1) {
          rec.group.setAttribute(
            'transform',
            `translate(${(ow / 2).toFixed(1)}, ${(oh / 2).toFixed(1)}) rotate(${(-rec.rotDeg).toFixed(2)}) translate(${(-cx).toFixed(1)}, ${(-cy).toFixed(1)})`
          );
        } else {
          rec.group.setAttribute('transform', `translate(${(-rect.left).toFixed(1)}, ${(-rect.top).toFixed(1)})`);
        }
        rec.path.setAttribute('d', d);
        applyFrameGradient(rec);
      } else if (rec.active) {
        rec.active = false;
        rec.el.classList.remove('is-liquid-active');
      }
    }
  }

  function snapMembrane(x, y) {
    center.x = x;
    center.y = y;
    prevCenterX = x;
    prevCenterY = y;
    smoothVx = 0;
    smoothVy = 0;
    for (let i = 0; i < VERTEX_COUNT; i += 1) {
      const r = harmonicRadius(i, phaseDrift) * 0.2;
      verts[i].x = x + COS_A[i] * r;
      verts[i].y = y + SIN_A[i] * r;
    }
  }

  function stopRaf() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastTs = 0;
  }

  function sleepImmediately() {
    isAwake = false;
    pointerInsideHero = false;
    shapeFrozen = false;
    presence = 0;
    stopRaf();
    clearAllTargets();
  }

  function tick(ts) {
    rafId = null;
    if (document.hidden || !heroInView) {
      sleepImmediately();
      return;
    }

    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
    lastTs = ts;

    // Deliberate syrupy follow delay (~0.48s exponential inertia)
    const cAlpha = 1 - Math.exp(-4.2 * dt);
    center.x += (pointerX - center.x) * cAlpha;
    center.y += (pointerY - center.y) * cAlpha;

    // Smooth bloom in / retract out
    const targetPresence = pointerInsideHero ? 1 : 0;
    const presRate = pointerInsideHero ? 6.5 : 4.8;
    presence += (targetPresence - presence) * (1 - Math.exp(-presRate * dt));
    if (Math.abs(targetPresence - presence) < 0.004) {
      presence = targetPresence;
    }

    if (!pointerInsideHero && presence === 0) {
      sleepImmediately();
      return;
    }

    // Smooth 2-tone color flow inside active Hero frames
    stepColors(dt);

    // Keep bobbing Hero Polaroids aligned even when cursor is stationary
    if (shapeFrozen && pointerInsideHero) {
      let anyFrameActive = false;
      for (let i = 0; i < frameRecords.length; i += 1) {
        if (frameRecords[i].active) {
          anyFrameActive = true;
          break;
        }
      }
      if (anyFrameActive) {
        projectToHeroTargets(buildGlobalPathAndBounds());
      }
      rafId = requestAnimationFrame(tick);
      return;
    }

    // Delayed head velocity for viscous directional stretching
    const instVx = (center.x - prevCenterX) / Math.max(0.004, dt);
    const instVy = (center.y - prevCenterY) / Math.max(0.004, dt);
    prevCenterX = center.x;
    prevCenterY = center.y;

    const velAlpha = 1 - Math.exp(-10 * dt);
    smoothVx += (instVx - smoothVx) * velAlpha;
    smoothVy += (instVy - smoothVy) * velAlpha;

    const speed = Math.hypot(smoothVx, smoothVy);
    const moveIntensity = Math.min(1, speed / 420);
    const dirX = speed > 1 ? smoothVx / speed : 0;
    const dirY = speed > 1 ? smoothVy / speed : 0;

    if (moveIntensity > 0.03) {
      phaseDrift += dt * 0.9 * moveIntensity;
    }

    const scaleFactor = 0.08 + 0.92 * presence;
    let maxErr = 0;

    for (let i = 0; i < VERTEX_COUNT; i += 1) {
      const r = harmonicRadius(i, phaseDrift) * scaleFactor;
      const tx = center.x + COS_A[i] * r;
      const ty = center.y + SIN_A[i] * r;

      let followRate;
      if (moveIntensity > 0.025) {
        const dot = COS_A[i] * dirX + SIN_A[i] * dirY;
        const frontness = dot * 0.5 + 0.5;
        // Front pulls with head (~10.5/s); trailing back lags heavily (~1.35/s -> ~1.5s-2.2s tail)
        followRate = 1.35 + Math.pow(frontness, 1.85) * 9.2;
      } else {
        followRate = 2.1;
      }

      const alpha = 1 - Math.exp(-followRate * dt);
      verts[i].x += (tx - verts[i].x) * alpha;
      verts[i].y += (ty - verts[i].y) * alpha;

      const err = Math.abs(tx - verts[i].x) + Math.abs(ty - verts[i].y);
      if (err > maxErr) maxErr = err;
    }

    projectToHeroTargets(buildGlobalPathAndBounds());

    // Stationary mode: freeze vertex morphing once cursor rests >= 150ms & tail settles
    const centerDist = Math.hypot(pointerX - center.x, pointerY - center.y);
    if (
      pointerInsideHero &&
      presence === 1 &&
      ts - lastMoveTs >= 150 &&
      centerDist < 0.45 &&
      maxErr < 0.6
    ) {
      for (let i = 0; i < VERTEX_COUNT; i += 1) {
        const r = harmonicRadius(i, phaseDrift);
        verts[i].x = center.x + COS_A[i] * r;
        verts[i].y = center.y + SIN_A[i] * r;
      }
      projectToHeroTargets(buildGlobalPathAndBounds());
      shapeFrozen = true;
    }

    rafId = requestAnimationFrame(tick);
  }

  function ensureRaf() {
    if (rafId !== null || document.hidden || !heroInView) return;
    lastTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function handleHeroPointer(e) {
    if (!heroInView || (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen')) return;
    const wasSleeping = !isAwake;
    pointerX = e.clientX;
    pointerY = e.clientY;
    pointerInsideHero = true;
    isAwake = true;
    shapeFrozen = false;
    lastMoveTs = performance.now();

    if (wasSleeping) {
      snapMembrane(pointerX, pointerY);
    }
    ensureRaf();
  }

  function handleHeroLeave() {
    if (!isAwake) return;
    pointerInsideHero = false;
    shapeFrozen = false;
    ensureRaf();
  }

  // Pointer listeners scoped strictly to #hero
  hero.addEventListener('pointerenter', handleHeroPointer, { passive: true });
  hero.addEventListener('pointermove', handleHeroPointer, { passive: true });
  hero.addEventListener('pointerleave', handleHeroLeave, { passive: true });
  hero.addEventListener('pointercancel', handleHeroLeave, { passive: true });
  window.addEventListener('blur', handleHeroLeave, { passive: true });

  window.addEventListener(
    'scroll',
    () => {
      if (!isAwake || !heroInView) return;
      shapeFrozen = false;
      ensureRaf();
    },
    { passive: true }
  );

  // Immediately sleep (0% CPU) whenever the Hero section scrolls out of view
  if (typeof IntersectionObserver !== 'undefined') {
    const heroIo = new IntersectionObserver(
      (entries) => {
        heroInView = Boolean(entries[0] && entries[0].isIntersecting);
        if (!heroInView && isAwake) {
          sleepImmediately();
        }
      },
      { threshold: 0 }
    );
    heroIo.observe(hero);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopRaf();
    } else if (isAwake && heroInView) {
      ensureRaf();
    }
  });
}
