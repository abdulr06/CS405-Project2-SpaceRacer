import * as THREE from 'three/webgpu';
import { createAsteroidPBRMaps } from '../textures/pbrMaps.js';

function createRockyGeometry() {
  const geo = new THREE.DodecahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  // Deterministic displacement by vertex direction so shared vertices stay seamless
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 3.7 + v.y * 2.3) * 0.14 +
      Math.cos(v.y * 4.1 - v.z * 3.1) * 0.12;
    v.multiplyScalar(1 + n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createAsteroids(count = 120) {

  const rockMaps = createAsteroidPBRMaps(512);
  const geo = createRockyGeometry();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, // Tinted per-instance via setColorAt
    map: rockMaps.map,
    normalMap: rockMaps.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: rockMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.12,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'AsteroidField';
  mesh.frustumCulled = false; // Field spans the entire route

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const items = [];

  function initField() {
    items.length = 0;
    for (let i = 0; i < count; i++) {
      const z = -100 - Math.random() * 2150;
      // 65% in the navigable hazard zone, 35% wide peripheral space debris
      const isOuter = Math.random() < 0.35;
      const angle = Math.random() * Math.PI * 2;
      const radialDist = isOuter
        ? 55 + Math.random() * 140
        : Math.sqrt(Math.random()) * 52;
      const x = Math.cos(angle) * radialDist;
      const y = Math.sin(angle) * radialDist * 0.75;
      const scale = isOuter ? 3.0 + Math.random() * 7.0 : 1.8 + Math.random() * 4.0;

      // ~40% of asteroids drift laterally
      const drifts = Math.random() < 0.4;
      const vx = drifts ? (Math.random() - 0.5) * 7 : 0;
      const vy = drifts ? (Math.random() - 0.5) * 4 : 0;

      const item = {
        pos: new THREE.Vector3(x, y, z),
        vel: new THREE.Vector3(vx, vy, 0),
        rot: new THREE.Euler(
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2
        ),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 1.4
        ),
        scale,
        radius: scale * 1.05, // Bounding sphere radius for G5 collisions
        alive: true,
      };
      items.push(item);

      // Per-instance colour variation (rocky greys, browns, rust)
      const hue = 0.05 + Math.random() * 0.06;
      const sat = 0.08 + Math.random() * 0.25;
      const light = 0.28 + Math.random() * 0.28;
      color.setHSL(hue, sat, light);
      mesh.setColorAt(i, color);
    }

    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    syncMatrices();
  }

  function syncMatrices() {
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      if (!a.alive) {
        dummy.scale.set(0, 0, 0);
      } else {
        dummy.position.copy(a.pos);
        dummy.rotation.copy(a.rot);
        dummy.scale.setScalar(a.scale);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  function update(dt) {
    if (dt === 0) return;
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      if (!a.alive) continue;

      a.pos.addScaledVector(a.vel, dt);
      // Bounce drifting asteroids inside the corridor
      if (a.pos.x > 42 || a.pos.x < -42) a.vel.x *= -1;
      if (a.pos.y > 26 || a.pos.y < -26) a.vel.y *= -1;

      a.rot.x += a.rotSpeed.x * dt;
      a.rot.y += a.rotSpeed.y * dt;
      a.rot.z += a.rotSpeed.z * dt;
    }
    syncMatrices();
  }

  function destroy(index) {
    items[index].alive = false;
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }

  initField();

  return { mesh, items, update, destroy, reset: initField };
}