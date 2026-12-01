import * as THREE from 'three/webgpu';

export function evalCubicBezier(p0, p1, p2, p3, t, out = new THREE.Vector3()) {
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

// Derivative B'(t) divided by duration gives world velocity for C1 joints
export function evalCubicBezierTangent(p0, p1, p2, p3, t, out = new THREE.Vector3()) {
  const u = 1 - t;
  out.set(0, 0, 0)
    .addScaledVector(p1.clone().sub(p0), 3 * u * u)
    .addScaledVector(p2.clone().sub(p1), 6 * u * t)
    .addScaledVector(p3.clone().sub(p2), 3 * t * t);
  return out;
}