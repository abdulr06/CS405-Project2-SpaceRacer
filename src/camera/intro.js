import * as THREE from 'three/webgpu';
import { evalCubicBezier } from './bezier.js';

// Zero velocity & acceleration at both start and end (slow drift in -> smooth glide -> gentle settle)
function smootherstep(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function createIntroCamera(camera, ship) {
  const duration = 3.2; // seconds total (1.6s per segment)
  let elapsed = 0;

  // S2(a): 2-segment piecewise cubic Bézier path, C1 continuous at the joint
  // Segment 0: Wide cinematic approach from deep space
  const seg0 = {
    p0: new THREE.Vector3(-18, 14, 75),
    p1: new THREE.Vector3(-16, 11.5, 60),
    p2: new THREE.Vector3(-10, 8.0, 44),
    p3: new THREE.Vector3(-5, 5.5, 32), // Joint
  };

  // Segment 1: Alignment sweep into exact CHASE_OFFSET (0, 2.5, 8.0)
  // C0 continuity: q0 = p3
  // C1 continuity (equal segment durations): q1 = p3 + (p3 - p2) = 2*p3 - p2
  const seg1 = {
    p0: seg0.p3.clone(),
    p1: seg0.p3.clone().multiplyScalar(2).sub(seg0.p2),
    p2: new THREE.Vector3(-0.5, 2.8, 12.5),
    p3: new THREE.Vector3(0, 2.5, 8.0),
  };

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
    camera.position.copy(seg0.p0);
    camera.lookAt(lookStart);
  }

  // Returns true once the piecewise fly-in finishes
  function updateFlyIn(dt) {
    elapsed = Math.min(elapsed + dt, duration);
    const rawT = elapsed / duration;
    const t = smootherstep(rawT);

    // 1. Evaluate piecewise cubic Bézier (t in [0, 0.5] -> seg0, [0.5, 1] -> seg1)
    if (t < 0.5) {
      const localT = t * 2;
      evalCubicBezier(seg0.p0, seg0.p1, seg0.p2, seg0.p3, localT, tempCamPos);
    } else {
      const localT = (t - 0.5) * 2;
      evalCubicBezier(seg1.p0, seg1.p1, seg1.p2, seg1.p3, localT, tempCamPos);
    }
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
      camera.position.copy(seg1.p3);
      camera.lookAt(lookEnd);
      return true;
    }
    return false;
  }

  return { reset, updateIdle, updateFlyIn };
}