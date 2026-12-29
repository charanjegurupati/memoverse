/**
 * Free Fire–style floating mobile/tablet touch controls:
 * - Touch anywhere on the left ~42% of the screen to anchor the joystick right under your thumb.
 * - Joystick gently follows your thumb when dragged past the max ring so you never feel stuck.
 * - Tapping a photo (even on the left side) still opens the lightbox cleanly.
 * - Dragging anywhere else (right side or with a second finger) smoothly rotates the camera.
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
    <p class="tc-hint">Left side: move · Right side: look · Tap photo</p>
  `;
  document.body.appendChild(root);

  const joyBase = root.querySelector('#tc-joy-base');
  const joyKnob = root.querySelector('#tc-joy-knob');
  const pauseBtn = root.querySelector('#tc-pause-btn');

  const JOY_MAX_RADIUS = 50;
  const JOY_DEADZONE = 0.06;
  const JOY_SIZE = 116;
  const JOY_HALF = JOY_SIZE / 2;

  let joyTouchId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  let joyStartX = 0;
  let joyStartY = 0;
  let joyStartTime = 0;
  let joyMoved = 0;

  let lookTouchId = null;
  let lastLookX = 0;
  let lastLookY = 0;
  let lookStartX = 0;
  let lookStartY = 0;
  let lookStartTime = 0;
  let lookMoved = 0;

  let active = false;

  const parkJoyAtHome = () => {
    joyBase.style.left = '';
    joyBase.style.top = '';
    joyBase.style.bottom = '';
    joyBase.classList.remove('active', 'floating');
    joyKnob.style.transform = 'translate3d(-50%, -50%, 0)';
  };

  const placeJoyAt = (cx, cy) => {
    joyCenterX = cx;
    joyCenterY = cy;
    joyBase.style.bottom = 'auto';
    joyBase.style.left = `${cx - JOY_HALF}px`;
    joyBase.style.top = `${cy - JOY_HALF}px`;
    joyBase.classList.add('active', 'floating');
  };

  const resetJoy = () => {
    joyTouchId = null;
    parkJoyAtHome();
    onMove(0, 0);
  };

  const updateJoyFromPoint = (clientX, clientY) => {
    let dx = clientX - joyCenterX;
    let dy = clientY - joyCenterY;
    let dist = Math.hypot(dx, dy);

    // Free Fire–style elastic follow: if thumb pulls past outer ring, pull the ring smoothly along
    if (dist > JOY_MAX_RADIUS) {
      const pull = dist - JOY_MAX_RADIUS;
      const nx = dx / dist;
      const ny = dy / dist;
      joyCenterX += nx * pull;
      joyCenterY += ny * pull;

      // Clamp base inside left half comfortably so it never flies off-screen
      const maxX = Math.max(JOY_HALF + 16, window.innerWidth * 0.48);
      const minX = JOY_HALF + 8;
      const minY = JOY_HALF + 56;
      const maxY = window.innerHeight - JOY_HALF - 10;
      joyCenterX = Math.max(minX, Math.min(maxX, joyCenterX));
      joyCenterY = Math.max(minY, Math.min(maxY, joyCenterY));

      joyBase.style.left = `${joyCenterX - JOY_HALF}px`;
      joyBase.style.top = `${joyCenterY - JOY_HALF}px`;

      dx = clientX - joyCenterX;
      dy = clientY - joyCenterY;
      dist = Math.hypot(dx, dy);
    }

    const clamped = Math.min(dist, JOY_MAX_RADIUS);
    const inv = dist > 0.001 ? clamped / dist : 0;
    const kx = dx * inv;
    const ky = dy * inv;

    joyKnob.style.transform = `translate3d(calc(-50% + ${kx}px), calc(-50% + ${ky}px), 0)`;

    const rawMag = clamped / JOY_MAX_RADIUS;
    if (rawMag <= JOY_DEADZONE) {
      onMove(0, 0);
      return;
    }

    // Smoothly remap [deadzone..1] -> [0..1] for butter-smooth low & full speed control
    const normMag = (rawMag - JOY_DEADZONE) / (1 - JOY_DEADZONE);
    const curvedMag = Math.pow(normMag, 0.85); // snappy feel immediately off center
    const ux = dx / (dist || 1);
    const uy = dy / (dist || 1);
    onMove(ux * curvedMag, uy * curvedMag);
  };

  const isInLeftMoveZone = (clientX, clientY) => {
    // Ignore top-left pause button corner
    if (clientY < 76 && clientX < 84) return false;
    return clientX <= window.innerWidth * 0.44;
  };

  const onTouchStart = (e) => {
    if (!active) return;
    for (const t of e.changedTouches) {
      // Skip touches on buttons/HUD above canvas
      const target = t.target;
      if (target && target !== canvas && !joyBase.contains(target)) continue;

      if (joyTouchId === null && (joyBase.contains(target) || isInLeftMoveZone(t.clientX, t.clientY))) {
        e.preventDefault();
        joyTouchId = t.identifier;
        joyStartX = t.clientX;
        joyStartY = t.clientY;
        joyStartTime = performance.now();
        joyMoved = 0;
        placeJoyAt(t.clientX, t.clientY);
        updateJoyFromPoint(t.clientX, t.clientY);
      } else if (lookTouchId === null && t.identifier !== joyTouchId) {
        e.preventDefault();
        lookTouchId = t.identifier;
        lastLookX = lookStartX = t.clientX;
        lastLookY = lookStartY = t.clientY;
        lookStartTime = performance.now();
        lookMoved = 0;
      }
    }
  };

  const onTouchMove = (e) => {
    if (!active) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        e.preventDefault();
        joyMoved += Math.hypot(t.clientX - joyStartX, t.clientY - joyStartY) > 6 ? 10 : 0;
        updateJoyFromPoint(t.clientX, t.clientY);
      } else if (t.identifier === lookTouchId) {
        e.preventDefault();
        const dx = t.clientX - lastLookX;
        const dy = t.clientY - lastLookY;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        lookMoved += Math.hypot(dx, dy);
        onLook(dx, dy);
      }
    }
  };

  const onTouchEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        const dt = performance.now() - joyStartTime;
        const dist = Math.hypot(t.clientX - joyStartX, t.clientY - joyStartY);
        const wasTap = dt < 260 && dist < 12 && joyMoved < 16;
        resetJoy();
        if (active && wasTap && onTap) onTap(t.clientX, t.clientY);
      } else if (t.identifier === lookTouchId) {
        const dt = performance.now() - lookStartTime;
        const dist = Math.hypot(t.clientX - lookStartX, t.clientY - lookStartY);
        const wasTap = dt < 280 && dist < 12 && lookMoved < 16;
        lookTouchId = null;
        if (active && wasTap && onTap) onTap(t.clientX, t.clientY);
      }
    }
  };

  window.addEventListener('touchstart', onTouchStart, { passive: false });
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('touchend', onTouchEnd);
  window.addEventListener('touchcancel', onTouchEnd);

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
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      root.remove();
    },
  };
}
