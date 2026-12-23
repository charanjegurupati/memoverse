import * as THREE from 'three';

const MOVE_SPEED = 3.2;
const SPRINT_MULT = 1.45;
const TOUCH_MOVE_SPEED = 6.2; // comfortable brisk pace on phones (no Shift key)
const MOUSE_SENSITIVITY = 0.002;
const PLAYER_HEIGHT = 1.65;
const PITCH_LIMIT = Math.PI * 0.46; // ~83 degrees

/**
 * Smooth first-person player controller using the Pointer Lock API.
 */
export class PlayerController {
  constructor(camera, canvas) {
    this.camera = camera;
    this.canvas = canvas;
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.bobTime = 0;

    this.moveForward = false;
    this.moveBackward = false;
    this.moveLeft = false;
    this.moveRight = false;
    this.sprint = false;
    this.isLocked = false;
    this.touchActive = false;
    this.virtualX = 0;
    this.virtualZ = 0;

    this._onMouseMove = this._onMouseMove.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onLockChange = this._onLockChange.bind(this);

    document.addEventListener('pointerlockchange', this._onLockChange);
  }

  /**
   * Place the player at a world coordinate and look direction.
   * Note: yaw = 0 faces -Z (north); yaw = Math.PI faces +Z (south).
   */
  setPose(x, y, z, yaw = 0, pitch = 0) {
    this.camera.position.set(x, y, z);
    this.euler.set(pitch, yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this.euler);
    this.velocity.set(0, 0, 0);
    this.bobTime = 0;
  }

  lock() {
    try {
      const res = this.canvas.requestPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore pointer lock rejection in restricted contexts
    }
  }

  unlock() {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  _onLockChange() {
    if (document.pointerLockElement === this.canvas) {
      this.isLocked = true;
      document.addEventListener('mousemove', this._onMouseMove);
      document.addEventListener('keydown', this._onKeyDown);
      document.addEventListener('keyup', this._onKeyUp);
    } else {
      this.isLocked = false;
      document.removeEventListener('mousemove', this._onMouseMove);
      document.removeEventListener('keydown', this._onKeyDown);
      document.removeEventListener('keyup', this._onKeyUp);
      this.moveForward = this.moveBackward = this.moveLeft = this.moveRight = this.sprint = false;
    }
  }

  setVirtualMove(x, z) {
    this.virtualX = Math.max(-1, Math.min(1, x || 0));
    this.virtualZ = Math.max(-1, Math.min(1, z || 0));
  }

  lookBy(deltaX, deltaY, sensitivity = MOUSE_SENSITIVITY) {
    this.euler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.euler.y -= deltaX * sensitivity;
    this.euler.x -= deltaY * sensitivity;
    this.euler.x = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.euler.x));
    this.camera.quaternion.setFromEuler(this.euler);
  }

  _onMouseMove(e) {
    this.lookBy(e.movementX, e.movementY, MOUSE_SENSITIVITY);
  }

  _onKeyDown(e) {
    switch (e.code) {
      case 'KeyW': case 'ArrowUp':    this.moveForward = true; break;
      case 'KeyS': case 'ArrowDown':  this.moveBackward = true; break;
      case 'KeyA': case 'ArrowLeft':  this.moveLeft = true; break;
      case 'KeyD': case 'ArrowRight': this.moveRight = true; break;
      case 'ShiftLeft': case 'ShiftRight': this.sprint = true; break;
    }
  }

  _onKeyUp(e) {
    switch (e.code) {
      case 'KeyW': case 'ArrowUp':    this.moveForward = false; break;
      case 'KeyS': case 'ArrowDown':  this.moveBackward = false; break;
      case 'KeyA': case 'ArrowLeft':  this.moveLeft = false; break;
      case 'KeyD': case 'ArrowRight': this.moveRight = false; break;
      case 'ShiftLeft': case 'ShiftRight': this.sprint = false; break;
    }
  }

  /**
   * Update player position with smooth damping & wall sliding.
   */
  update(delta, collisionCheck) {
    if (!this.isLocked && !this.touchActive) return;

    const dt = Math.min(delta, 0.05);

    this.direction.set(0, 0, 0);
    if (this.moveForward) this.direction.z -= 1;
    if (this.moveBackward) this.direction.z += 1;
    if (this.moveLeft) this.direction.x -= 1;
    if (this.moveRight) this.direction.x += 1;

    const usingTouchJoy = Math.abs(this.virtualX) > 0.05 || Math.abs(this.virtualZ) > 0.05;
    if (usingTouchJoy) {
      this.direction.x += this.virtualX;
      this.direction.z += this.virtualZ;
    }

    const isMoving = this.direction.lengthSq() > 0;
    if (isMoving && this.direction.lengthSq() > 1) this.direction.normalize();

    // Transform input direction to camera yaw
    const yaw = this.euler.y;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const speed = (usingTouchJoy && !this.isLocked)
      ? TOUCH_MOVE_SPEED
      : MOVE_SPEED * (this.sprint ? SPRINT_MULT : 1);
    const targetVx = (this.direction.x * cos + this.direction.z * sin) * speed;
    const targetVz = (-this.direction.x * sin + this.direction.z * cos) * speed;

    // Smooth museum-walk damping
    const damping = 1 - Math.exp(-10 * dt);
    this.velocity.x += (targetVx - this.velocity.x) * damping;
    this.velocity.z += (targetVz - this.velocity.z) * damping;

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizSpeed < 0.005 && !isMoving) {
      this.velocity.set(0, 0, 0);
      return;
    }

    const stepX = this.velocity.x * dt;
    const stepZ = this.velocity.z * dt;
    const curPos = this.camera.position.clone();
    const newPos = curPos.clone();
    newPos.x += stepX;
    newPos.z += stepZ;
    newPos.y = PLAYER_HEIGHT;

    if (!collisionCheck || !collisionCheck(newPos)) {
      this.camera.position.x = newPos.x;
      this.camera.position.z = newPos.z;
    } else {
      // Slide along X axis
      const slideX = curPos.clone();
      slideX.x = newPos.x;
      slideX.y = PLAYER_HEIGHT;
      if (!collisionCheck(slideX)) {
        this.camera.position.x = slideX.x;
        this.velocity.z = 0;
      } else {
        // Slide along Z axis
        const slideZ = curPos.clone();
        slideZ.z = newPos.z;
        slideZ.y = PLAYER_HEIGHT;
        if (!collisionCheck(slideZ)) {
          this.camera.position.z = slideZ.z;
          this.velocity.x = 0;
        } else {
          this.velocity.set(0, 0, 0);
        }
      }
    }

    // Gentle, natural walking head-bob
    if (horizSpeed > 0.2) {
      this.bobTime += dt * (this.sprint ? 9.5 : 7.0);
      this.camera.position.y = PLAYER_HEIGHT + Math.sin(this.bobTime) * 0.022;
    } else {
      this.camera.position.y += (PLAYER_HEIGHT - this.camera.position.y) * damping;
    }
  }

  dispose() {
    document.removeEventListener('pointerlockchange', this._onLockChange);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('keyup', this._onKeyUp);
  }
}
