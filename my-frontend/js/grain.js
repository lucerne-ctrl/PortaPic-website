// Top-layer 10fps animated dot-grain texture (pre-baked tiles + visibility idling)
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('grain-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TILE = 128;
  const FRAME_COUNT = 6;
  const FRAME_INTERVAL = 1000 / 10;

  // Pre-generate 6 grain pattern tiles once to avoid per-frame pixel allocation
  const patterns = [];
  for (let f = 0; f < FRAME_COUNT; f += 1) {
    const tile = document.createElement('canvas');
    tile.width = TILE;
    tile.height = TILE;
    const tctx = tile.getContext('2d');
    const imgData = tctx.createImageData(TILE, TILE);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 8;
    }
    tctx.putImageData(imgData, 0, 0);
    patterns.push(ctx.createPattern(tile, 'repeat'));
  }

  let frameIndex = 0;
  let lastFrame = 0;
  let rafId = null;

  function drawFrame() {
    const pattern = patterns[frameIndex];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    drawFrame();
  }
  resize();
  window.addEventListener('resize', resize);

  if (prefersReducedMotion) return;

  function loop(now) {
    if (document.hidden) {
      rafId = null;
      return;
    }
    if (now - lastFrame >= FRAME_INTERVAL) {
      lastFrame = now;
      frameIndex = (frameIndex + 1) % FRAME_COUNT;
      drawFrame();
    }
    rafId = requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (!rafId) {
      rafId = requestAnimationFrame(loop);
    }
  });

  rafId = requestAnimationFrame(loop);
});
