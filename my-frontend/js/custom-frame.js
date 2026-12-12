// PortaPic Custom Frame Builder — Live Preview & Persistence

document.addEventListener('DOMContentLoaded', () => {
  initCustomFrameBuilder();
});

function initCustomFrameBuilder() {
  const previewFrame = document.getElementById('preview-frame');
  if (!previewFrame) return;

  const SAMPLE_PHOTOS = [
    'assets/images/Apophysis.webp',
    'assets/images/Wonderia.webp',
    'assets/images/Digifest.webp',
    'assets/images/Olimpiade.webp',
  ];

  const DEFAULT_STATE = {
    mode: 'mockup',
    theme: '',
    format: '2R',
    orientation: 'portrait',
    textPos: 'bottom',
    photoCount: 3,
    layout: 'vertical',
    ratio: '4:3',
    gap: 'normal',
    radius: 'sharp',
    style: 'separate',
    bgColor: '#FFF1C1',
    bgColorName: 'Cream',
    font: 'modern',
    logoPos: 'left',
    logoDataUrl: '',
    logoUrl: '',
    textMain: '',
    textSub: '',
    textDate: '',
    notes: '',
    elements: '',
    ornaments: '',
    refFiles: [],
    referenceFileUrl: '',
  };

  let state = { ...DEFAULT_STATE };

  // Restore existing saved custom frame if editing
  try {
    const saved =
      sessionStorage.getItem('portapic_custom_frame') ||
      localStorage.getItem('portapic_custom_frame');
    if (saved) {
      state = { ...DEFAULT_STATE, ...JSON.parse(saved) };
    }
  } catch (_) {
    // Ignore parse errors
  }

  // Inputs
  const elColorPicker = document.getElementById('cf-color-picker');
  const elColorName = document.getElementById('cf-color-name');
  const elLogoFile = document.getElementById('cf-logo-file');
  const btnRemoveLogo = document.getElementById('btn-remove-logo');
  const elLogoStatus = document.getElementById('cf-logo-upload-status');
  const elTextMain = document.getElementById('cf-text-main');
  const elTextSub = document.getElementById('cf-text-sub');
  const elTextDate = document.getElementById('cf-text-date');
  const elNotes = document.getElementById('cf-notes');
  const elElements = document.getElementById('cf-elements');
  const elOrnaments = document.getElementById('cf-ornaments');
  const elRefFile = document.getElementById('cf-ref-file');
  const elRefFilename = document.getElementById('cf-ref-filename');
  const elRefStatus = document.getElementById('cf-ref-upload-status');
  const elRefPreviewList = document.getElementById('cf-ref-preview-list');
  const elUploadToast = document.getElementById('cf-upload-toast');
  const elUploadToastMsg = document.getElementById('cf-upload-toast-msg');
  const elUploadToastClose = document.getElementById('cf-upload-toast-close');
  const elLayoutWrap = document.getElementById('cf-layout-wrap');
  const elLayoutOptions = document.getElementById('cf-layout-options');

  const badgeFormat = document.getElementById('badge-format');
  const badgeOrient = document.getElementById('badge-orient');
  const badgeCount = document.getElementById('badge-count');

  function isDarkColor(hex) {
    const clean = (hex || '#FFF1C1').replace('#', '');
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 < 135;
  }

  function getFontFamily() {
    if (state.font === 'elegan') return 'Georgia, serif';
    if (state.font === 'playful') return '"Phudu", sans-serif';
    if (state.font === 'bold') return '"Archivo Black", sans-serif';
    return '"Space Mono", monospace';
  }

  function renderLayoutOptions() {
    if (!elLayoutOptions) return;
    const showLayout = state.format === '4R' && state.photoCount >= 3;
    if (elLayoutWrap) {
      elLayoutWrap.classList.toggle('hidden', !showLayout);
    }

    if (!showLayout) {
      state.layout = 'vertical';
      elLayoutOptions.textContent = '';
      return;
    }

    const options =
      state.photoCount === 4
        ? [
            { key: 'grid', label: 'Grid 2×2' },
            { key: 'vertical', label: 'Inline' },
          ]
        : [
            { key: 'vertical', label: 'Inline' },
            { key: 'grid', label: 'Grid' },
          ];

    if (!options.some((o) => o.key === state.layout)) {
      state.layout = options[0].key;
    }

    elLayoutOptions.textContent = '';
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = state.layout === opt.key;
      btn.className = `px-3 py-1.5 rounded border-2 font-mono text-xs cursor-pointer ${
        active ? 'border-[#2E4365] bg-[#FFF1C1] font-bold' : 'border-[#2E4365]/40 bg-white'
      } text-[#2E4365]`;
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        state.layout = opt.key;
        renderLayoutOptions();
        renderPreview();
      });
      elLayoutOptions.appendChild(btn);
    });
  }

  function renderPreview() {
    if (badgeFormat) badgeFormat.textContent = state.format === '2R' ? 'Strip 2 × 6 inch (2R)' : 'Postcard 4 × 6 inch';
    if (badgeOrient) badgeOrient.textContent = state.orientation === 'portrait' ? 'Portrait' : 'Landscape';
    if (badgeCount) badgeCount.textContent = `${state.photoCount} foto`;

    const dark = isDarkColor(state.bgColor);
    const textColor = dark ? '#FFF1C1' : '#2E4365';
    const isLandscape = state.orientation === 'landscape';

    // Adaptive physical print scale: fill available stage while locked to 2×6 (1:3) or 4×6 (2:3)
    const stage = previewFrame.parentElement;
    const availW = Math.max(120, (stage ? stage.clientWidth : 280) - 24);
    const availH = Math.max(120, (stage ? stage.clientHeight : 320) - 24);
    const targetRatio =
      state.format === '2R'
        ? isLandscape ? 3 : 1 / 3
        : isLandscape ? 1.5 : 2 / 3;

    let frameW = availW;
    let frameH = frameW / targetRatio;
    if (frameH > availH) {
      frameH = availH;
      frameW = frameH * targetRatio;
    }
    frameW = Math.floor(frameW);
    frameH = Math.floor(frameH);

    const padNum = state.style === 'merged' ? 4 : 8;
    previewFrame.style.width = `${frameW}px`;
    previewFrame.style.height = `${frameH}px`;
    previewFrame.style.maxWidth = '100%';
    previewFrame.style.minHeight = '';
    previewFrame.style.overflow = 'hidden';
    previewFrame.style.backgroundColor = state.bgColor;
    previewFrame.style.color = textColor;
    previewFrame.style.fontFamily = getFontFamily();
    previewFrame.style.padding = `${padNum}px`;
    previewFrame.style.border = `2px solid ${dark ? '#FFF1C1' : '#2E4365'}`;

    const gapNum = state.style === 'merged' ? 0 : 6;
    const gapPx = `${gapNum}px`;
    const radiusPx = state.radius === 'oval' ? '50%' : state.radius === 'soft' ? '8px' : '0px';
    const ratioNum = state.ratio === '1:1' ? 1 : state.ratio === '3:2' ? 1.5 : 4 / 3;
    const aspectCss = state.ratio === '1:1' ? '1 / 1' : state.ratio === '3:2' ? '3 / 2' : '4 / 3';

    let cols = 1;
    if (isLandscape) {
      if (state.format === '2R') {
        cols = state.photoCount;
      } else {
        // 4R Landscape: always arrange horizontally so frame stays landscape
        if (state.photoCount === 1) cols = 1;
        else if (state.photoCount === 2) cols = 2;
        else if (state.photoCount === 3) cols = state.layout === 'grid' ? 2 : 3;
        else cols = state.layout === 'grid' ? 2 : 4;
      }
    } else {
      const useGrid = state.format === '4R' && state.layout === 'grid' && state.photoCount >= 3;
      cols = useGrid ? 2 : 1;
    }

    const spanLastFull = state.format === '4R' && state.photoCount === 3 && state.layout === 'grid' && cols === 2;
    const rows = spanLastFull ? 2 : Math.ceil(state.photoCount / cols);
    const isSideText = state.textPos === 'left' || state.textPos === 'right';

    // Fit grid cleanly inside the exact 2×6 / 4×6 frame while strictly preserving gap & aspect-ratio
    const footerReserve = isSideText ? 0 : state.format === '2R' && isLandscape ? 28 : 34;
    const sideReserve = isSideText ? (state.format === '2R' && !isLandscape ? 34 : 60) : 0;
    const innerW = Math.max(24, frameW - padNum * 2 - 4 - sideReserve);
    const innerH = Math.max(24, frameH - padNum * 2 - 4 - footerReserve);
    const colWAtFull = (innerW - gapNum * (cols - 1)) / cols;
    const gridHAtFull = spanLastFull
      ? colWAtFull / ratioNum + innerW / ratioNum + gapNum
      : rows * (colWAtFull / ratioNum) + gapNum * (rows - 1);
    const gridW = gridHAtFull > innerH ? Math.max(24, Math.floor(innerW * (innerH / gridHAtFull))) : innerW;

    function isSafeLogoSrc(raw) {
      if (!raw || typeof raw !== 'string') return false;
      const trimmed = raw.trim();
      if (!trimmed) return false;
      if (/^blob:/i.test(trimmed)) return true;
      if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) return true;
      try {
        const parsed = new URL(trimmed, window.location.origin);
        if (parsed.protocol === 'https:' && parsed.hostname.toLowerCase().endsWith('.public.blob.vercel-storage.com')) {
          return true;
        }
        const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        if (
          isLocalHost &&
          parsed.protocol === 'http:' &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
          parsed.pathname.startsWith('/uploads/')
        ) {
          return true;
        }
      } catch (_) {
        return false;
      }
      return false;
    }

    const slotsOuter = document.createElement('div');
    slotsOuter.style.flex = '1';
    slotsOuter.style.minWidth = '0';
    slotsOuter.style.minHeight = '0';
    slotsOuter.style.display = 'flex';
    slotsOuter.style.alignItems = 'center';
    slotsOuter.style.justifyContent = 'center';
    slotsOuter.style.overflow = 'hidden';

    const slotsGrid = document.createElement('div');
    slotsGrid.style.width = `${gridW}px`;
    slotsGrid.style.display = 'grid';
    slotsGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    slotsGrid.style.gap = gapPx;

    for (let i = 0; i < state.photoCount; i += 1) {
      const slotEl = document.createElement('div');
      if (spanLastFull && i === 2) slotEl.style.gridColumn = 'span 2';
      slotEl.style.width = '100%';
      slotEl.style.aspectRatio = aspectCss;
      slotEl.style.borderRadius = radiusPx;

      if (state.mode === 'wireframe') {
        slotEl.style.border = `1.5px dashed ${textColor}`;
        slotEl.style.display = 'flex';
        slotEl.style.alignItems = 'center';
        slotEl.style.justifyContent = 'center';
        slotEl.style.fontSize = '9px';
        slotEl.style.opacity = '0.8';
        slotEl.textContent = `Foto ${i + 1}`;
      } else {
        slotEl.style.overflow = 'hidden';
        slotEl.style.backgroundColor = 'rgba(46, 67, 101, 0.1)';
        const sampleImg = document.createElement('img');
        sampleImg.setAttribute('src', SAMPLE_PHOTOS[i % SAMPLE_PHOTOS.length]);
        sampleImg.setAttribute('alt', `Preview ${i + 1}`);
        sampleImg.style.width = '100%';
        sampleImg.style.height = '100%';
        sampleImg.style.objectFit = 'cover';
        sampleImg.style.display = 'block';
        slotEl.appendChild(sampleImg);
      }
      slotsGrid.appendChild(slotEl);
    }
    slotsOuter.appendChild(slotsGrid);

    let logoImgEl = null;
    if (state.logoPos !== 'none') {
      const candidateLogo = state.logoDataUrl || state.logoUrl || '';
      const resolvedLogoSrc = isSafeLogoSrc(candidateLogo)
        ? candidateLogo.trim()
        : 'assets/logos/logo-portapic.png';
      logoImgEl = document.createElement('img');
      logoImgEl.setAttribute('src', resolvedLogoSrc);
      logoImgEl.setAttribute('alt', 'Logo');
      logoImgEl.style.width = '18px';
      logoImgEl.style.height = '18px';
      logoImgEl.style.objectFit = 'contain';
      logoImgEl.style.borderRadius = '2px';
    }

    const mainLabel = state.textMain.trim() || state.theme.trim() || 'Event Name';
    const subLabel = state.textSub.trim() || 'Secondary Text';
    const dateLabel = state.textDate.trim() || '';

    const headerAlign =
      state.logoPos === 'right' ? 'flex-row-reverse' : state.logoPos === 'left' ? 'flex-row' : 'justify-center';

    previewFrame.style.flexDirection =
      state.textPos === 'top'
        ? 'column-reverse'
        : state.textPos === 'left'
          ? 'row-reverse'
          : state.textPos === 'right'
            ? 'row'
            : 'column';

    const textBlockEl = document.createElement('div');
    const textInnerEl = document.createElement('div');
    const mainDiv = document.createElement('div');
    const subDiv = document.createElement('div');

    if (isSideText) {
      textBlockEl.className = `${state.textPos === 'left' ? 'mr-1.5 pr-1.5' : 'ml-1.5 pl-1.5'} shrink-0 flex flex-col items-center justify-center gap-1 text-center`;
      textBlockEl.style.width = `${sideReserve - 6}px`;
      if (state.textPos === 'left') {
        textBlockEl.style.borderRight = `1px solid ${textColor}33`;
      } else {
        textBlockEl.style.borderLeft = `1px solid ${textColor}33`;
      }

      textInnerEl.style.lineHeight = '1.15';
      mainDiv.style.fontSize = '9px';
      mainDiv.style.fontWeight = '700';
      mainDiv.style.wordBreak = 'break-word';
      mainDiv.textContent = mainLabel;

      subDiv.style.fontSize = '7px';
      subDiv.style.opacity = '0.8';
      subDiv.style.wordBreak = 'break-word';
      subDiv.textContent = subLabel;

      textInnerEl.append(mainDiv, subDiv);
      if (dateLabel) {
        const dateDiv = document.createElement('div');
        dateDiv.style.fontSize = '6.5px';
        dateDiv.style.opacity = '0.7';
        dateDiv.textContent = dateLabel;
        textInnerEl.appendChild(dateDiv);
      }
    } else {
      textBlockEl.className = `${state.textPos === 'top' ? 'mb-1.5 pb-1' : 'mt-1.5 pt-1'} shrink-0 flex items-center justify-between gap-1.5 ${headerAlign}`;
      if (state.textPos === 'top') {
        textBlockEl.style.borderBottom = `1px solid ${textColor}33`;
      } else {
        textBlockEl.style.borderTop = `1px solid ${textColor}33`;
      }

      textInnerEl.style.flex = '1';
      textInnerEl.style.textAlign =
        state.logoPos === 'none' ? 'center' : state.logoPos === 'right' ? 'left' : 'right';
      textInnerEl.style.lineHeight = '1.2';

      mainDiv.style.fontSize = '10px';
      mainDiv.style.fontWeight = '700';
      mainDiv.style.wordBreak = 'break-word';
      mainDiv.textContent = mainLabel;

      subDiv.style.fontSize = '8px';
      subDiv.style.opacity = '0.8';
      subDiv.textContent = subLabel;

      textInnerEl.append(mainDiv, subDiv);
      if (dateLabel) {
        const dateDiv = document.createElement('div');
        dateDiv.style.fontSize = '7px';
        dateDiv.style.opacity = '0.7';
        dateDiv.textContent = dateLabel;
        textInnerEl.appendChild(dateDiv);
      }
    }

    if (logoImgEl) textBlockEl.appendChild(logoImgEl);
    textBlockEl.appendChild(textInnerEl);

    previewFrame.textContent = '';
    previewFrame.append(slotsOuter, textBlockEl);
  }

  function syncButtonGroup(selector, attr, activeValue) {
    document.querySelectorAll(selector).forEach((btn) => {
      const active = btn.dataset[attr] === String(activeValue);
      btn.classList.toggle('border-[#2E4365]', active);
      btn.classList.toggle('bg-[#FFF1C1]', active);
      btn.classList.toggle('font-bold', active);
      btn.classList.toggle('border-[#2E4365]/40', !active);
      btn.classList.toggle('bg-white', !active);
    });
  }

  function hydrateInputs() {
    if (elColorPicker) elColorPicker.value = state.bgColor;
    if (elColorName) elColorName.textContent = state.bgColorName;
    if (elTextMain) elTextMain.value = state.textMain;
    if (elTextSub) elTextSub.value = state.textSub;
    if (elTextDate) elTextDate.value = state.textDate;
    if (elNotes) elNotes.value = state.notes;
    if (elElements) elElements.value = state.elements;
    if (elOrnaments) elOrnaments.value = state.ornaments;
    if (elRefFilename && state.refFileName) elRefFilename.textContent = `File: ${state.refFileName}`;

    syncButtonGroup('[data-cf-format]', 'cfFormat', state.format);
    syncButtonGroup('[data-cf-orient]', 'cfOrient', state.orientation);
    syncButtonGroup('[data-cf-text-pos]', 'cfTextPos', state.textPos);
    syncButtonGroup('[data-cf-count]', 'cfCount', state.photoCount);
    syncButtonGroup('[data-cf-ratio]', 'cfRatio', state.ratio);
    syncButtonGroup('[data-cf-gap]', 'cfGap', state.gap);
    syncButtonGroup('[data-cf-radius]', 'cfRadius', state.radius);
    syncButtonGroup('[data-cf-style]', 'cfStyle', state.style);
    syncButtonGroup('[data-cf-font]', 'cfFont', state.font);
    syncButtonGroup('[data-cf-logo-pos]', 'cfLogoPos', state.logoPos);
    if (btnRemoveLogo) btnRemoveLogo.classList.toggle('hidden', !(state.logoDataUrl || state.logoUrl));
    if (elLogoStatus) {
      if (state.logoUrl) {
        elLogoStatus.textContent = 'Logo tersimpan di cloud ✓';
        elLogoStatus.classList.remove('hidden');
      } else {
        elLogoStatus.classList.add('hidden');
      }
    }
    syncRefPreview();
    syncPreviewModeToggle();
    renderLayoutOptions();
    renderPreview();
  }

  // Preview mode sliding toggle switch
  const modeSwitch = document.getElementById('preview-mode-switch');
  const modeThumb = document.getElementById('preview-mode-thumb');
  const modeLabels = document.querySelectorAll('[data-preview-mode]');

  function syncPreviewModeToggle() {
    const isWireframe = state.mode === 'wireframe';
    if (modeSwitch) {
      modeSwitch.setAttribute('aria-checked', String(isWireframe));
      modeSwitch.classList.toggle('bg-[#2E4365]', isWireframe);
      modeSwitch.classList.toggle('bg-[#FFF1C1]', !isWireframe);
    }
    if (modeThumb) {
      modeThumb.classList.toggle('translate-x-[20px]', isWireframe);
      modeThumb.classList.toggle('translate-x-0.5', !isWireframe);
    }
    modeLabels.forEach((btn) => {
      const active = btn.dataset.previewMode === state.mode;
      btn.classList.toggle('text-[#2E4365]', active);
      btn.classList.toggle('text-[#2E4365]/50', !active);
    });
  }

  if (modeSwitch) {
    modeSwitch.addEventListener('click', () => {
      state.mode = state.mode === 'wireframe' ? 'mockup' : 'wireframe';
      syncPreviewModeToggle();
      renderPreview();
    });
  }
  modeLabels.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mode = btn.dataset.previewMode;
      syncPreviewModeToggle();
      renderPreview();
    });
  });

  // Option groups
  document.querySelectorAll('[data-cf-format]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.format = btn.dataset.cfFormat;
      syncButtonGroup('[data-cf-format]', 'cfFormat', state.format);
      renderLayoutOptions();
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-orient]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.orientation = btn.dataset.cfOrient;
      syncButtonGroup('[data-cf-orient]', 'cfOrient', state.orientation);
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-text-pos]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.textPos = btn.dataset.cfTextPos;
      syncButtonGroup('[data-cf-text-pos]', 'cfTextPos', state.textPos);
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-count]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.photoCount = Number(btn.dataset.cfCount);
      syncButtonGroup('[data-cf-count]', 'cfCount', state.photoCount);
      renderLayoutOptions();
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-ratio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.ratio = btn.dataset.cfRatio;
      syncButtonGroup('[data-cf-ratio]', 'cfRatio', state.ratio);
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-gap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.gap = btn.dataset.cfGap;
      syncButtonGroup('[data-cf-gap]', 'cfGap', state.gap);
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-radius]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.radius = btn.dataset.cfRadius;
      syncButtonGroup('[data-cf-radius]', 'cfRadius', state.radius);
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.style = btn.dataset.cfStyle;
      syncButtonGroup('[data-cf-style]', 'cfStyle', state.style);
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-font]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.font = btn.dataset.cfFont;
      syncButtonGroup('[data-cf-font]', 'cfFont', state.font);
      renderPreview();
    });
  });
  document.querySelectorAll('[data-cf-logo-pos]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.logoPos = btn.dataset.cfLogoPos;
      syncButtonGroup('[data-cf-logo-pos]', 'cfLogoPos', state.logoPos);
      renderPreview();
    });
  });

  // Color swatches & custom color picker
  document.querySelectorAll('[data-cf-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.bgColor = btn.dataset.cfColor;
      state.bgColorName = btn.dataset.cfColorLabel;
      if (elColorPicker) elColorPicker.value = state.bgColor;
      if (elColorName) elColorName.textContent = state.bgColorName;
      document.querySelectorAll('[data-cf-color]').forEach((b) => b.classList.toggle('ring-2', b === btn));
      document.querySelectorAll('[data-cf-color]').forEach((b) => b.classList.toggle('ring-[#E87F00]', b === btn));
      renderPreview();
    });
  });
  if (elColorPicker) {
    elColorPicker.addEventListener('input', () => {
      state.bgColor = elColorPicker.value;
      state.bgColorName = elColorPicker.value.toUpperCase();
      if (elColorName) elColorName.textContent = state.bgColorName;
      renderPreview();
    });
  }

  // Text inputs
  [
    [elTextMain, 'textMain'],
    [elTextSub, 'textSub'],
    [elTextDate, 'textDate'],
    [elNotes, 'notes'],
    [elElements, 'elements'],
    [elOrnaments, 'ornaments'],
  ].forEach(([el, key]) => {
    if (!el) return;
    el.addEventListener('input', () => {
      state[key] = el.value;
      renderPreview();
    });
  });

  // Cloud upload & fixed top-center error toast helper (3s auto-dismiss, pause on hover, click to dismiss)
  const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
  const TOAST_AUTO_DISMISS_MS = 3000;
  const TOAST_RESUME_DISMISS_MS = 1200;
  let toastTimer = null;
  let toastRetriggerRaf = null;
  let toastHovered = false;

  function clearToastTimers() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (toastRetriggerRaf !== null) {
      cancelAnimationFrame(toastRetriggerRaf);
      toastRetriggerRaf = null;
    }
  }

  function hideCustomFrameError() {
    clearToastTimers();
    toastHovered = false;
    if (!elUploadToast) return;
    elUploadToast.classList.remove('is-visible', 'is-retrigger');
    elUploadToast.setAttribute('aria-hidden', 'true');
  }

  function scheduleToastDismiss(delayMs) {
    if (toastTimer) clearTimeout(toastTimer);
    if (toastHovered) return;
    toastTimer = setTimeout(() => {
      hideCustomFrameError();
    }, delayMs);
  }

  function showCustomFrameError(message) {
    if (!elUploadToast) return;
    clearToastTimers();

    const textTarget = elUploadToastMsg || elUploadToast;
    textTarget.textContent = String(message || 'Terjadi kesalahan.');

    const alreadyVisible = elUploadToast.classList.contains('is-visible');
    elUploadToast.setAttribute('aria-hidden', 'false');

    if (alreadyVisible) {
      elUploadToast.classList.add('is-retrigger');
      toastRetriggerRaf = requestAnimationFrame(() => {
        toastRetriggerRaf = requestAnimationFrame(() => {
          toastRetriggerRaf = null;
          elUploadToast.classList.remove('is-retrigger');
        });
      });
    } else {
      elUploadToast.classList.add('is-visible');
    }

    scheduleToastDismiss(TOAST_AUTO_DISMISS_MS);
  }

  if (elUploadToast) {
    elUploadToast.addEventListener('pointerenter', () => {
      toastHovered = true;
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
    });

    elUploadToast.addEventListener('pointerleave', () => {
      toastHovered = false;
      if (elUploadToast.classList.contains('is-visible')) {
        scheduleToastDismiss(TOAST_RESUME_DISMISS_MS);
      }
    });

    elUploadToast.addEventListener('click', () => {
      hideCustomFrameError();
    });
  }

  if (elUploadToastClose) {
    elUploadToastClose.addEventListener('click', (e) => {
      e.stopPropagation();
      hideCustomFrameError();
    });
  }

  async function uploadToCloud(file, kind) {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error('Ukuran file melebihi batas maksimal 5 MB.');
    }
    const baseUrl = window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.API_BASE_URL;
    if (!baseUrl) {
      throw new Error('Konfigurasi API tidak ditemukan.');
    }
    const formData = new FormData();
    formData.append('file', file);
    formData.append('kind', kind);

    const res = await fetch(`${baseUrl}/upload`, {
      method: 'POST',
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `Upload gagal (HTTP ${res.status}).`);
    }
    if (!data.url) {
      throw new Error('Server tidak mengembalikan URL file.');
    }
    return data.url;
  }

  // Logo & reference file uploads
  if (elLogoFile) {
    elLogoFile.addEventListener('change', async () => {
      const file = elLogoFile.files && elLogoFile.files[0];
      if (!file) return;

      if (file.size > MAX_UPLOAD_BYTES) {
        showCustomFrameError('Ukuran logo melebihi batas maksimal 5 MB.');
        elLogoFile.value = '';
        return;
      }

      hideCustomFrameError();

      const reader = new FileReader();
      reader.onload = () => {
        state.logoDataUrl = String(reader.result || '');
        if (btnRemoveLogo) btnRemoveLogo.classList.remove('hidden');
        renderPreview();
      };
      reader.readAsDataURL(file);

      if (elLogoStatus) {
        elLogoStatus.textContent = 'Mengunggah logo ke cloud...';
        elLogoStatus.classList.remove('hidden');
      }
      try {
        const cloudUrl = await uploadToCloud(file, 'logo');
        state.logoUrl = cloudUrl;
        if (elLogoStatus) {
          elLogoStatus.textContent = 'Logo terunggah ke cloud ✓';
          elLogoStatus.classList.remove('hidden');
        }
      } catch (err) {
        state.logoUrl = '';
        if (elLogoStatus) elLogoStatus.classList.add('hidden');
        showCustomFrameError(`Upload logo gagal: ${err.message}`);
      }
    });
  }
  if (btnRemoveLogo) {
    btnRemoveLogo.addEventListener('click', () => {
      state.logoDataUrl = '';
      state.logoUrl = '';
      if (elLogoFile) elLogoFile.value = '';
      btnRemoveLogo.classList.add('hidden');
      if (elLogoStatus) elLogoStatus.classList.add('hidden');
      hideCustomFrameError();
      renderPreview();
    });
  }
  function syncReferenceFileUrl() {
    const firstWithUrl = (state.refFiles || []).find((f) => f && f.url);
    state.referenceFileUrl = firstWithUrl ? firstWithUrl.url : '';
  }

  function syncRefPreview() {
    if (!elRefPreviewList) return;
    const files = Array.isArray(state.refFiles) ? state.refFiles : [];
    syncReferenceFileUrl();

    function isSafeImageSrc(src) {
      if (!src || typeof src !== 'string') return false;
      if (/^data:image\/(png|jpeg|webp);base64,/i.test(src)) return true;
      if (/^\/?assets\//i.test(src)) return true;
      try {
        const u = new URL(src, window.location.origin);
        if (u.protocol === 'https:' && u.hostname.endsWith('.public.blob.vercel-storage.com')) return true;
        if (
          window.PORTAPIC_CONFIG &&
          window.PORTAPIC_CONFIG.isLocal &&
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

    if (files.length === 0) {
      elRefPreviewList.classList.add('hidden');
      elRefPreviewList.textContent = '';
      if (elRefFilename) elRefFilename.textContent = 'PNG, JPG, WEBP, atau PDF — maks. 4 MB (opsional)';
      return;
    }

    elRefPreviewList.classList.remove('hidden');
    if (elRefFilename) elRefFilename.textContent = `${files.length} file dipilih — klik untuk tambah lagi`;
    elRefPreviewList.textContent = '';

    files.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-3 bg-[#FFF1C1]/60 border border-[#2E4365]/40 rounded-md p-2';

      const left = document.createElement('div');
      left.className = 'flex items-center gap-2.5 min-w-0';

      const previewSrc = item.dataUrl || (item.url && !item.url.toLowerCase().endsWith('.pdf') ? item.url : '');
      if (isSafeImageSrc(previewSrc)) {
        const img = document.createElement('img');
        img.src = previewSrc;
        img.alt = String(item.name || 'Referensi');
        img.className = 'w-12 h-12 object-cover rounded border border-[#2E4365] shrink-0 bg-white';
        left.appendChild(img);
      } else {
        const pdfBadge = document.createElement('span');
        pdfBadge.className = 'w-12 h-12 rounded border border-[#2E4365] bg-[#2E4365] text-[#FFF1C1] font-mono text-[10px] font-bold inline-flex items-center justify-center shrink-0';
        pdfBadge.textContent = 'PDF';
        left.appendChild(pdfBadge);
      }

      const meta = document.createElement('div');
      meta.className = 'min-w-0';
      const nameEl = document.createElement('span');
      nameEl.className = 'block font-mono text-[11px] text-[#2E4365] truncate';
      nameEl.textContent = String(item.name || 'File');
      meta.appendChild(nameEl);

      const statusEl = document.createElement('span');
      if (item.uploading) {
        statusEl.className = 'block font-mono text-[9px] text-[#E87F00]';
        statusEl.textContent = 'Mengunggah...';
      } else if (item.url) {
        statusEl.className = 'block font-mono text-[9px] text-[#2E4365]/75';
        statusEl.textContent = 'Tersimpan di cloud ✓';
      } else {
        statusEl.className = 'block font-mono text-[9px] text-[#970A12]';
        statusEl.textContent = 'Preview lokal';
      }
      meta.appendChild(statusEl);
      left.appendChild(meta);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'shrink-0 font-mono text-[10px] font-bold text-[#970A12] hover:underline cursor-pointer';
      removeBtn.textContent = 'Hapus';
      removeBtn.addEventListener('click', () => {
        state.refFiles.splice(idx, 1);
        syncRefPreview();
      });

      row.appendChild(left);
      row.appendChild(removeBtn);
      elRefPreviewList.appendChild(row);
    });
  }

  if (elRefFile) {
    elRefFile.addEventListener('change', async () => {
      const picked = Array.from(elRefFile.files || []);
      if (!picked.length) return;
      if (!Array.isArray(state.refFiles)) state.refFiles = [];

      for (const file of picked) {
        if (file.size > MAX_UPLOAD_BYTES) {
          showCustomFrameError(`"${file.name}" melebihi batas maksimal 5 MB.`);
          continue;
        }
        hideCustomFrameError();
        const entry = { name: file.name, dataUrl: '', url: '', uploading: true };
        state.refFiles.push(entry);
        syncRefPreview();

        if (file.type && file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = () => {
            entry.dataUrl = String(reader.result || '');
            syncRefPreview();
          };
          reader.readAsDataURL(file);
        }

        if (elRefStatus) {
          elRefStatus.textContent = `Mengunggah ${file.name}...`;
          elRefStatus.classList.remove('hidden');
        }
        try {
          entry.url = await uploadToCloud(file, 'reference');
          entry.uploading = false;
          syncRefPreview();
        } catch (err) {
          entry.uploading = false;
          syncRefPreview();
          showCustomFrameError(`Upload "${file.name}" gagal: ${err.message}`);
        }
      }

      if (elRefStatus) elRefStatus.classList.add('hidden');
      elRefFile.value = '';
    });
  }

  // Reset desain
  const resetBtn = document.getElementById('btn-reset-frame');
  const resetIcon = document.getElementById('reset-frame-icon');
  if (resetBtn) {
    let resetSpinDeg = 0;
    resetBtn.addEventListener('click', () => {
      if (resetIcon) {
        resetSpinDeg += 360;
        resetIcon.style.transition = 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)';
        resetIcon.style.transform = `rotate(${resetSpinDeg}deg)`;
      }
      state = { ...DEFAULT_STATE };
      if (elLogoFile) elLogoFile.value = '';
      if (elRefFile) elRefFile.value = '';
      if (elRefFilename) elRefFilename.textContent = 'PNG, JPG, atau PDF (opsional)';
      hideCustomFrameError();
      hydrateInputs();
    });
  }

  // Save Custom Frame -> redirect back to booking.html
  const saveBtn = document.getElementById('btn-save-custom-frame');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      hideCustomFrameError();
      const formatLabel = state.format === '2R' ? 'Strip 2×6' : 'Postcard 4×6';
      const orientLabel = state.orientation === 'portrait' ? 'Portrait' : 'Landscape';
      const summary = `${formatLabel} • ${orientLabel} • ${state.photoCount} Foto • ${state.bgColorName}`;

      const compactRefFiles = (state.refFiles || []).map((f) => ({
        name: f.name,
        url: f.url || '',
        dataUrl: f.url ? '' : f.dataUrl || '',
      }));
      syncReferenceFileUrl();

      const payload = {
        ...state,
        logoDataUrl: state.logoUrl ? '' : state.logoDataUrl,
        refFiles: compactRefFiles,
        summary,
      };
      try {
        const serialized = JSON.stringify(payload);
        sessionStorage.setItem('portapic_custom_frame', serialized);
        localStorage.setItem('portapic_custom_frame', serialized);
      } catch (_) {
        // Ignore storage quota errors
      }
      if (window.PORTAPIC_TRANSITION && window.PORTAPIC_TRANSITION.go) {
        window.PORTAPIC_TRANSITION.go('/booking?customFrame=saved');
      } else {
        const resolve = window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.resolveUrl;
        window.location.href = resolve ? resolve('/booking?customFrame=saved') : '/booking?customFrame=saved';
      }
    });
  }

  // Re-fit adaptive preview when stage resizes
  if (typeof ResizeObserver !== 'undefined' && previewFrame.parentElement) {
    const ro = new ResizeObserver(() => renderPreview());
    ro.observe(previewFrame.parentElement);
  } else {
    window.addEventListener('resize', renderPreview);
  }

  hydrateInputs();
}
