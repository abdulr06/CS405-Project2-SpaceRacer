import * as THREE from 'three/webgpu';

// Helper: convert a 2D grayscale height array [0..1] into a tangent-space normal map
function heightToNormalTexture(heightData, size, strength = 2.5) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const out = img.data;

  const sample = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heightData[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Central finite differences (dh/dx, dh/dy)
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;

      // Tangent-space normal: (-dh/dx, -dh/dy, 1) normalized
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      // Pack [-1, 1] -> [0, 255]
      const idx = (y * size + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace; // T1/T4: Normal maps MUST be linear
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true; // T5
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  return tex;
}

function finalizeTexture(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  return tex;
}

// Ship hull PBR set: panel seams, rivets, roughness contrast, and glowing cyan vents
export function createShipPBRMaps(size = 512) {
  const height = new Float32Array(size * size);

  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const emissiveCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = emissiveCanvas.width = size;
  albedoCanvas.height = roughCanvas.height = emissiveCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const eCtx = emissiveCanvas.getContext('2d');

  // Clean metallic base
  aCtx.fillStyle = '#cbd5e1';
  aCtx.fillRect(0, 0, size, size);

  // Brushed metal roughness base (~0.30)
  rCtx.fillStyle = 'rgb(78, 78, 78)';
  rCtx.fillRect(0, 0, size, size);

  // Non-emissive black base
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  height.fill(0.75);

  // Subtle horizontal brushed-metal streaks
  for (let i = 0; i < 600; i++) {
    const y = Math.random() * size;
    const x = Math.random() * size;
    const len = 30 + Math.random() * 120;
    const alpha = 0.03 + Math.random() * 0.05;
    aCtx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(30,41,59,${alpha})`;
    aCtx.fillRect(x, y, len, 1.5);

    const rVal = 60 + Math.floor(Math.random() * 45);
    rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.25)`;
    rCtx.fillRect(x, y, len, 2);
  }

  // Sparse, thin sci-fi armor seams (not a heavy 4x4 grid)
  const seams = [size * 0.25, size * 0.75];
  aCtx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
  aCtx.lineWidth = 2;
  rCtx.strokeStyle = 'rgb(190, 190, 190)';
  rCtx.lineWidth = 2;

  for (const p of seams) {
    aCtx.beginPath(); aCtx.moveTo(0, p); aCtx.lineTo(size, p); aCtx.stroke();
    rCtx.beginPath(); rCtx.moveTo(0, p); rCtx.lineTo(size, p); rCtx.stroke();

    const row = Math.floor(p);
    for (let x = 0; x < size; x++) {
      height[row * size + x] = 0.35;
      height[((row + 1) % size) * size + x] = 0.35;
    }
  }

  // Single subtle emissive accent line (used on wings, won't overwhelm the hull)
  eCtx.fillStyle = '#d4ff00';
  eCtx.fillRect(0, size * 0.5 - 2, size, 3);

  return {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: heightToNormalTexture(height, size, 2.0),
    roughnessMap: finalizeTexture(roughCanvas, false),
    emissiveMap: finalizeTexture(emissiveCanvas, true),
  };
}

// Asteroid rocky PBR set: craters + pitted rock (grayscale albedo so instanceColor tints cleanly)
export function createAsteroidPBRMaps(size = 512) {
  const height = new Float32Array(size * size);

  // Layered tileable noise
  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const n =
        Math.sin(u * 3 + v * 2) * 0.25 +
        Math.cos(u * 7 - v * 5) * 0.15 +
        Math.sin(u * 13 + v * 11) * 0.08 +
        Math.cos(u * 23 - v * 19) * 0.05;
      height[y * size + x] = 0.55 + n;
    }
  }

  // Stamp procedural craters into the height map
  const craterCount = 26;
  for (let c = 0; c < craterCount; c++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const rad = 14 + Math.random() * 34;

    for (let dy = -Math.ceil(rad * 1.3); dy <= Math.ceil(rad * 1.3); dy++) {
      for (let dx = -Math.ceil(rad * 1.3); dx <= Math.ceil(rad * 1.3); dx++) {
        const dist = Math.hypot(dx, dy) / rad;
        if (dist > 1.25) continue;

        const wx = ((Math.floor(cx + dx) % size) + size) % size;
        const wy = ((Math.floor(cy + dy) % size) + size) % size;
        const idx = wy * size + wx;

        if (dist < 1.0) {
          // Bowl depression
          height[idx] -= (1 - dist * dist) * 0.35;
        } else {
          // Raised crater rim
          const rim = Math.sin(((dist - 1.0) / 0.25) * Math.PI);
          height[idx] += rim * 0.12;
        }
      }
    }
  }

  // Build albedo & roughness canvases from the height field
  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const h = Math.max(0, Math.min(1, height[i]));
    // High-contrast grayscale rock (multiplied by InstancedMesh instanceColor)
    const lum = Math.round(110 + h * 135);
    // Craters are dustier/rougher, ridges slightly less rough
    const rough = Math.round(240 - h * 65);

    const p = i * 4;
    aImg.data[p] = aImg.data[p + 1] = aImg.data[p + 2] = lum;
    aImg.data[p + 3] = 255;

    rImg.data[p] = rImg.data[p + 1] = rImg.data[p + 2] = rough;
    rImg.data[p + 3] = 255;
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedoCanvas, true),
    normalMap: heightToNormalTexture(height, size, 4.0),
    roughnessMap: finalizeTexture(roughCanvas, false),
  };
}