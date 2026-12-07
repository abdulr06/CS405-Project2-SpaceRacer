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

function createRingTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Concentric dusty/icy bands matching RingGeometry's planar UVs
  const grad = ctx.createRadialGradient(cx, cy, maxR * 0.52, cx, cy, maxR);
  grad.addColorStop(0.0, 'rgba(215, 195, 165, 0.0)');
  grad.addColorStop(0.12, 'rgba(215, 195, 165, 0.55)');
  grad.addColorStop(0.32, 'rgba(185, 155, 125, 0.25)');
  grad.addColorStop(0.42, 'rgba(100, 85, 70, 0.05)'); // Cassini-style gap
  grad.addColorStop(0.52, 'rgba(225, 205, 180, 0.65)');
  grad.addColorStop(0.78, 'rgba(195, 170, 140, 0.35)');
  grad.addColorStop(1.0, 'rgba(180, 155, 130, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

  const mat = new THREE.MeshStandardNodeMaterial({
    roughness: 0.88,
    metalness: 0.05,
  });
  mat.colorNode = texture(planetTex, sphUV).grad(dUVdx, dUVdy);

  const group = new THREE.Group();
  group.name = 'TargetPlanet';
  group.position.set(0, 0, -2400);

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), mat);
  group.add(sphere);

  // Tilted translucent planetary ring
  const ringMat = new THREE.MeshStandardMaterial({
    map: createRingTexture(512),
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0.0,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 1.35, radius * 2.35, 96), ringMat);
  ring.rotation.x = -Math.PI / 2 + 0.42; // Normal points UP (+Y) toward the star & slightly toward camera
  ring.rotation.y = 0.25;
  ring.rotation.z = 0.2;
  group.add(ring);

  function update(dt) {
    if (dt === 0) return;
    sphere.rotation.y += 0.12 * dt;
  }

  return { mesh: group, radius, update };
}