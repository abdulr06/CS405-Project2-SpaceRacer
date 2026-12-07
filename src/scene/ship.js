import * as THREE from 'three/webgpu';
import { createShipPBRMaps } from '../textures/pbrMaps.js';

export function createShip() {
  // Level 0: Root group (world position & corridor bounds)
  const root = new THREE.Group();
  root.name = 'ShipRoot';

  const shipMaps = createShipPBRMaps(512);

  // Material setup matching image_5.png
  const primaryMat = new THREE.MeshStandardMaterial({
    color: 0xb8c4cc, // Cool tactical light-slate (less blown-out under starlight)
    map: shipMaps.map,
    normalMap: shipMaps.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: shipMaps.roughnessMap,
    roughness: 0.9,
    metalness: 0.45,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: 0x1a222d, // Dark gunmetal chassis
    map: shipMaps.map,
    normalMap: shipMaps.normalMap,
    roughnessMap: shipMaps.roughnessMap,
    roughness: 0.85,
    metalness: 0.6,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x2b3618, // Dark tactical olive-charcoal armor (matches HUD vibe)
    map: shipMaps.map,
    normalMap: shipMaps.normalMap,
    roughnessMap: shipMaps.roughnessMap,
    roughness: 0.8,
    metalness: 0.5,
    emissive: new THREE.Color(0xd4ff00),
    emissiveMap: shipMaps.emissiveMap,
    emissiveIntensity: 0.8,
  });

  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.9,
    roughness: 0.12,
  });

  const glowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xd4ff00).multiplyScalar(2.6), // Exact match to lasers & HUD
    toneMapped: false,
  });

  // Level 1: Core angular chassis
  const hull = new THREE.Group();
  hull.name = 'Hull';
  root.add(hull);

  // Upper Main Cab (faceted look)
  const cabGeo = new THREE.CylinderGeometry(0.85, 1.25, 3.4, 6);
  cabGeo.rotateX(Math.PI / 2);
  const cab = new THREE.Mesh(cabGeo, primaryMat);
  cab.position.set(0, 0.35, 0.2);
  cab.scale.set(1.15, 0.75, 1);
  hull.add(cab);

  // Upper Fuselage (Top cover)
  const topCoverGeo = new THREE.BoxGeometry(1.2, 0.5, 2.2);
  const topCover = new THREE.Mesh(topCoverGeo, primaryMat);
  topCover.position.set(0, 0.75, -0.2);
  hull.add(topCover);

  // Raised Angular Cockpit
  const cockpitGeo = new THREE.ConeGeometry(0.75, 1.4, 4);
  cockpitGeo.rotateX(Math.PI / 2);
  const cockpit = new THREE.Mesh(cockpitGeo, canopyMat);
  cockpit.position.set(0, 0.85, 0.5);
  cockpit.scale.set(1.1, 0.55, 1);
  hull.add(cockpit);

  // Lower Dark Heavy Chassis
  const lowerGeo = new THREE.BoxGeometry(1.6, 0.7, 3.0);
  const lower = new THREE.Mesh(lowerGeo, secondaryMat);
  lower.position.set(0, -0.2, -0.15);
  hull.add(lower);

  // Front glowing utility element (green headlight strip)
  const headlightGeo = new THREE.BoxGeometry(0.45, 0.18, 0.1);
  const headlight = new THREE.Mesh(headlightGeo, glowMat);
  headlight.position.set(0, 0.15, -1.4);
  hull.add(headlight);

  // Level 2: Distinct swept flanking Wing assemblies (L & R)
  const wingYScale = 1.0;
  const wingAngleZ = 0.22;

  const leftWingAssemble = new THREE.Group();
  leftWingAssemble.position.set(-1.8, -0.15, -0.2);
  leftWingAssemble.rotation.z = wingAngleZ;
  leftWingAssemble.name = 'LeftWing';
  hull.add(leftWingAssemble);

  const rightWingAssemble = new THREE.Group();
  rightWingAssemble.position.set(1.8, -0.15, -0.2);
  rightWingAssemble.rotation.z = -wingAngleZ;
  rightWingAssemble.name = 'RightWing';
  hull.add(rightWingAssemble);

  // Wings inner bridge
  const bridgeGeo = new THREE.BoxGeometry(1.1, 0.45, 1.2);
  const leftBridge = new THREE.Mesh(bridgeGeo, accentMat);
  leftBridge.position.set(0.6, 0, 0);
  leftWingAssemble.add(leftBridge);

  const rightBridge = new THREE.Mesh(bridgeGeo, accentMat);
  rightBridge.position.set(-0.6, 0, 0);
  rightWingAssemble.add(rightBridge);

  // Level 3: Outer angular thruster frames (Pods)
  const podGeo = new THREE.BoxGeometry(0.9, 1.35, 1.6);

  const leftPod = new THREE.Mesh(podGeo, primaryMat);
  leftPod.position.set(-0.4, 0, -0.2);
  leftWingAssemble.add(leftPod);

  const rightPod = new THREE.Mesh(podGeo, primaryMat);
  rightPod.position.set(0.4, 0, -0.2);
  rightWingAssemble.add(rightPod);

  // Outer panel accent plating
  const outerPanelGeo = new THREE.BoxGeometry(0.12, 1.2, 1.5);
  const leftOuter = new THREE.Mesh(outerPanelGeo, accentMat);
  leftOuter.position.set(-0.52, 0, 0);
  leftPod.add(leftOuter);

  const rightOuter = new THREE.Mesh(outerPanelGeo, accentMat);
  rightOuter.position.set(0.52, 0, 0);
  rightPod.add(rightOuter);

  // Up/down stabilizers (fins) Sweeping out
  const finGeo = new THREE.BoxGeometry(0.15, 1.6, 0.95);
  // shear/deform into sweeping shapes
  finGeo.translate(0, 0.35, -0.1);

  const leftUpFin = new THREE.Mesh(finGeo, primaryMat);
  leftUpFin.position.set(-0.25, 0.65, 0);
  leftUpFin.rotation.z = 0.45;
  leftPod.add(leftUpFin);

  const leftDownFin = new THREE.Mesh(finGeo, primaryMat);
  leftDownFin.position.set(-0.25, -0.65, 0);
  leftDownFin.rotation.z = -0.45;
  leftDownFin.rotation.y = Math.PI;
  leftPod.add(leftDownFin);

  const rightUpFin = new THREE.Mesh(finGeo, primaryMat);
  rightUpFin.position.set(0.25, 0.65, 0);
  rightUpFin.rotation.z = -0.45;
  rightPod.add(rightUpFin);

  const rightDownFin = new THREE.Mesh(finGeo, primaryMat);
  rightDownFin.position.set(0.25, -0.65, 0);
  rightDownFin.rotation.z = 0.45;
  rightDownFin.rotation.y = Math.PI;
  rightPod.add(rightDownFin);

  // Visible engine face glow panels
  const faceGeo = new THREE.PlaneGeometry(0.5, 0.95);
  faceGeo.rotateY(Math.PI / 2);

  const leftGlowFace = new THREE.Mesh(faceGeo, glowMat);
  leftGlowFace.position.set(-0.53, 0, 0);
  leftPod.add(leftGlowFace);

  const rightGlowFace = new THREE.Mesh(faceGeo, glowMat);
  rightGlowFace.position.set(0.53, 0, 0);
  rightPod.add(rightGlowFace);

  // Level 4: Engine Flame mesh attached back of pods for animations
  const flameGeo = new THREE.ConeGeometry(0.26, 1.35, 8);
  flameGeo.rotateX(Math.PI / 2); // point backward

  const leftFlame = new THREE.Mesh(flameGeo, glowMat);
  leftFlame.position.set(0, 0, 1.2);
  leftPod.add(leftFlame);

  const rightFlame = new THREE.Mesh(flameGeo, glowMat);
  rightFlame.position.set(0, 0, 1.2);
  rightPod.add(rightFlame);

  const flames = [leftFlame, rightFlame];

  // Flight state & Controls (Standard flight)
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
    radius: 2.2,
    invulnTimer: 0,
  };

  const keys = new Set();
  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function triggerHit() {
    state.invulnTimer = 2.0;
  }

  function update(dt) {
    if (dt === 0) return;
    state.time += dt;

    // Speed control
    const accelZ = 35;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) {
      state.speed = Math.min(state.maxSpeed, state.speed + accelZ * dt);
    } else if (keys.has('KeyC') || keys.has('ControlLeft')) {
      state.speed = Math.max(state.minSpeed, state.speed - accelZ * dt);
    } else {
      state.speed += (20 - state.speed) * Math.min(1, 2.2 * dt);
    }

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

    const damp = Math.exp(-state.dragXY * dt);
    state.vx *= damp;
    state.vy *= damp;

    root.position.x += state.vx * dt;
    root.position.y += state.vy * dt;

    const distFromAxis = Math.hypot(root.position.x, root.position.y);
    if (distFromAxis > state.maxRadius) {
      const excess = distFromAxis - state.maxRadius;
      const nx = root.position.x / distFromAxis;
      const ny = root.position.y / distFromAxis;
      state.vx -= nx * excess * 8 * dt;
      state.vy -= ny * excess * 8 * dt;
    }

    // Dynamic visual banking driven by input
    const targetRoll = THREE.MathUtils.clamp(-state.vx * 0.032, -0.65, 0.65);
    const targetPitch = THREE.MathUtils.clamp(state.vy * 0.018, -0.35, 0.35);
    hull.rotation.z += (targetRoll - hull.rotation.z) * Math.min(1, 10 * dt);
    hull.rotation.x += (targetPitch - hull.rotation.x) * Math.min(1, 10 * dt);

    // Invulnerability blinking
    if (state.invulnTimer > 0) {
      state.invulnTimer = Math.max(0, state.invulnTimer - dt);
      root.visible = Math.floor(state.invulnTimer * 14) % 2 === 0;
    } else {
      root.visible = true;
    }

    // Animate rear flame scale
    const speedRatio = (state.speed - state.minSpeed) / (state.maxSpeed - state.minSpeed);
    const flicker = 0.85 + 0.3 * Math.sin(state.time * 45);
    const flameScaleY = (0.7 + speedRatio * 1.2) * flicker;
    for (const flame of flames) {
      flame.scale.set(1, 1, flameScaleY);
    }
  }

  function reset() {
    root.position.set(0, 0, 0);
    hull.rotation.set(0, 0, 0);
    state.speed = 20;
    state.vx = 0;
    state.vy = 0;
    state.invulnTimer = 0;
    root.visible = true;
  }

  return { root, hull, state, update, triggerHit, reset };
}