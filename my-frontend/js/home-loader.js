// Y2K Soda-Label Wave Loader + Seamless Page-Change Transition (holds at 90% until page finishes loading)
(function () {
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function createLoaderMarkup() {
    const el = document.createElement('div');
    el.id = 'home-fizz-loader';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-label', 'Memuat Porta Pic');
    el.innerHTML = `
      <canvas id="home-fizz-canvas" aria-hidden="true"></canvas>
      <div id="home-fizz-sticker">
        <div class="fizz-sticker-badge">
          <span class="w-10 h-10 rounded-full bg-[#2E4365] overflow-hidden flex items-center justify-center shrink-0 border-2 border-[#2E4365]">
            <img src="assets/logos/logo-portapic.png" alt="Porta Pic" class="w-10 h-10 object-cover" />
          </span>
          <span class="font-display font-black uppercase text-xl sm:text-2xl tracking-wide text-[#2E4365] leading-none">
            PORTA PIC
          </span>
        </div>
      </div>
      <div class="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 w-[min(320px,calc(100vw-48px))] flex flex-col items-center gap-2">
        <span id="home-fizz-label"
          class="font-display font-extrabold uppercase text-sm sm:text-base tracking-widest text-[#FFF1C1] [text-shadow:2px_2px_0px_#2E4365]">
          LOADING 0%
        </span>
        <div class="w-full h-4 rounded-full bg-[#FFF1C1] border-2 border-[#2E4365] shadow-[4px_4px_0px_#2E4365] overflow-hidden p-0.5">
          <div id="home-fizz-bar" class="h-full rounded-full bg-[#E87F00]" style="width: 0%;"></div>
        </div>
      </div>
    `;
    return el;
  }

  function runWaveEngine(loader, opts) {
    const canvas = loader.querySelector('#home-fizz-canvas');
    const sticker = loader.querySelector('#home-fizz-sticker');
    const labelEl = loader.querySelector('#home-fizz-label');
    const barEl = loader.querySelector('#home-fizz-bar');
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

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

    const floatingFrames = [
      { xRatio: 0.12, depthRatio: 0.28, scale: 1.80, baseRot: -12, slots: 3, type: 'strip', phase: 0.4, speed: 1.15 },
      { xRatio: 0.30, depthRatio: 0.68, scale: 1.98, baseRot: 8, slots: 1, type: '2r', phase: 1.9, speed: 0.9 },
      { xRatio: 0.51, depthRatio: 0.46, scale: 1.72, baseRot: -5, slots: 4, type: 'grid', phase: 2.5, speed: 0.98 },
      { xRatio: 0.72, depthRatio: 0.34, scale: 1.70, baseRot: 11, slots: 4, type: 'strip', phase: 3.1, speed: 1.05 },
      { xRatio: 0.87, depthRatio: 0.70, scale: 2.06, baseRot: -9, slots: 1, type: '2r', phase: 4.6, speed: 0.85 },
    ];

    const nucleationPoints = Array.from({ length: 7 }, (_, i) => ({
      xRatio: (i + 0.5) / 7,
      phase: i * 1.13,
    }));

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

    let lastPointerSpawn = 0;
    function onPointerMove(e) {
      const now = performance.now();
      if (now - lastPointerSpawn < 32) return;
      lastPointerSpawn = now;
      waveDisturbances.push({ x: e.clientX, amp: 12, born: now });
      if (waveDisturbances.length > 8) waveDisturbances.shift();
      for (let i = 0; i < 3; i += 1) {
        spawnBubble(e.clientX + (Math.random() - 0.5) * 26, e.clientY + (Math.random() - 0.5) * 20, 1.35, i === 0);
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

    function drawFourPointStar(cx, cy, outerR, fill, stroke) {
      const innerR = outerR * 0.34;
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
    }

    function buildWavePath(baseY, t, amp1, amp2, freq1, freq2, phaseShift, now, bottomBaseY = null) {
      const step = Math.max(10, Math.floor(width / 64));
      ctx.beginPath();
      if (bottomBaseY === null) {
        ctx.moveTo(0, height + 24);
        for (let x = 0; x <= width + step; x += step) {
          const clampedX = Math.min(x, width);
          ctx.lineTo(clampedX, waveY(clampedX, baseY, t, amp1, amp2, freq1, freq2, phaseShift, now));
        }
        ctx.lineTo(width, height + 24);
      } else {
        for (let x = 0; x <= width + step; x += step) {
          const clampedX = Math.min(x, width);
          const yTop = waveY(clampedX, baseY, t, amp1, amp2, freq1, freq2, phaseShift, now);
          if (x === 0) ctx.moveTo(clampedX, yTop);
          else ctx.lineTo(clampedX, yTop);
        }
        for (let x = width; x >= -step; x -= step) {
          const clampedX = Math.max(0, x);
          const drip =
            Math.sin(clampedX * 0.012 + t * 4.2 + phaseShift) * 24 +
            Math.cos(clampedX * 0.025 - t * 3.1 + phaseShift * 1.7) * 14 +
            Math.pow(Math.max(0, Math.sin(clampedX * 0.019 + t * 2.1)), 3) * 22;
          ctx.lineTo(clampedX, bottomBaseY + drip);
        }
      }
      ctx.closePath();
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

    function getFrameDimensions(type, slots) {
      if (type === 'grid') return { cardW: 106, cardH: 128 };
      if (type === '2r') return { cardW: 84, cardH: 116 };
      return { cardW: 66, cardH: slots === 4 ? 176 : 146 };
    }

    function drawEmptyPhotoboothFrame(fx, fy, scale, rotDeg, type, slots) {
      const { cardW, cardH } = getFrameDimensions(type, slots);
      const pad = 7;
      const footerH = 18;
      const gap = 5;

      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate((rotDeg * Math.PI) / 180);
      ctx.scale(scale, scale);

      ctx.fillStyle = 'rgba(46, 67, 101, 0.28)';
      ctx.fillRect(-cardW / 2 + 4, -cardH / 2 + 4, cardW, cardH);

      const innerW = cardW - pad * 2;
      const innerH = cardH - pad * 2 - footerH;
      const slotRects = [];

      if (type === 'grid') {
        const cols = 2;
        const rows = 2;
        const cellW = (innerW - gap * (cols - 1)) / cols;
        const cellH = (innerH - gap * (rows - 1)) / rows;
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            slotRects.push({
              x: -innerW / 2 + c * (cellW + gap),
              y: -cardH / 2 + pad + r * (cellH + gap),
              w: cellW,
              h: cellH,
            });
          }
        }
      } else {
        const slotH = (innerH - gap * (slots - 1)) / slots;
        for (let s = 0; s < slots; s += 1) {
          slotRects.push({
            x: -innerW / 2,
            y: -cardH / 2 + pad + s * (slotH + gap),
            w: innerW,
            h: slotH,
          });
        }
      }

      ctx.beginPath();
      ctx.rect(-cardW / 2, -cardH / 2, cardW, cardH);
      for (let i = 0; i < slotRects.length; i += 1) {
        const sr = slotRects[i];
        ctx.rect(sr.x, sr.y, sr.w, sr.h);
      }
      ctx.fillStyle = '#FFF1C1';
      ctx.fill('evenodd');

      ctx.strokeStyle = '#2E4365';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-cardW / 2, -cardH / 2, cardW, cardH);

      ctx.lineWidth = 1.6;
      for (let i = 0; i < slotRects.length; i += 1) {
        const sr = slotRects[i];
        ctx.strokeRect(sr.x, sr.y, sr.w, sr.h);
      }

      ctx.fillStyle = '#2E4365';
      ctx.font = '700 8px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PORTA PIC', 0, cardH / 2 - footerH / 2 - 1);
      ctx.restore();
    }

    const startTime = performance.now();
    const fillDuration = opts.fillDuration;
    const finishDuration = 200;
    const exitDuration = opts.exitDuration;
    const startPct = opts.startPct || 0;
    const creepOffsetMs = opts.creepOffsetMs || 0;
    const holdAt90 = Boolean(opts.holdAt90);
    const outgoingHold = Boolean(opts.outgoingHold);
    const showEmptyFrames = Boolean(opts.showEmptyFrames);

    const needsCalendarReady =
      holdAt90 &&
      !outgoingHold &&
      Boolean(document.getElementById('cal-grid') || document.getElementById('bcal-grid'));
    let windowLoaded = document.readyState === 'complete';
    let calendarReady = !needsCalendarReady || Boolean(window.__PORTAPIC_CALENDAR_RENDERED);
    let pageReady = windowLoaded && calendarReady;

    function syncPageReady() {
      if (windowLoaded && calendarReady) pageReady = true;
    }

    if (!pageReady && holdAt90 && !outgoingHold) {
      if (!windowLoaded) {
        window.addEventListener(
          'load',
          () => {
            windowLoaded = true;
            syncPageReady();
          },
          { once: true }
        );
      }
      if (!calendarReady) {
        window.addEventListener(
          'portapic:calendar-ready',
          () => {
            calendarReady = true;
            syncPageReady();
          },
          { once: true }
        );
        // Safe 3500ms fallback timeout so slow/offline networks never trap the loader
        setTimeout(() => {
          calendarReady = true;
          syncPageReady();
        }, 3500);
      }
    }

    let prevProgress = startPct;
    let finishStartTime = null;
    let finishStartProgress = startPct;
    let exitStartTime = null;
    let outgoingFired = false;
    let finished = false;
    let rafId = null;
    const progressWrap = labelEl ? labelEl.parentElement : null;

    function easeInOutCubic(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function easeOutCubic(x) {
      return 1 - Math.pow(1 - x, 3);
    }

    function creepProgress(creepMs) {
      return Math.min(0.99, 0.9 + 0.09 * (1 - Math.exp(-Math.max(0, creepMs) / 2400)));
    }

    function destroy() {
      finished = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('wheel', preventScroll);
      window.removeEventListener('touchmove', preventScroll);
      loader.removeEventListener('pointermove', onPointerMove);
      if (loader.parentNode) loader.remove();
    }

    function renderFrame(now) {
      if (finished) return;
      const elapsed = now - startTime;
      const t = elapsed * 0.001;

      // Compute liquid fill progress (0 -> 0.90, slowly creep 0.90 -> 0.99 until page loads, then current -> 1.0)
      let progress = startPct;
      let isExiting = false;
      let exitEased = 0;

      if (outgoingHold) {
        const raw = fillDuration > 0 ? Math.min(1, elapsed / fillDuration) : 1;
        if (raw < 1) {
          progress = startPct + easeInOutCubic(raw) * (0.9 - startPct);
        } else {
          if (!outgoingFired) {
            outgoingFired = true;
            if (typeof opts.onReached90 === 'function') opts.onReached90();
          }
          progress = creepProgress(elapsed - fillDuration);
        }
      } else {
        const rawFill = fillDuration > 0 ? Math.min(1, elapsed / fillDuration) : 1;
        const fillPhase = startPct + easeInOutCubic(rawFill) * (0.9 - startPct);

        if (rawFill < 1) {
          progress = fillPhase;
        } else if (holdAt90 && !pageReady) {
          progress = creepProgress(creepOffsetMs + (elapsed - fillDuration));
        } else {
          if (finishStartTime === null) {
            finishStartTime = now;
            finishStartProgress = Math.max(prevProgress, startPct, 0.9);
          }
          const finishRaw = Math.min(1, (now - finishStartTime) / finishDuration);
          progress = finishStartProgress + easeOutCubic(finishRaw) * (1 - finishStartProgress);

          if (finishRaw >= 1) {
            if (exitStartTime === null) {
              exitStartTime = now;
              loader.style.background = 'transparent';
              loader.style.pointerEvents = 'none';
              if (sticker) {
                sticker.style.transition = 'opacity 200ms ease';
                sticker.style.opacity = '0';
              }
              if (progressWrap) {
                progressWrap.style.transition = 'opacity 200ms ease';
                progressWrap.style.opacity = '0';
              }
            }
            isExiting = true;
            const exitRaw = Math.min(1, (now - exitStartTime) / exitDuration);
            exitEased = easeInOutCubic(exitRaw);
          }
        }
      }

      const fillVelocity = Math.max(0, (progress - prevProgress) * 60);
      prevProgress = progress;
      const pct = progress >= 0.999 ? 100 : Math.min(99, Math.floor(progress * 100));

      while (waveDisturbances.length && now - waveDisturbances[0].born > 1400) {
        waveDisturbances.shift();
      }

      ctx.clearRect(0, 0, width, height);

      const primaryBaseY = isExiting ? -80 : height + 36 - progress * (height + 72);
      const secondaryBaseY = primaryBaseY - 18;
      const bottomBaseY = isExiting ? height + 50 - exitEased * (height + 140) : null;
      const secondaryBottomY = isExiting ? bottomBaseY + 22 : null;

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

      buildWavePath(secondaryBaseY, t, 15, 7, 0.0085, 0.016, 1.2, now, secondaryBottomY);
      ctx.fillStyle = '#2E4365';
      ctx.fill();
      if (!isExiting) {
        strokeWaveCrest(secondaryBaseY, t, 15, 7, 0.0085, 0.016, 1.2, now, '#2E4365');
      } else {
        strokeBottomEdge(secondaryBottomY, t, 1.2, '#2E4365');
      }

      buildWavePath(primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now, bottomBaseY);
      ctx.fillStyle = '#E87F00';
      ctx.fill();

      const frameCoords = [];
      if (showEmptyFrames) {
        ctx.save();
        buildWavePath(primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now, bottomBaseY);
        ctx.clip();

        const frameLiftOffset = isExiting ? -exitEased * (height + 120) : 0;
        const baseRefY = isExiting ? -36 : primaryBaseY;
        const viewportScale = width < 640 ? 0.7 : width < 1024 ? 0.88 : 1;
        for (let i = 0; i < floatingFrames.length; i += 1) {
          const f = floatingFrames[i];
          const effScale = f.scale * viewportScale;
          const { cardH } = getFrameDimensions(f.type, f.slots);
          const halfH = (cardH * effScale) / 2;
          const minSafeDepth = halfH + 24;
          const maxSafeDepth = Math.max(minSafeDepth, height - 115 - halfH);
          const depthY = Math.max(minSafeDepth, Math.min(height * f.depthRatio, maxSafeDepth));
          const fx = width * f.xRatio + Math.sin(t * f.speed + f.phase) * 10;
          const fy =
            baseRefY +
            depthY +
            frameLiftOffset +
            Math.cos(t * (f.speed * 1.1) + f.phase) * 9;
          const rot = f.baseRot + Math.sin(t * 1.3 + f.phase) * 3.5;
          frameCoords.push({ x: fx, y: fy });
          drawEmptyPhotoboothFrame(fx, fy, effScale, rot, f.type, f.slots);
        }
        ctx.restore();
      }

      if (!isExiting) {
        strokeWaveCrest(primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now, '#2E4365');
      } else {
        strokeBottomEdge(bottomBaseY, t, 0, '#2E4365');
      }

      const intensity = Math.min(2.2, 0.55 + fillVelocity * 4.5);
      const spawnChance = Math.min(0.95, 0.4 * intensity);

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

      for (let i = bubbles.length - 1; i >= 0; i -= 1) {
        const b = bubbles[i];
        b.vy = Math.max(-7.5, b.vy + b.ay);
        b.y += b.vy * (showEmptyFrames ? 1.0 : 1.6);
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

      if (sticker && !isExiting) {
        const cx = width * 0.5;
        const yCenter = waveY(cx, primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now);
        const yLeft = waveY(cx - 28, primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now);
        const yRight = waveY(cx + 28, primaryBaseY, t, 16, 8, 0.0095, 0.018, 0, now);
        const slopeDeg = (Math.atan2(yRight - yLeft, 56) * 180) / Math.PI;
        const clampedDeg = Math.max(-6, Math.min(6, slopeDeg * 1.4));
        const stickerY = Math.max(48, Math.min(height - 150, yCenter - 58));
        sticker.style.transform = `translate3d(-50%, ${stickerY.toFixed(1)}px, 0) rotate(${clampedDeg.toFixed(2)}deg)`;
        if (sticker.style.opacity !== '1') sticker.style.opacity = '1';
      }

      if (labelEl) labelEl.textContent = `LOADING ${pct}%`;
      if (barEl) barEl.style.width = `${(progress * 100).toFixed(2)}%`;

      if (outgoingHold || !isExiting || exitEased < 1) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        destroy();
      }
    }

    rafId = requestAnimationFrame(renderFrame);
    return { destroy };
  }

  // ---- Incoming Page Load Engine ----
  const initialLoader = document.getElementById('home-fizz-loader');
  let activeEngine = null;

  if (initialLoader) {
    if (prefersReducedMotion) {
      initialLoader.remove();
    } else {
      const fastOnly = initialLoader.dataset.fastOnly === 'true';
      let fromTransition = false;
      let priorCreepMs = 0;
      let seen = fastOnly;
      try {
        fromTransition = sessionStorage.getItem('pp_nav_transition') === '1';
        const tsRaw = Number(sessionStorage.getItem('pp_nav_transition_ts') || '0');
        sessionStorage.removeItem('pp_nav_transition');
        sessionStorage.removeItem('pp_nav_transition_ts');
        if (fromTransition && tsRaw > 0) {
          priorCreepMs = Math.max(0, Math.min(15000, Date.now() - tsRaw));
        }
        if (!fastOnly) {
          seen = sessionStorage.getItem('pp_home_intro_seen') === '1';
          sessionStorage.setItem('pp_home_intro_seen', '1');
        }
      } catch (_) {
        // Ignore storage errors
      }

      const resumedStart = fromTransition
        ? Math.min(0.99, 0.9 + 0.09 * (1 - Math.exp(-priorCreepMs / 2400)))
        : 0;

      activeEngine = runWaveEngine(initialLoader, {
        startPct: resumedStart,
        creepOffsetMs: priorCreepMs,
        fillDuration: fromTransition ? 0 : seen ? 320 : 2840,
        exitDuration: seen || fromTransition ? 320 : 900,
        holdAt90: true,
        outgoingHold: false,
        showEmptyFrames: !fastOnly && !seen && !fromTransition,
      });
    }
  }

  // ---- Outgoing Instant Navigation Transition ----
  function isConfirmationUrl(url) {
    return /\/confirmation(\.html)?([?#]|$)/i.test(String(url || ''));
  }

  function startOutgoingTransition(targetUrl) {
    const resolve = window.PORTAPIC_CONFIG && window.PORTAPIC_CONFIG.resolveUrl;
    const finalUrl = resolve ? resolve(targetUrl) : targetUrl;

    if (prefersReducedMotion || isConfirmationUrl(finalUrl)) {
      window.location.href = finalUrl;
      return;
    }

    if (activeEngine) activeEngine.destroy();
    const existing = document.getElementById('home-fizz-loader');
    if (existing) existing.remove();

    try {
      sessionStorage.setItem('pp_nav_transition', '1');
    } catch (_) {
      // Ignore storage errors
    }

    const overlay = createLoaderMarkup();
    document.body.appendChild(overlay);
    activeEngine = runWaveEngine(overlay, {
      startPct: 0,
      fillDuration: 280,
      exitDuration: 320,
      holdAt90: true,
      outgoingHold: true,
      showEmptyFrames: false,
      onReached90: () => {
        try {
          sessionStorage.setItem('pp_nav_transition_ts', String(Date.now()));
        } catch (_) {
          // Ignore storage errors
        }
        window.location.href = finalUrl;
      },
    });
  }

  window.PORTAPIC_TRANSITION = {
    go: startOutgoingTransition,
  };

  // Intercept internal page link clicks immediately (excluding #same-page, external, target="_blank", confirmation)
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!anchor) return;
    if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) {
      return;
    }

    let parsed;
    try {
      parsed = new URL(href, window.location.href);
    } catch (_) {
      return;
    }
    if (parsed.origin !== window.location.origin) return;
    if (parsed.pathname === window.location.pathname && parsed.search === window.location.search) return;
    if (isConfirmationUrl(parsed.pathname)) return;

    e.preventDefault();
    startOutgoingTransition(href);
  });

  // Clean up outgoing overlay if user returns via browser Back/Forward bfcache
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && activeEngine) {
      activeEngine.destroy();
      activeEngine = null;
    }
  });
})();
