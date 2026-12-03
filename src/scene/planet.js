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

// Seamless equirectangular planet texture (2048x1024)
function createPlanetTexture() {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const data = img.data;

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const phi = (0.5 - v) * Math.PI; // +pi/2 (north) to -pi/2 (south)
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const theta = u * Math.PI * 2;

      // Sample 3D unit sphere so the texture wraps seamlessly across u = 0 and u = 1
      const sx = cosPhi * Math.cos(theta);
      const sy = sinPhi;
      const sz = cosPhi * Math.sin(theta);

      // Layered trigonometric fBm for continents, canyons, and highlands
      const n1 =
        Math.sin(sx * 3.1 + sz * 2.4) * Math.cos(sy * 3.5 - sx * 1.7) * 0.5 + 0.5;
      const n2 =
        Math.sin(sx * 7.3 - sy * 5.2 + sz * 6.1) * 0.25 +
        Math.cos(sz * 11.4 + sx * 8.2) * 0.15;
      const elev = Math.max(0, Math.min(1, n1 * 0.72 + n2 * 0.45 + 0.15));

      // Polar ice caps
      const polar = Math.abs(sy) + (n2 * 0.12);

      let r, g, b;
      if (polar > 0.87) {
        // Ice cap
        r = 225; g = 232; b = 240;
      } else if (elev < 0.38) {
        // Deep volcanic basalt basins
        r = 82 + elev * 70;
        g = 44 + elev * 45;
        b = 34 + elev * 30;
      } else if (elev < 0.68) {
        // Rusty terracotta plains
        r = 168 + (elev - 0.38) * 140;
        g = 86 + (elev - 0.38) * 95;
        b = 48 + (elev - 0.38) * 55;
      } else {
        // Dusty ochre highlands
        r = 212 + (elev - 0.68) * 90;
        g = 148 + (elev - 0.68) * 85;
        b = 96 + (elev - 0.68) * 70;
      }

      const idx = (y * w + x) * 4;
      data[idx] = Math.min(255, r);
      data[idx + 1] = Math.min(255, g);
      data[idx + 2] = Math.min(255, b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; // T1: sRGB for color maps
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true; // T5: mipmaps enabled for distant viewing
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  return tex;
}

export function createPlanet(radius = 120) {
  const planetTex = createPlanetTexture();
  // To swap in a downloaded NASA/Solar System Scope equirectangular map later:
  // const planetTex = new THREE.TextureLoader().load('/textures/mars_2k.jpg');
  // planetTex.colorSpace = THREE.SRGBColorSpace;
  // planetTex.wrapS = THREE.RepeatWrapping;

  // T2: Spherical UV mapping computed from object-space position in TSL
  const dir = normalize(positionLocal);

  // u in [0, 1] from atan2(z, x); v in [0, 1] from asin(y)
  const u = atan(dir.z, dir.x).div(float(Math.PI * 2)).add(0.5);
  const v = asin(clamp(dir.y, -1.0, 1.0)).div(float(Math.PI)).add(0.5);

  // Seam fix: u jumps from 1 -> 0 at the antimeridian, causing huge dFdx/dFdy
  // and forcing the GPU to pick the coarsest mip level (a blurry vertical line).
  // Computing a shifted uShifted = fract(u + 0.5) moves the jump to the opposite
  // side of the planet, so we pick whichever derivative has smaller magnitude.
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