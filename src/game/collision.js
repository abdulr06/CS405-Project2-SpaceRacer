import * as THREE from 'three/webgpu';

const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _closest = new THREE.Vector3();

export function checkShipAsteroidCollisions(ship, asteroids) {
  if (ship.state.invulnTimer > 0) return false;

  const shipPos = ship.root.position;
  const shipR = ship.state.radius;

  for (let i = 0; i < asteroids.items.length; i++) {
    const a = asteroids.items[i];
    if (!a.alive) continue;

    // Bounding sphere test: |c1 - c2| < r1 + r2
    const distSq = shipPos.distanceToSquared(a.pos);
    const minDist = shipR + a.radius;
    if (distSq < minDist * minDist) {
      asteroids.destroy(i);
      ship.triggerHit();
      return true;
    }
  }
  return false;
}

// G4: Ray-segment vs. sphere test (prevents fast bolts from tunneling between frames)
export function segmentIntersectsSphere(p0, p1, center, radius) {
  _ab.subVectors(p1, p0);
  const abLenSq = _ab.lengthSq();

  if (abLenSq < 1e-8) {
    return p0.distanceToSquared(center) <= radius * radius;
  }

  // Project sphere center onto the segment, clamped to [0, 1]
  _ac.subVectors(center, p0);
  const t = THREE.MathUtils.clamp(_ac.dot(_ab) / abLenSq, 0, 1);

  _closest.copy(p0).addScaledVector(_ab, t);
  return _closest.distanceToSquared(center) <= radius * radius;
}