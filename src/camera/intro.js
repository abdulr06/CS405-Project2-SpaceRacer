import * as THREE from 'three/webgpu';

function evalCubicBezier(p0, p1, p2, p3, t, out) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  out.set(0, 0, 0)
    .addScaledVector(p0, uuu)
    .addScaledVector(p1, 3 * uu * t)
    .addScaledVector(p2, 3 * u * tt)
    .addScaledVector(p3, ttt);
  return out;
}

// Zero velocity & acceleration at both start and end (slow drift in -> smooth glide -> gentle settle)
function smootherstep(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function createIntroCamera(camera, ship) {
  const duration = 2.6; // seconds
  let elapsed = 0;

  // Camera: starts far out, aligns smoothly behind the ship, settles on exact CHASE_OFFSET (0, 2.5, 8.0)
  const camP0 = new THREE.Vector3(-18, 14, 75);
  const camP1 = new THREE.Vector3(-12, 9.5, 48);
  const camP2 = new THREE.Vector3(-1.5, 3.0, 12.5);
  const camP3 = new THREE.Vector3(0, 2.5, 8.0);

  // Ship: starts off-screen bottom-right, glides smoothly into (0, 0, 0)
  const shipStart = new THREE.Vector3(18, -10, 32);
  const shipEnd = new THREE.Vector3(0, 0, 0);

  const lookStart = new THREE.Vector3(0, 0, -90);
  const lookEnd = new THREE.Vector3(0, 0.5, -35); // Exact LOOK_AHEAD

  const tempCamPos = new THREE.Vector3();
  const tempLook = new THREE.Vector3();

  function reset() {
    elapsed = 0;
    ship.root.position.copy(shipStart);
    ship.root.rotation.set(0, 0, 0);
  }

  function updateIdle() {
    ship.root.position.copy(shipStart);
    camera.position.copy(camP0);
    camera.lookAt(lookStart);
  }

  // Returns true once the fly-in finishes
  function updateFlyIn(dt) {
    elapsed = Math.min(elapsed + dt, duration);
    const rawT = elapsed / duration;
    const t = smootherstep(rawT);

    // 1. Camera glides smoothly from far out into exact chase position
    evalCubicBezier(camP0, camP1, camP2, camP3, t, tempCamPos);
    camera.position.copy(tempCamPos);

    tempLook.lerpVectors(lookStart, lookEnd, t);
    camera.lookAt(tempLook);

    // 2. Ship enters from bottom-right and levels out cleanly at (0, 0, 0)
    ship.root.position.lerpVectors(shipStart, shipEnd, t);
    ship.root.rotation.z = Math.sin(rawT * Math.PI) * 0.22;
    ship.root.rotation.x = (1 - t) * 0.08;

    if (elapsed >= duration) {
      ship.root.position.copy(shipEnd);
      ship.root.rotation.set(0, 0, 0);
      camera.position.copy(camP3);
      camera.lookAt(lookEnd);
      return true;
    }
    return false;
  }

  return { reset, updateIdle, updateFlyIn };
}