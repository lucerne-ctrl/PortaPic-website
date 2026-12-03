// Concept 3 Upgraded: Dynamic Y2K Soda-Label Wave, Reactive Fizz Physics & Floating Empty Photobooth Frames
(function () {
  const loader = document.getElementById('home-fizz-loader');
  const canvas = document.getElementById('home-fizz-canvas');
  const sticker = document.getElementById('home-fizz-sticker');
  const labelEl = document.getElementById('home-fizz-label');
  const barEl = document.getElementById('home-fizz-bar');

  if (!loader || !canvas) return;

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) {
    loader.remove();
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    loader.remove();
    return;
  }

  // Prevent scrolling while intro is active without toggling html/body overflow (preserves sticky header)
  const preventScroll = (e) => e.preventDefault();
  window.addEventListener('wheel', preventScroll, { passive: false });
  window.addEventListener('touchmove', preventScroll, { passive: false });

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Session-aware duration: 3000ms on first visit, 350ms on same-tab return
  let seen = false;
  try {
    seen = sessionStorage.getItem('pp_home_intro_seen') === '1';
    sessionStorage.setItem('pp_home_intro_seen', '1');
  } catch (_) {
    // Ignore storage errors
  }

  const duration = seen ? 350 : 3000;
  const startTime = performance.now();

  // Floating empty photobooth frames suspended inside the rising liquid
  const floatingFrames = [
    { xRatio: 0.17, depthOffset: 115, scale: 0.88, baseRot: -12, slots: 3, type: 'strip', phase: 0.4, speed: 1.15 },
    { xRatio: 0.37, depthOffset: 220, scale: 0.96, baseRot: 8, slots: 1, type: '2r', phase: 1.9, speed: 0.9 },
    { xRatio: 0.72, depthOffset: 135, scale: 0.82, baseRot: 11, slots: 4, type: 'strip', phase: 3.1, speed: 1.05 },
    { xRatio: 0.86, depthOffset: 255, scale: 1.02, baseRot: -9, slots: 1, type: '2r', phase: 4.6, speed: 0.85 },
  ];

  // Shifting bottom nucleation points
  const nucleationPoints = Array.from({ length: 7 }, (_, i) => ({
    xRatio: (i + 0.5) / 7,
    phase: i * 1.13,
  }));

  // Dynamic particle pools
  const bubbles = [];
  const ripples = [];
  const droplets = [];
  const waveDisturbances = [];

  function spawnBubble(x, y, boost = 1, forceStar = false) {
    if (bubbles.length > 130) return;
    const isStar = forceStar || Math.random() < 0.14;
    bubbles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 0.9 * boost,
      vy: -(1.3 + Math.random() * 2.2) * boost,
      ay: -(0.035 + Math.random() * 0.055),
      r: isStar ? 5 + Math.random() * 4.5 : 2.2 + Math.random() * 5.8,
      isStar,
      fill: Math.random() > 0.42 ? '#FFF1C1' : '#E87F00',
      wobbleFreq: 3.5 + Math.random() * 4.5,
      wobbleAmp: 0.35 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
      life: 1,
    });
  }

  function spawnSurfacePop(x, y) {
    if (ripples.length < 36) {
      ripples.push({ x, y, r: 2, maxR: 12 + Math.random() * 10, alpha: 0.85 });
    }
    const count = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i += 1) {
      if (droplets.length > 60) break;
      const angle = -Math.PI * (0.15 + Math.random() * 0.7);
      const speed = 1.6 + Math.random() * 2.4;
      droplets.push({
        x,
        y: y - 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.5 + Math.random() * 2,
        fill: Math.random() > 0.5 ? '#FFF1C1' : '#E87F00',
        alpha: 1,
      });
    }
  }

  // Interactive cursor / touch stirring
  let lastPointerSpawn = 0;
  function onPointerMove(e) {
    const now = performance.now();
    const px = e.clientX;
    const py = e.clientY;
    if (now - lastPointerSpawn < 32) return;
    lastPointerSpawn = now;

    waveDisturbances.push({ x: px, amp: 12, born: now });
    if (waveDisturbances.length > 8) waveDisturbances.shift();

    for (let i = 0; i < 3; i += 1) {
      spawnBubble(
        px + (Math.random() - 0.5) * 26,
        py + (Math.random() - 0.5) * 20,
        1.35,
        i === 0
      );
    }
  }
  loader.addEventListener('pointermove', onPointerMove);

  function waveY(x, baseY, t, amp1, amp2, freq1, freq2, phaseShift, now) {
    let y =
      baseY +
      Math.sin(x * freq1 + t * 3.4 + phaseShift) * amp1 +
      Math.cos(x * freq2 - t * 2.3 + phaseShift * 1.4) * amp2;

    for (let i = 0; i < waveDisturbances.length; i += 1) {
      const d = waveDisturbances[i];
      const age = (now - d.born) * 0.001;
      const decay = Math.exp(-age * 2.8);
      const dist = Math.abs(x - d.x);
      if (dist < 180 && decay > 0.02) {
        y += Math.sin(dist * 0.055 - age * 14) * d.amp * decay * (1 - dist / 180);
      }
    }
    return y;
  }

  function drawFourPointStar(cx, cy, outerR, fill, stroke, alpha = 1) {
    const innerR = outerR * 0.34;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / 4;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.1;
    ctx.stroke();
    ctx.restore();
  }

  function buildWavePath(baseY, t, amp1, amp2, freq1, freq2, phaseShift, now, bottomBaseY = null) {
    const step = Math.max(10, Math.floor(width / 64));
    ctx.beginPath();
    if (bottomBaseY === null) {
      ctx.moveTo(0, height + 24);
      for (let x = 0; x <= width + step; x += step) {
        const clampedX = Math.min(x, width);
        const y = waveY(clampedX, baseY, t, amp1, amp2, freq1, freq2, phaseShift, now);
        ctx.lineTo(clampedX, y);
      }
      ctx.lineTo(width, height + 24);
    } else {
      // Gravity-defying liquid sheet: top crest at baseY, undulating hanging bottom edge at bottomBaseY
      for (let x = 0; x <= width + step; x += step) {
        const clampedX = Math.min(x, width);
        const yTop = waveY(clampedX, baseY, t, amp1, amp2, freq1, freq2, phaseShift, now);
        if (x === 0) ctx.moveTo(clampedX, yTop);
        else ctx.lineTo(clampedX, yTop);
      }
      for (let x = width; x >= -step; x -= step) {
        const clampedX = Math.max(0, x);
        // Hanging gravity-defying drips/lobes along the bottom edge
        const drip =
          Math.sin(clampedX * 0.012 + t * 4.2 + phaseShift) * 24 +
          Math.cos(clampedX * 0.025 - t * 3.1 + phaseShift * 1.7) * 14 +
          Math.pow(Math.max(0, Math.sin(clampedX * 0.019 + t * 2.1)), 3) * 22;
        ctx.lineTo(clampedX, bottomBaseY + drip);
      }
    }
    ctx.closePath();
  }

  function strokeBottomEdge(bottomBaseY, t, phaseShift, strokeStyle) {
    const step = Math.max(10, Math.floor(width / 64));
    ctx.beginPath();
    for (let x = 0; x <= width + step; x += step) {
      const clampedX = Math.min(x, width);
      const drip =
        Math.sin(clampedX * 0.012 + t * 4.2 + phaseShift) * 24 +
        Math.cos(clampedX * 0.025 - t * 3.1 + phaseShift * 1.7) * 14 +
        Math.pow(Math.max(0, Math.sin(clampedX * 0.019 + t * 2.1)), 3) * 22;
      const y = bottomBaseY + drip;
      if (x === 0) ctx.moveTo(clampedX, y);
      else ctx.lineTo(clampedX, y);
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  function strokeWaveCrest(baseY, t, amp1, amp2, freq1, freq2, phaseShift, now, strokeStyle) {
    const step = Math.max(10, Math.floor(width / 64));
    ctx.beginPath();
    for (let x = 0; x <= width + step; x += step) {
      const clampedX = Math.min(x, width);
      const y = waveY(clampedX, baseY, t, amp1, amp2, freq1, freq2, phaseShift, now);
      if (x === 0) ctx.moveTo(clampedX, y);
      else ctx.lineTo(clampedX, y);
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  // Draw an empty retro photobooth frame with genuine cutout windows (evenodd)
  function drawEmptyPhotoboothFrame(fx, fy, scale, rotDeg, type, slots) {
    const cardW = type === '2r' ? 84 : 66;
    const cardH = type === '2r' ? 116 : slots === 4 ? 176 : 146;
    const pad = 7;
    const footerH = 18;
    const gap = 5;

    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate((rotDeg * Math.PI) / 180);
    ctx.scale(scale, scale);

    // Subtle submerged shadow
    ctx.fillStyle = 'rgba(46, 67, 101, 0.28)';
    ctx.fillRect(-cardW / 2 + 4, -cardH / 2 + 4, cardW, cardH);

    // Card body with transparent cutout windows via evenodd fill rule
    const innerW = cardW - pad * 2;
    const innerH = cardH - pad * 2 - footerH;
    const slotH = (innerH - gap * (slots - 1)) / slots;

    ctx.beginPath();
    ctx.rect(-cardW / 2, -cardH / 2, cardW, cardH);
    for (let s = 0; s < slots; s += 1) {
      const sy = -cardH / 2 + pad + s * (slotH + gap);
      ctx.rect(-innerW / 2, sy, innerW, slotH);
    }
    ctx.fillStyle = '#FFF1C1';
    ctx.fill('evenodd');

    // Bold Deep Blue outer border
    ctx.strokeStyle = '#2E4365';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);

    // Crisp inner outlines around each cutout photo window
    ctx.lineWidth = 1.6;
    for (let s = 0; s < slots; s += 1) {
      const sy = -cardH / 2 + pad + s * (slotH + gap);
      ctx.strokeRect(-innerW / 2, sy, innerW, slotH);
    }

    // Tiny "PORTA PIC" stamp on bottom border
    ctx.fillStyle = '#2E4365';
    ctx.font = '700 8px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PORTA PIC', 0, cardH / 2 - footerH / 2 - 1);

    ctx.restore();
  }

  let prevEased = 0;
  let exitStartTime = null;
  const exitDuration = seen ? 320 : 900;
  let finished = false;
  let rafId = null;
  const progressWrap = labelEl ? labelEl.parentElement : null;

  function renderFrame(now) {
    if (finished) return;
    const elapsed = now - startTime;
    const rawP = Math.min(1, elapsed / duration);
    const eased =
      rawP < 0.5
        ? 4 * rawP * rawP * rawP
        : 1 - Math.pow(-2 * rawP + 2, 3) / 2;
    const fillVelocity = Math.max(0, (eased - prevEased) * 60);
    prevEased = eased;

    const pct = Math.round(eased * 100);
    const t = elapsed * 0.001;

    // Start upward gravity-defying exit once fill hits 100%
    let isExiting = false;
    let exitEased = 0;
    if (rawP >= 1) {
      if (exitStartTime === null) {
        exitStartTime = now;
        // Make cream backdrop transparent so the homepage is revealed underneath as liquid lifts
        loader.style.background = 'transparent';
        loader.style.pointerEvents = 'none';
        if (sticker) {
          sticker.style.transition = 'opacity 220ms ease';
          sticker.style.opacity = '0';
        }
        if (progressWrap) {
          progressWrap.style.transition = 'opacity 220ms ease';
          progressWrap.style.opacity = '0';
        }
      }
      isExiting = true;
      const exitRaw = Math.min(1, (now - exitStartTime) / exitDuration);
      exitEased =
        exitRaw < 0.5
          ? 4 * exitRaw * exitRaw * exitRaw
          : 1 - Math.pow(-2 * exitRaw + 2, 3) / 2;
    }

    // Clean expired wave disturbances
    while (waveDisturbances.length && now - waveDisturbances[0].born > 1400) {
      waveDisturbances.shift();
    }

    ctx.clearRect(0, 0, width, height);

    const primaryBaseY = isExiting ? -80 : height + 36 - eased * (height + 72);
    const secondaryBaseY = primaryBaseY - 18;
    const bottomBaseY = isExiting ? height + 50 - exitEased * (height + 140) : null;
    const secondaryBottomY = isExiting ? bottomBaseY + 22 : null;

    // Faint retro halftone dots along upper wave crest (only during fill)
    if (!isExiting) {
      ctx.fillStyle = 'rgba(46, 67, 101, 0.13)';
      for (let hx = 14; hx < width; hx += 22) {
        const crest = waveY(hx, secondaryBaseY, t, 14, 7, 0.009, 0.017, 1.2, now);
        for (let row = 1; row <= 3; row += 1) {
          const dotY = crest - row * 18;
          const dotR = Math.max(1.1, 3.2 - row * 0.75);
          ctx.beginPath();
          ctx.arc(hx + (row % 2) * 11, dotY, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Secondary glossy Deep Blue ribbon wave (trails underneath as liquid lifts up)
    buildWavePath(secondaryBaseY, t, 15, 7, 0.0085, 0.016, 1.2, now, secondaryBottomY);
    ctx.fillStyle = '#2E4365';
    ctx.fill();
    if (!isExiting) {
      strokeWaveCrest(secondaryBaseY, t, 15, 7, 0.0085, 0.016, 1.2, now, '#2E4365');
    } else {
      strokeBottomEdge(secondaryBottomY, t, 1.2, '#2E4365');
    }

    // Primary Burnt Orange carbonated wave
    buildWavePath(primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now, bottomBaseY);
    ctx.fillStyle = '#E87F00';
    ctx.fill();

    // Draw submerged empty photobooth frames only on first visit (!seen)
    const frameCoords = [];
    if (!seen) {
      ctx.save();
      buildWavePath(primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now, bottomBaseY);
      ctx.clip();

      const frameLiftOffset = isExiting ? -exitEased * (height + 120) : 0;
      for (let i = 0; i < floatingFrames.length; i += 1) {
        const f = floatingFrames[i];
        const fx = width * f.xRatio + Math.sin(t * f.speed + f.phase) * 10;
        const fy =
          (isExiting ? -36 : primaryBaseY) +
          f.depthOffset +
          frameLiftOffset +
          Math.cos(t * (f.speed * 1.1) + f.phase) * 9;
        const rot = f.baseRot + Math.sin(t * 1.3 + f.phase) * 3.5;
        frameCoords.push({ x: fx, y: fy });
        drawEmptyPhotoboothFrame(fx, fy, f.scale, rot, f.type, f.slots);
      }
      ctx.restore();
    }

    // Crisp Deep Blue outline on top crest (fill) or hanging bottom edge (exit)
    if (!isExiting) {
      strokeWaveCrest(primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now, '#2E4365');
    } else {
      strokeBottomEdge(bottomBaseY, t, 0, '#2E4365');
    }

    // Spawn carbonation scaled by loading velocity (furious surge -> gentle effervescence)
    const intensity = Math.min(2.2, 0.45 + fillVelocity * 4.5);
    const spawnChance = seen ? 0.95 : Math.min(0.95, 0.35 * intensity);

    if (Math.random() < spawnChance) {
      const np = nucleationPoints[Math.floor(Math.random() * nucleationPoints.length)];
      const nx = width * np.xRatio + Math.sin(t * 1.4 + np.phase) * 28;
      spawnBubble(nx, height + 6, intensity * 0.85, false);
    }
    if (frameCoords.length && Math.random() < spawnChance * 0.85) {
      const fc = frameCoords[Math.floor(Math.random() * frameCoords.length)];
      if (fc.y < height + 40) {
        spawnBubble(fc.x + (Math.random() - 0.5) * 56, fc.y + (Math.random() - 0.5) * 40, intensity * 0.75, false);
      }
    }

    // Update & draw fizz bubbles (buoyancy, wobble, squash-and-stretch, surface pop)
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const b = bubbles[i];
      b.vy = Math.max(-7.5, b.vy + b.ay);
      b.y += b.vy * (seen ? 1.8 : 1.0);
      b.x += b.vx + Math.sin(t * b.wobbleFreq + b.phase) * b.wobbleAmp;

      const surfaceY = waveY(b.x, primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now);
      if (b.y <= surfaceY - 4) {
        spawnSurfacePop(b.x, surfaceY);
        bubbles.splice(i, 1);
        continue;
      }

      if (b.isStar) {
        drawFourPointStar(b.x, b.y, b.r, b.fill, '#2E4365');
      } else {
        const speedNorm = Math.min(1, Math.abs(b.vy) / 6.5);
        const stretch = 1 + speedNorm * 0.24;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r / stretch, b.r * stretch, 0, 0, Math.PI * 2);
        ctx.fillStyle = b.fill;
        ctx.fill();
        ctx.strokeStyle = '#2E4365';
        ctx.lineWidth = 0.1;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Update & draw surface pop ring ripples
    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const rp = ripples[i];
      rp.r += 0.9;
      rp.alpha -= 0.045;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = rp.alpha;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.42, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#FFF1C1';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // Update & draw pop micro-sparkle droplets
    for (let i = droplets.length - 1; i >= 0; i -= 1) {
      const d = droplets[i];
      d.vy += 0.14;
      d.x += d.vx;
      d.y += d.vy;
      d.alpha -= 0.04;
      if (d.alpha <= 0) {
        droplets.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = d.alpha;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fillStyle = d.fill;
      ctx.fill();
      ctx.strokeStyle = '#2E4365';
      ctx.lineWidth = 0.1;
      ctx.stroke();
      ctx.restore();
    }

    // Buoyant Porta Pic sticker riding the wave crest at x = width / 2
    if (sticker) {
      const cx = width * 0.5;
      const yCenter = waveY(cx, primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now);
      const yLeft = waveY(cx - 28, primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now);
      const yRight = waveY(cx + 28, primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now);
      const slopeDeg = (Math.atan2(yRight - yLeft, 56) * 180) / Math.PI;
      const clampedDeg = Math.max(-6, Math.min(6, slopeDeg * 1.4));
      const stickerY = Math.max(48, Math.min(height - 150, yCenter - 58));
      sticker.style.transform = `translate3d(-50%, ${stickerY.toFixed(1)}px, 0) rotate(${clampedDeg.toFixed(2)}deg)`;
    }

    // Update bottom pill progress bar
    if (labelEl) labelEl.textContent = `LOADING ${pct}%`;
    if (barEl) barEl.style.width = `${pct}%`;

    if (!isExiting || exitEased < 1) {
      rafId = requestAnimationFrame(renderFrame);
    } else {
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('wheel', preventScroll);
      window.removeEventListener('touchmove', preventScroll);
      loader.removeEventListener('pointermove', onPointerMove);
      loader.remove();
    }
  }

  rafId = requestAnimationFrame(renderFrame);
})();
