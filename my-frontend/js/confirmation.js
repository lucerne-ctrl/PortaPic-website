// PortaPic Booking Confirmation Page Logic

document.addEventListener('DOMContentLoaded', () => {
  initConfirmationBackground();
  initTopGrainOverlay();
  initConfirmationPage();
});

function initConfirmationPage() {
  const WA_NUMBER = '6282233094437';
  const MONTHS_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  let record = null;
  try {
    const raw =
      sessionStorage.getItem('portapic_last_booking') ||
      localStorage.getItem('portapic_last_booking');
    if (raw) record = JSON.parse(raw);
  } catch (_) {
    record = null;
  }

  function formatLongDate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '-';
    const [y, m, d] = dateStr.split('-').map(Number);
    return `${d} ${MONTHS_ID[m - 1]} ${y}`;
  }

  function formatIdr(amount) {
    return `Rp${Number(amount || 0).toLocaleString('id-ID')}`;
  }

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  if (!record) return;

  const dateText = formatLongDate(record.eventDate);
  const timeText = record.startTime && record.endTime ? ` (${record.startTime}–${record.endTime})` : '';
  const serviceLabel =
    record.businessModel === 'profit_sharing'
      ? 'Partnership / Sharing Profit'
      : 'Paket Berbayar';
  const priceLabel =
    record.businessModel === 'profit_sharing'
      ? 'Bagi Hasil (Rp0)'
      : formatIdr(record.packagePrice);

  const bookingCode = record.booking_code || record.bookingCode || 'PP-PENDING';
  setText('conf-code', bookingCode);
  setText('conf-name', record.fullName || '-');
  setText('conf-event', record.eventName || '-');
  setText('conf-datetime', `${dateText}${timeText}`);
  setText('conf-service', serviceLabel);
  setText('conf-custom', record.customFrameNote || 'Belum ada custom frame');
  setText('conf-pkg-name', record.packageName || (record.businessModel === 'profit_sharing' ? 'Zero Cost Collaboration' : '-'));
  setText('conf-pkg-desc', record.packageDesc || '');
  setText('conf-frames', record.selectedFrames && record.selectedFrames.length ? record.selectedFrames.join('   ') : '');
  setText('conf-price', priceLabel);

  // Build pre-filled WhatsApp handoff link
  const waBtn = document.getElementById('conf-wa-btn');
  if (waBtn) {
    const formatWibTime = (t) => String(t || '').replace(':', '.');
    const waTimeText =
      record.startTime && record.endTime
        ? `${formatWibTime(record.startTime)} – ${formatWibTime(record.endTime)} WIB`
        : '-';

    const lines = [
      'Halo tim Porta Pic! 👋📸',
      'Saya baru saja mengajukan booking photobooth untuk acara kami. Berikut detail reservasinya:',
      '',
      `🎟️ Kode Booking: ${bookingCode}`,
      `👤 Nama Pemesan: ${record.fullName || '-'}`,
      `✨ Nama Acara: ${record.eventName || '-'}`,
      '',
      `🗓️ Tanggal: ${dateText}`,
      `⏰ Waktu: ${waTimeText}`,
      `📍 Lokasi: ${record.locationName || '-'}`,
      '',
      '📦 Detail Paket:',
      `• Layanan: ${serviceLabel}`,
      `• Pilihan Paket: ${record.packageName || 'Zero Cost Collaboration'} (${priceLabel})`,
      record.selectedFrames && record.selectedFrames.length
        ? `• Template Frame: ${record.selectedFrames.join(', ')}`
        : null,
      record.customFrameNote ? `• Custom Frame: ${record.customFrameNote}` : null,
      '',
      'Mohon bantuannya untuk konfirmasi ketersediaan jadwal serta info langkah selanjutnya (seperti pembayaran DP atau pengiriman desain frame) ya. Terima kasih! 🙏✨',
    ].filter((line) => line !== null);

    waBtn.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
  }
}

function initConfirmationBackground() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas || typeof window.THREE === 'undefined') return;

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new window.THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (_) {
    return;
  }

  const THREE = window.THREE;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uColorTop: { value: new THREE.Color('#8A3B08') },
    uColorBottom: { value: new THREE.Color('#FFF1C1') },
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

    uniform vec3 uColorTop;
    uniform vec3 uColorBottom;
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
      for (int i = 0; i < 4; i++) {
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

      float x = aspectUv.x;
      float drift = uTime * 0.35;

      // Pure C-infinity smooth liquid wave at mid-screen (same technique as homepage)
      float w1 = sin(x * 2.6 + drift) * 0.055;
      float w2 = sin(x * 5.2 - drift * 0.8 + 1.1) * 0.026;
      float w3 = cos(x * 8.4 + drift * 0.5 + 2.4) * 0.012;
      float edge = 0.48;
      float dist = (vUv.y + w1 + w2 + w3) - edge;

      // 10 smooth parabolic, vertically elongating lava-lamp metaball bubbles (zero wrap jump)
      for (int i = 0; i < 10; i++) {
        float fi = float(i);
        float speed = 0.065 + mod(fi, 4.0) * 0.018;
        float cycle = fract(uTime * speed + fi * 0.137);
        float t = cycle * 2.0 - 1.0;                   // -1 -> 0 (peak) -> +1
        float parabola = 1.0 - t * t;                  // smooth parabolic arc 0 -> 1 -> 0
        float envelope = sin(cycle * 3.14159265);      // 0 at entry/exit, 1 at peak (zero pop)
        float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;

        // Smooth periodic horizontal sway (matches at cycle=0 and cycle=1 -> zero teleport)
        float bx = (0.07 + fi * 0.095 + sin(cycle * 6.2831853 + fi) * 0.025) * aspect;
        float by = edge + dir * (parabola * 0.30 - 0.05);

        // Volume-preserving vertical elongation
        float stretch = 1.0 + abs(t) * 0.65;
        vec2 rel = aspectUv - vec2(bx, by);
        rel.y /= stretch;
        rel.x *= sqrt(stretch);

        float radius = (0.024 + mod(fi, 3.0) * 0.012) * smoothstep(0.0, 0.25, envelope);
        float dBubble = length(rel) - radius;
        float k = 0.055 * smoothstep(0.0, 0.25, envelope);

        if (dir > 0.0) {
          // Cream bubble rising into chocolate
          dist = smin(dist, dBubble, k);
        } else {
          // Chocolate bubble dipping into cream
          dist = -smin(-dist, dBubble, k);
        }
      }

      float bleed = smoothstep(0.003, -0.003, dist);
      vec3 col = mix(uColorTop, uColorBottom, bleed);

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

  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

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

  const clock = new THREE.Clock();
  let bgRafId = null;

  function renderBg() {
    if (document.hidden) {
      bgRafId = null;
      return;
    }
    syncCanvasSize();
    uniforms.uTime.value = prefersReducedMotion ? 0.0 : clock.getElapsedTime();
    renderer.render(scene, camera);
    if (!prefersReducedMotion) {
      bgRafId = requestAnimationFrame(renderBg);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (bgRafId) {
        cancelAnimationFrame(bgRafId);
        bgRafId = null;
      }
    } else if (!bgRafId && !prefersReducedMotion) {
      bgRafId = requestAnimationFrame(renderBg);
    }
  });

  renderBg();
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
  const FRAME_INTERVAL = 1000 / 10;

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
      data[i + 3] = Math.floor(Math.random() * 10);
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
