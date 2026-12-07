import * as THREE from 'three/webgpu';
import {
  positionLocal,
  normalize,
  atan,
  asin,
  clamp,
  vec2,
  float,
  fract,
  dFdx,
  dFdy,
  abs,
  select,
  texture,
} from 'three/tsl';

export function createPlanet(radius = 120) {
  const loader = new THREE.TextureLoader();
  const planetTex = loader.load('/textures/planet_2k.jpg');
  planetTex.colorSpace = THREE.SRGBColorSpace; // T1: sRGB for color maps
  planetTex.wrapS = THREE.RepeatWrapping;
  planetTex.wrapT = THREE.ClampToEdgeWrapping;
  planetTex.generateMipmaps = true; // T5: mipmaps enabled for distant viewing
  planetTex.minFilter = THREE.LinearMipmapLinearFilter;
  planetTex.magFilter = THREE.LinearFilter;
  planetTex.anisotropy = 8;

  // T2: Spherical UV mapping computed from object-space position in TSL
  const dir = normalize(positionLocal);

  // u in [0, 1] from atan2(z, x); v in [0, 1] from asin(y)
  const u = atan(dir.z, dir.x).div(float(Math.PI * 2)).add(0.5);
  const v = asin(clamp(dir.y, -1.0, 1.0)).div(float(Math.PI)).add(0.5);

  // Seam fix: avoid mipmap jump at the antimeridian by choosing the smaller u derivative
  const uShifted = fract(u.add(0.5));
  const dudx = select(abs(dFdx(u)).lessThan(abs(dFdx(uShifted))), dFdx(u), dFdx(uShifted));
  const dudy = select(abs(dFdy(u)).lessThan(abs(dFdy(uShifted))), dFdy(u), dFdy(uShifted));
  const dvdx = dFdx(v);
  const dvdy = dFdy(v);

  const sphUV = vec2(u, v);
  const dUVdx = vec2(dudx, dvdx);
  const dUVdy = vec2(dudy, dvdy);

  // Sample with explicit seam-free derivatives (.grad -> WGSL textureSampleGrad)
  const mat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.88,
    metalness: 0.05,
  });
  mat.colorNode = texture(planetTex, sphUV).grad(dUVdx, dUVdy);

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), mat);
  mesh.name = 'TargetPlanet';
  mesh.position.set(0, 0, -2400);

  function update(dt) {
    if (dt === 0) return;
    mesh.rotation.y += 0.12 * dt;
  }

  return { mesh, radius, update };
}