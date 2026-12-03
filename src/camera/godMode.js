import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createGodMode(camera, domElement) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxDistance = 3500;
  controls.minDistance = 4;
  controls.enabled = false;

  let active = false;
  const keys = new Set();

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
  });

  function focusOn(targetPos, offset = new THREE.Vector3(14, 7, 16)) {
    controls.target.copy(targetPos);
    camera.position.copy(targetPos).add(offset);
    controls.update();
  }

  function enter(shipPos) {
    active = true;
    controls.enabled = true;
    keys.clear();
    focusOn(shipPos, new THREE.Vector3(14, 6, 14));
  }

  function exit() {
    active = false;
    controls.enabled = false;
    keys.clear();
  }

  function update(dt = 0.016) {
    if (!active) return;

    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 280 : 80;

    camera.getWorldDirection(forward).normalize();
    right.crossVectors(forward, camera.up).normalize();
    move.set(0, 0, 0);

    // Forward / Backward
    if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);

    // Strafe Left / Right
    if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);

    // Vertical Up / Down
    if (keys.has('KeyE') || keys.has('Space')) move.y += 1;
    if (keys.has('KeyQ') || keys.has('ControlLeft')) move.y -= 1;

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed * dt);
      // Move both camera and orbit target together so mouse orbiting stays centered
      camera.position.add(move);
      controls.target.add(move);
    }

    controls.update();
  }

  return {
    get active() {
      return active;
    },
    enter,
    exit,
    focusOn,
    update,
  };
}