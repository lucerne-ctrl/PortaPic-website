// Top-layer 10fps animated dot-grain texture (matches homepage)
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('grain-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const TILE = 128;
  const tile = document.createElement('canvas');
  tile.width = TILE;
  tile.height = TILE;
  const tctx = tile.getContext('2d');
  const imgData = tctx.createImageData(TILE, TILE);
  const data = imgData.data;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  let lastFrame = 0;
  function drawGrain(now) {
    requestAnimationFrame(drawGrain);
    if (now - lastFrame < 100) return; // ~10fps tactile film grain
    lastFrame = now;

    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 8;
    }
    tctx.putImageData(imgData, 0, 0);

    const pattern = ctx.createPattern(tile, 'repeat');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(drawGrain);
});
