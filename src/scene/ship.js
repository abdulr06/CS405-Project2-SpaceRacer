import * as THREE from 'three/webgpu';

export function createShip() {
  // Level 0: Root group (handles world position and flight corridor bounds)
  const root = new THREE.Group();
  root.name = 'ShipRoot';

  // Level 1: Hull (handles visual banking/pitching when steering)
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.7,
    roughness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    metalness: 0.5,
    roughness: 0.35,
  });
  const cockpitMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.9,
    roughness: 0.1,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
  });

  const hull = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.2, 6), hullMat);
  hull.rotation.x = -Math.PI / 2;
  hull.name = 'Hull';
  root.add(hull);

  // Cockpit canopy attached to hull
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), cockpitMat);
  cockpit.scale.set(0.85, 1.5, 0.7);
  cockpit.position.set(0, 0.2, 0.45);
  hull.add(cockpit);

  // Level 2: Left & Right Wings -> Level 3: Engine Pods -> Level 4: Animated Flames
  const flames = [];
  const wingGeo = new THREE.BoxGeometry(2.6, 1.4, 0.14);
  const podGeo = new THREE.CylinderGeometry(0.28, 0.34, 1.4, 12);
  const flameGeo = new THREE.ConeGeometry(0.24, 1.1, 10);

  [-1, 1].forEach((side) => {
    // Level 2: Wing
    const wing = new THREE.Mesh(wingGeo, accentMat);
    wing.position.set(side * 1.4, -0.7, 0);
    wing.rotation.z = side * 0.18;
    wing.name = side < 0 ? 'LeftWing' : 'RightWing';
    hull.add(wing);

    // Level 3: Engine Pod (child of Wing)
    const pod = new THREE.Mesh(podGeo, hullMat);
    pod.position.set(side * 0.4, -0.3, -0.2);
    pod.name = side < 0 ? 'LeftEnginePod' : 'RightEnginePod';
    wing.add(pod);

    // Level 4: Thruster Flame (child of Engine Pod — animated every frame)
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(0, -1.2, 0);
    flame.rotation.x = Math.PI; // point backward
    flame.name = side < 0 ? 'LeftFlame' : 'RightFlame';
    pod.add(flame);
    flames.push(flame);
  });

  // Flight state (G1: continuous forward motion, minSpeed > 0)
  const state = {
    speed: 22,
    minSpeed: 12,
    maxSpeed: 48,
    steerSpeed: 24,
    boundsX: 35,
    boundsY: 22,
    time: 0,
    radius: 2.0, // Bounding sphere radius for G5 collisions
  };

  // Keyboard input tracking
  const keys = new Set();
  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function update(dt) {
    if (dt === 0) return;
    state.time += dt;

    // Speed control: Shift = boost, C / ControlLeft = brake (never stops)
    const accel = 30;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) {
      state.speed = Math.min(state.maxSpeed, state.speed + accel * dt);
    } else if (keys.has('KeyC') || keys.has('ControlLeft')) {
      state.speed = Math.max(state.minSpeed, state.speed - accel * dt);
    } else {
      // Gently settle back toward cruise speed (22)
      state.speed += (22 - state.speed) * Math.min(1, 2.0 * dt);
    }

    // Continuous forward flight toward planet (-Z)
    root.position.z -= state.speed * dt;

    // Horizontal & vertical steering (WASD or Arrow keys)
    let moveX = 0;
    let moveY = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveY += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveY -= 1;

    root.position.x = THREE.MathUtils.clamp(
      root.position.x + moveX * state.steerSpeed * dt,
      -state.boundsX,
      state.boundsX
    );
    root.position.y = THREE.MathUtils.clamp(
      root.position.y + moveY * state.steerSpeed * dt,
      -state.boundsY,
      state.boundsY
    );

    // Smooth visual banking and pitching on the hull
    const targetRoll = -moveX * 0.45;
    const targetPitch = -Math.PI / 2 + moveY * 0.25;
    hull.rotation.y += (targetRoll - hull.rotation.y) * Math.min(1, 8 * dt);
    hull.rotation.x += (targetPitch - hull.rotation.x) * Math.min(1, 8 * dt);

    // Animate engine flames based on speed + high-frequency flicker (S1)
    const speedRatio = (state.speed - state.minSpeed) / (state.maxSpeed - state.minSpeed);
    const flicker = 0.85 + 0.3 * Math.sin(state.time * 45);
    const flameScaleY = (0.7 + speedRatio * 1.1) * flicker;
    for (const flame of flames) {
      flame.scale.set(1, flameScaleY, 1);
    }
  }

  function reset() {
    root.position.set(0, 0, 0);
    hull.rotation.set(-Math.PI / 2, 0, 0);
    state.speed = 22;
  }

  return { root, hull, state, update, reset };
}