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