import * as THREE from 'three/webgpu';
import { createShipPBRMaps } from '../textures/pbrMaps.js';

export function createShip() {
  // Level 0: Root group (handles world position and flight corridor bounds)
  const root = new THREE.Group();
  root.name = 'ShipRoot';

  // Level 1: Hull (handles visual banking/pitching when steering)
  const shipMaps = createShipPBRMaps(512);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x1e2420,
    map: shipMaps.map,
    normalMap: shipMaps.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: shipMaps.roughnessMap,
    roughness: 1.0, // Multiplied by roughnessMap
    metalness: 0.75,
    emissive: new THREE.Color(0xd4ff00),
    emissiveMap: shipMaps.emissiveMap,
    emissiveIntensity: 0.9,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x1a2614,
    map: shipMaps.map,
    normalMap: shipMaps.normalMap,
    roughnessMap: shipMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.55,
    emissive: new THREE.Color(0xd4ff00),
    emissiveMap: shipMaps.emissiveMap,
    emissiveIntensity: 1.2,
  });
  const cockpitMat = new THREE.MeshStandardMaterial({
    color: 0xd4ff00,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.5,
    metalness: 0.35,
    roughness: 0.12,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xd4ff00).multiplyScalar(2.2),
    toneMapped: false,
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

  // Flight state (G1 + G5)
  const state = {
    speed: 20,
    minSpeed: 8,
    maxSpeed: 30,
    vx: 0,
    vy: 0,
    accelXY: 38,
    dragXY: 5.5,
    maxRadius: 48,
    time: 0,
    radius: 2.0,
    invulnTimer: 0,
  };

  const keys = new Set();
  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function triggerHit() {
    state.invulnTimer = 2.0; // G5: 2s invulnerability
  }

  function update(dt) {
    if (dt === 0) return;
    state.time += dt;

    // Speed control: Shift = boost, C / Ctrl = brake
    const accelZ = 35;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) {
      state.speed = Math.min(state.maxSpeed, state.speed + accelZ * dt);
    } else if (keys.has('KeyC') || keys.has('ControlLeft')) {
      state.speed = Math.max(state.minSpeed, state.speed - accelZ * dt);
    } else {
      state.speed += (20 - state.speed) * Math.min(1, 2.2 * dt);
    }

    // Continuous forward flight (-Z)
    root.position.z -= state.speed * dt;

    // Smooth inertial steering
    let inputX = 0;
    let inputY = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) inputX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) inputX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) inputY += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) inputY -= 1;

    state.vx += inputX * state.accelXY * dt;
    state.vy += inputY * state.accelXY * dt;

    // Exponential damping for fluid momentum
    const damp = Math.exp(-state.dragXY * dt);
    state.vx *= damp;
    state.vy *= damp;

    root.position.x += state.vx * dt;
    root.position.y += state.vy * dt;

    // Soft radial pull-back near outer edge (no hard box wall)
    const distFromAxis = Math.hypot(root.position.x, root.position.y);
    if (distFromAxis > state.maxRadius) {
      const excess = distFromAxis - state.maxRadius;
      const nx = root.position.x / distFromAxis;
      const ny = root.position.y / distFromAxis;
      state.vx -= nx * excess * 8 * dt;
      state.vy -= ny * excess * 8 * dt;
    }

    // Dynamic banking & pitching driven by actual velocity
    const targetRoll = THREE.MathUtils.clamp(-state.vx * 0.032, -0.65, 0.65);
    const targetPitch = -Math.PI / 2 + THREE.MathUtils.clamp(state.vy * 0.018, -0.35, 0.35);
    hull.rotation.y += (targetRoll - hull.rotation.y) * Math.min(1, 10 * dt);
    hull.rotation.x += (targetPitch - hull.rotation.x) * Math.min(1, 10 * dt);

    // Invulnerability blinking (G5)
    if (state.invulnTimer > 0) {
      state.invulnTimer = Math.max(0, state.invulnTimer - dt);
      root.visible = Math.floor(state.invulnTimer * 14) % 2 === 0;
    } else {
      root.visible = true;
    }

    // Animate engine flames (S1)
    const speedRatio = (state.speed - state.minSpeed) / (state.maxSpeed - state.minSpeed);
    const flicker = 0.85 + 0.3 * Math.sin(state.time * 45);
    const flameScaleY = (0.7 + speedRatio * 1.2) * flicker;
    for (const flame of flames) {
      flame.scale.set(1, flameScaleY, 1);
    }
  }

  function reset() {
    root.position.set(0, 0, 0);
    hull.rotation.set(-Math.PI / 2, 0, 0);
    state.speed = 20;
    state.vx = 0;
    state.vy = 0;
    state.invulnTimer = 0;
    root.visible = true;
  }

  return { root, hull, state, update, triggerHit, reset };

}