/**
 * Automatic mobile/tablet touch controls for walking, looking, and tapping photos.
 * Uses multi-touch pointer IDs so left-thumb movement and right-thumb look work together smoothly.
 */

export function isTouchDevice() {
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints || 0) > 0
  );
}

export function createTouchControls({ canvas, onMove, onLook, onTap, onPause }) {
  const root = document.createElement('div');
  root.id = 'touch-controls';
  root.innerHTML = `
    <div class="tc-joy-base" id="tc-joy-base">
      <div class="tc-joy-ring"></div>
      <div class="tc-joy-knob" id="tc-joy-knob"></div>
    </div>
    <button type="button" class="tc-pause-btn" id="tc-pause-btn" aria-label="Pause tour">❚❚</button>
    <p class="tc-hint">Drag circle to walk · Swipe to look · Tap a photo</p>
  `;
  document.body.appendChild(root);

  const joyBase = root.querySelector('#tc-joy-base');
  const joyKnob = root.querySelector('#tc-joy-knob');
  const pauseBtn = root.querySelector('#tc-pause-btn');

  const JOY_MAX_RADIUS = 46;
  let joyTouchId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;

  let lookTouchId = null;
  let lastLookX = 0;
  let lastLookY = 0;
  let lookStartX = 0;
  let lookStartY = 0;
  let lookStartTime = 0;
  let lookMoved = 0;

  let active = false;

  const resetJoy = () => {
    joyTouchId = null;
    joyKnob.style.transform = 'translate3d(-50%, -50%, 0)';
    joyBase.classList.remove('active');
    onMove(0, 0);
  };

  const onJoyStart = (e) => {
    if (!active || joyTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = joyBase.getBoundingClientRect();
    joyCenterX = rect.left + rect.width / 2;
    joyCenterY = rect.top + rect.height / 2;
    joyTouchId = t.identifier;
    joyBase.classList.add('active');
    updateJoyFromTouch(t);
  };

  const updateJoyFromTouch = (t) => {
    const dx = t.clientX - joyCenterX;
    const dy = t.clientY - joyCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) {
      joyKnob.style.transform = 'translate3d(-50%, -50%, 0)';
      onMove(0, 0);
      return;
    }
    const clamped = Math.min(dist, JOY_MAX_RADIUS);
    const inv = clamped / dist;
    const kx = dx * inv;
    const ky = dy * inv;
    // GPU-accelerated transform for zero layout stutter
    joyKnob.style.transform = `translate3d(calc(-50% + ${kx}px), calc(-50% + ${ky}px), 0)`;
    onMove(kx / JOY_MAX_RADIUS, ky / JOY_MAX_RADIUS);
  };

  const onJoyMove = (e) => {
    if (joyTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        e.preventDefault();
        updateJoyFromTouch(t);
        break;
      }
    }
  };

  const onJoyEnd = (e) => {
    if (joyTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        resetJoy();
        break;
      }
    }
  };

  const onCanvasTouchStart = (e) => {
    if (!active) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) continue;
      if (lookTouchId === null) {
        e.preventDefault();
        lookTouchId = t.identifier;
        lastLookX = lookStartX = t.clientX;
        lastLookY = lookStartY = t.clientY;
        lookStartTime = performance.now();
        lookMoved = 0;
        break;
      }
    }
  };

  const onCanvasTouchMove = (e) => {
    if (!active || lookTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) {
        e.preventDefault();
        const dx = t.clientX - lastLookX;
        const dy = t.clientY - lastLookY;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        lookMoved += Math.hypot(dx, dy);
        onLook(dx, dy);
        break;
      }
    }
  };

  const onCanvasTouchEnd = (e) => {
    if (lookTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) {
        const dt = performance.now() - lookStartTime;
        const totalDist = Math.hypot(t.clientX - lookStartX, t.clientY - lookStartY);
        const wasTap = dt < 280 && totalDist < 12 && lookMoved < 16;
        lookTouchId = null;
        if (active && wasTap && onTap) {
          onTap(t.clientX, t.clientY);
        }
        break;
      }
    }
  };

  joyBase.addEventListener('touchstart', onJoyStart, { passive: false });
  window.addEventListener('touchmove', onJoyMove, { passive: false });
  window.addEventListener('touchend', onJoyEnd);
  window.addEventListener('touchcancel', onJoyEnd);

  canvas.addEventListener('touchstart', onCanvasTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onCanvasTouchMove, { passive: false });
  canvas.addEventListener('touchend', onCanvasTouchEnd);
  canvas.addEventListener('touchcancel', onCanvasTouchEnd);

  pauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (onPause) onPause();
  });

  return {
    show() {
      active = true;
      root.classList.add('visible');
    },
    hide() {
      active = false;
      resetJoy();
      lookTouchId = null;
      root.classList.remove('visible');
    },
    dispose() {
      joyBase.removeEventListener('touchstart', onJoyStart);
      window.removeEventListener('touchmove', onJoyMove);
      window.removeEventListener('touchend', onJoyEnd);
      window.removeEventListener('touchcancel', onJoyEnd);
      canvas.removeEventListener('touchstart', onCanvasTouchStart);
      canvas.removeEventListener('touchmove', onCanvasTouchMove);
      canvas.removeEventListener('touchend', onCanvasTouchEnd);
      canvas.removeEventListener('touchcancel', onCanvasTouchEnd);
      root.remove();
    },
  };
}
