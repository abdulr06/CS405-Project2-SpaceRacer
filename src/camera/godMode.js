import * as THREE from 'three/webgpu';
import { evalCubicBezier } from './bezier.js';

export function createGodMode(camera, domElement) {
  let state = 'off'; // 'off' | 'free' | 'returning'
  const keys = new Set();

  // Custom mouse-drag look state (replaces OrbitControls)
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let yaw = 0;
  let pitch = 0;
  const LOOK_SENSITIVITY = 0.004;

  // Saved game camera pose for the Bézier return
  const savedPos = new THREE.Vector3();
  const savedQuat = new THREE.Quaternion();

  // Return Bézier curve state
  const rP0 = new THREE.Vector3();
  const rP1 = new THREE.Vector3();
  const rP2 = new THREE.Vector3();
  const rP3 = new THREE.Vector3();
  const startQuat = new THREE.Quaternion();
  const tempPos = new THREE.Vector3();
  let returnT = 0;
  const RETURN_DURATION = 0.85;

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function syncAnglesFromCamera() {
    euler.setFromQuaternion(camera.quaternion, 'YXZ');
    yaw = euler.y;
    pitch = euler.x;
  }

  // Keyboard listeners
  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    isDragging = false;
  });

  // Mouse-drag listeners
  domElement.addEventListener('pointerdown', (e) => {
    if (state !== 'free' || e.button !== 0) return;
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    domElement.setPointerCapture?.(e.pointerId);
  });

  window.addEventListener('pointermove', (e) => {
    if (state !== 'free' || !isDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;

    yaw -= dx * LOOK_SENSITIVITY;
    pitch = THREE.MathUtils.clamp(
      pitch - dy * LOOK_SENSITIVITY,
      -Math.PI / 2 + 0.05,
      Math.PI / 2 - 0.05
    );
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  });

  window.addEventListener('pointerup', () => {
    isDragging = false;
  });

  function focusOn(targetPos, offset = new THREE.Vector3(14, 7, 16)) {
    camera.position.copy(targetPos).add(offset);
    camera.lookAt(targetPos);
    syncAnglesFromCamera();
  }

  function enter() {
    savedPos.copy(camera.position);
    savedQuat.copy(camera.quaternion);
    syncAnglesFromCamera();
    keys.clear();
    isDragging = false;
    state = 'free';
  }

  function exit() {
    if (state !== 'free') return;
    state = 'returning';
    isDragging = false;
    keys.clear();
    returnT = 0;

    // Build cubic Bézier return path from current free-cam position back to savedPos
    rP0.copy(camera.position);
    rP3.copy(savedPos);
    const dist = rP0.distanceTo(rP3);
    const lift = Math.min(dist * 0.25, 40);

    rP1.copy(rP0).lerp(rP3, 0.33);
    rP1.y += lift;
    rP2.copy(rP0).lerp(rP3, 0.66);
    rP2.y += lift * 0.5;

    startQuat.copy(camera.quaternion);
  }

  function update(dt) {
    if (state === 'off') return;

    if (state === 'returning') {
      returnT = Math.min(1, returnT + dt / RETURN_DURATION);
      const t = returnT * returnT * (3 - 2 * returnT); // smoothstep

      evalCubicBezier(rP0, rP1, rP2, rP3, t, tempPos);
      camera.position.copy(tempPos);
      camera.quaternion.slerpQuaternions(startQuat, savedQuat, t);

      if (returnT >= 1) {
        camera.position.copy(savedPos);
        camera.quaternion.copy(savedQuat);
        state = 'off';
      }
      return;
    }

    // Free-fly movement: WASD / Arrows, Q/E down/up, Shift for speed boost
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 140 : 30;

    camera.getWorldDirection(forward).normalize();
    right.crossVectors(forward, camera.up).normalize();
    move.set(0, 0, 0);

    if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);
    if (keys.has('KeyE')) move.y += 1;
    if (keys.has('KeyQ')) move.y -= 1;

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed * dt);
      camera.position.add(move);
    }
  }

  return {
    get active() {
      return state !== 'off';
    },
    get isReturning() {
      return state === 'returning';
    },
    enter,
    exit,
    focusOn,
    update,
  };
}