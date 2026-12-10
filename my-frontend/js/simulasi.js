// PortaPic Photo Booth Simulation Page — 3-Shot Visual Sequence

document.addEventListener('DOMContentLoaded', () => {
  initPhotoboothSimulation();
});

function initPhotoboothSimulation() {
  const stageContent = document.getElementById('sim-stage-content');
  const flashEl = document.getElementById('sim-flash');
  const startBtn = document.getElementById('btn-start-sim');
  const resetBtn = document.getElementById('btn-reset-sim');
  const bookingLink = document.getElementById('btn-sim-booking');
  const activeFrameLabel = document.getElementById('sim-active-frame-label');
  const frameBtns = Array.from(document.querySelectorAll('[data-sim-frame]'));

  if (!stageContent) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const FRAMES = {
    'Frame 01': {
      bg: '#FFF1C1',
      text: '#2E4365',
      border: '#2E4365',
      subtitle: 'Classic Cream Strip',
      photos: [
        'assets/images/Apophysis.webp',
        'assets/images/Wonderia.webp',
        'assets/images/Digifest.webp',
      ],
    },
    'Frame 02': {
      bg: '#2E4365',
      text: '#FFF1C1',
      border: '#2E4365',
      subtitle: 'Deep Blue Retro',
      photos: [
        'assets/images/Craft-Fest.webp',
        'assets/images/Dentastic.webp',
        'assets/images/Olimpiade.webp',
      ],
    },
    'Frame 03': {
      bg: '#970A12',
      text: '#FFF1C1',
      border: '#2E4365',
      subtitle: 'Bold Red Edition',
      photos: [
        'assets/images/Gignovus.webp',
        'assets/images/M-Awards.webp',
        'assets/images/SPECTRA-2.0.webp',
      ],
    },
    'Frame 04': {
      bg: '#1A1A1A',
      text: '#FFF1C1',
      border: '#2E4365',
      subtitle: 'Midnight Mono',
      photos: [
        'assets/images/Mapres-Psikologi.webp',
        'assets/images/Apophysis.webp',
        'assets/images/Craft-Fest.webp',
      ],
    },
    'Frame 05': {
      bg: '#EBBA5E',
      text: '#2E4365',
      border: '#2E4365',
      subtitle: 'Warm Amber Pop',
      photos: [
        'assets/images/Wonderia.webp',
        'assets/images/Olimpiade.webp',
        'assets/images/Dentastic.webp',
      ],
    },
  };

  let activeFrame = 'Frame 01';
  let isRunning = false;
  let runToken = 0;

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function syncFrameUI() {
    frameBtns.forEach((btn) => {
      const selected = btn.dataset.simFrame === activeFrame;
      btn.setAttribute('aria-selected', String(selected));
      btn.classList.toggle('bg-[#FFF1C1]', selected);
      btn.classList.toggle('font-bold', selected);
      btn.classList.toggle('shadow-[2px_2px_0px_#2E4365]', selected);
      btn.classList.toggle('bg-[#FFFBEF]/80', !selected);
    });
    if (activeFrameLabel) activeFrameLabel.textContent = activeFrame;
    if (bookingLink) {
      bookingLink.href = `/booking?frame=${encodeURIComponent(activeFrame)}`;
    }
    try {
      sessionStorage.setItem('portapic_sim_frame', activeFrame);
    } catch (_) {
      // Ignore storage errors
    }
  }

  function renderIdleState() {
    const cfg = FRAMES[activeFrame] || FRAMES['Frame 01'];
    stageContent.innerHTML = `
      <div class="flex flex-col items-center gap-4">
        <div class="w-36 sm:w-40 p-2.5 pb-3 border-2 rounded-sm shadow-[4px_4px_0px_#2E4365]" style="background:${cfg.bg}; border-color:${cfg.border}; color:${cfg.text};">
          <div class="space-y-1.5">
            ${cfg.photos
              .map(
                (_, idx) => `
              <div class="aspect-[4/3] w-full rounded-[2px] border border-dashed flex items-center justify-center font-mono text-[10px] opacity-75" style="border-color:${cfg.text};">
                Shot ${idx + 1}
              </div>`
              )
              .join('')}
          </div>
          <div class="mt-2 pt-1.5 flex items-center justify-between text-[9px] font-mono" style="border-top:1px solid ${cfg.text}33;">
            <span class="font-bold">PORTA PIC</span>
            <span class="opacity-80">${activeFrame}</span>
          </div>
        </div>
        <p class="font-mono text-xs text-[#2E4365]/80">
          Siap simulasi dengan <strong>${activeFrame}</strong> (${cfg.subtitle}). Tekan <strong>Start Simulation</strong>.
        </p>
      </div>
    `;
  }

  function renderCountdown(shotIdx, countNum) {
    stageContent.innerHTML = `
      <div class="flex flex-col items-center gap-3">
        <span class="inline-block px-3 py-1 rounded-full bg-[#FFF1C1] border-2 border-[#2E4365] font-mono text-xs font-bold text-[#2E4365]">
          Shot ${shotIdx + 1}/3
        </span>
        <div class="font-display font-black text-7xl md:text-8xl text-[#E87F00] [text-shadow:4px_4px_0px_#2E4365] leading-none">
          ${countNum}
        </div>
        <p class="font-mono text-xs text-[#2E4365]/80">Siapkan pose terbaikmu...</p>
      </div>
    `;
  }

  async function triggerFlash() {
    if (!flashEl || prefersReducedMotion) return;
    flashEl.classList.remove('opacity-0');
    flashEl.classList.add('opacity-95');
    await sleep(140);
    flashEl.classList.remove('opacity-95');
    flashEl.classList.add('opacity-0');
  }

  function renderFinishedStrip() {
    const cfg = FRAMES[activeFrame] || FRAMES['Frame 01'];
    stageContent.innerHTML = `
      <div class="flex flex-col items-center gap-3 sim-strip-reveal">
        <div class="w-40 sm:w-44 p-2.5 pb-3.5 border-2 rounded-sm shadow-[6px_6px_0px_#2E4365]" style="background:${cfg.bg}; border-color:${cfg.border}; color:${cfg.text};">
          <div class="space-y-1.5">
            ${cfg.photos
              .map(
                (src, idx) => `
              <div class="aspect-[4/3] w-full overflow-hidden rounded-[2px] bg-[#2E4365]/10">
                <img src="${src}" alt="Hasil simulasi foto ${idx + 1}" class="w-full h-full object-cover block" />
              </div>`
              )
              .join('')}
          </div>
          <div class="mt-2.5 pt-1.5 flex items-center justify-between font-mono text-[9px]" style="border-top:1px solid ${cfg.text}33;">
            <span class="font-bold">PORTA PIC</span>
            <span class="opacity-85">${activeFrame}</span>
          </div>
        </div>
        <p class="font-mono text-xs text-[#2E4365]">
          Simulasi selesai! Contoh strip <strong>${activeFrame}</strong> siap untuk acaramu.
        </p>
      </div>
    `;
  }

  async function runSimulation() {
    if (isRunning) return;
    isRunning = true;
    const myToken = ++runToken;
    if (startBtn) startBtn.disabled = true;

    if (prefersReducedMotion) {
      renderFinishedStrip();
      isRunning = false;
      if (startBtn) startBtn.disabled = false;
      return;
    }

    for (let shot = 0; shot < 3; shot += 1) {
      for (let c = 3; c >= 1; c -= 1) {
        if (myToken !== runToken) return;
        renderCountdown(shot, c);
        await sleep(550);
      }
      if (myToken !== runToken) return;
      await triggerFlash();
      await sleep(180);
    }

    if (myToken !== runToken) return;
    renderFinishedStrip();
    isRunning = false;
    if (startBtn) startBtn.disabled = false;
  }

  function resetSimulation() {
    runToken += 1;
    isRunning = false;
    if (startBtn) startBtn.disabled = false;
    renderIdleState();
  }

  frameBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFrame = btn.dataset.simFrame;
      syncFrameUI();
      if (!isRunning) renderIdleState();
    });
  });

  if (startBtn) startBtn.addEventListener('click', runSimulation);
  if (resetBtn) resetBtn.addEventListener('click', resetSimulation);

  syncFrameUI();
  renderIdleState();
}
