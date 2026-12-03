import * as THREE from 'three/webgpu';
import { evalCubicBezier } from './bezier.js';

export function createCameraController(camera, ship) {
  const CHASE_OFFSET = new THREE.Vector3(0, 2.5, 8.0);
  const COCKPIT_OFFSET = new THREE.Vector3(0, 0.75, -0.4);
  const LOOK_AHEAD = new THREE.Vector3(0, 0.5, -35);

  let mode = 'chase'; // 'chase' | 'cockpit' | 'transition'
  let targetMode = 'chase';
  let transT = 0;
  const transDuration = 0.75;

  // Local-frame transition curve control points
  const tP0 = new THREE.Vector3();
  const tP1 = new THREE.Vector3();
  const tP2 = new THREE.Vector3();
  const tP3 = new THREE.Vector3();

  // Chase camera state (world space)
  const camPos = new THREE.Vector3(0, 4.2, 13.5);
  const camVel = new THREE.Vector3();
  const lookPos = new THREE.Vector3(0, 0, -35);
  const lookVel = new THREE.Vector3();

  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const nextPos = new THREE.Vector3();
  const nextLook = new THREE.Vector3();

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyV' && mode !== 'transition') {
      startTransition(mode === 'chase' ? 'cockpit' : 'chase');
    }
  });

  function startTransition(nextMode) {
    targetMode = nextMode;
    mode = 'transition';
    transT = 0;

    // Define transition curve in ship's local frame so endpoint moves with ship (S2)
    tP0.copy(camPos).sub(ship.root.position);
    tP3.copy(nextMode === 'cockpit' ? COCKPIT_OFFSET : CHASE_OFFSET);

    // Arc slightly upward/outward for a smooth C1 feel
    tP1.copy(tP0).lerp(tP3, 0.33).add(new THREE.Vector3(0, 1.5, 0));
    tP2.copy(tP0).lerp(tP3, 0.66).add(new THREE.Vector3(0, 1.0, 0));
  }

  function update(dt) {
    if (dt === 0) return;

    // Dynamic FOV kick when boosting
    const speedRatio =
      (ship.state.speed - ship.state.minSpeed) /
      (ship.state.maxSpeed - ship.state.minSpeed);
    const targetFov = 56 + speedRatio * 6;
    camera.fov += (targetFov - camera.fov) * Math.min(1, 5 * dt);
    camera.updateProjectionMatrix();

    if (mode === 'transition') {
      transT = Math.min(1, transT + dt / transDuration);
      evalCubicBezier(tP0, tP1, tP2, tP3, transT, nextPos);
      camPos.copy(ship.root.position).add(nextPos);
      camera.position.copy(camPos);

      desiredLook.copy(ship.root.position).add(LOOK_AHEAD);
      camera.lookAt(desiredLook);

      if (transT >= 1) {
        mode = targetMode;
        camVel.set(0, 0, -ship.state.speed);
      }
      return;
    }

    if (mode === 'cockpit') {
      camPos.copy(ship.root.position).add(COCKPIT_OFFSET);
      camera.position.copy(camPos);
      desiredLook.copy(ship.root.position).add(LOOK_AHEAD);
      camera.lookAt(desiredLook);
      return;
    }

    // Chase mode: rebuild short-horizon cubic Bézier with C1 velocity continuity (S2)
    const T = 0.22;
  const stepT = Math.min(1, dt / T);

  desiredPos.copy(ship.root.position).add(CHASE_OFFSET);
  desiredPos.x -= ship.state.vx * 0.05;
  desiredPos.y -= ship.state.vy * 0.04;

  p1.copy(camPos).addScaledVector(camVel, T / 3);
  p2.copy(desiredPos);

  evalCubicBezier(camPos, p1, p2, desiredPos, stepT, nextPos);
  camVel.copy(nextPos).sub(camPos).divideScalar(dt);
  camPos.copy(nextPos);

  desiredLook.copy(ship.root.position).add(LOOK_AHEAD);
  desiredLook.x += ship.state.vx * 0.12;
  desiredLook.y += ship.state.vy * 0.08;

  p1.copy(lookPos).addScaledVector(lookVel, T / 3);
  p2.copy(desiredLook);
  evalCubicBezier(lookPos, p1, p2, desiredLook, stepT, nextLook);
  lookVel.copy(nextLook).sub(lookPos).divideScalar(dt);
  lookPos.copy(nextLook);

    // Look-at target also trails along a cubic Bézier curve
    desiredLook.copy(ship.root.position).add(LOOK_AHEAD);
    desiredLook.x += ship.state.vx * 0.35;
    desiredLook.y += ship.state.vy * 0.25;

    p1.copy(lookPos).addScaledVector(lookVel, T / 3);
    p2.copy(desiredLook);
    evalCubicBezier(lookPos, p1, p2, desiredLook, stepT, nextLook);
    lookVel.copy(nextLook).sub(lookPos).divideScalar(dt);
    lookPos.copy(nextLook);

    camera.position.copy(camPos);
    camera.lookAt(lookPos);
  }

  function reset() {
    mode = 'chase';
    camPos.copy(ship.root.position).add(CHASE_OFFSET);
    camVel.set(0, 0, -ship.state.speed);
    lookPos.copy(ship.root.position).add(LOOK_AHEAD);
    lookVel.set(0, 0, -ship.state.speed);
  }

  function sync() {
  // Reset internal chase state to the exact current ship + CHASE_OFFSET
  // (Use whatever internal position/velocity variable names you have in controller.js)
  currentPos.copy(ship.root.position).add(CHASE_OFFSET);
  currentVel.set(0, 0, 0);
  camera.position.copy(currentPos);
  camera.lookAt(ship.root.position.clone().add(LOOK_AHEAD));
}

  return { update, reset, getMode: () => mode };
}   