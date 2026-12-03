import * as THREE from 'three/webgpu';

export function setupEnvironment(renderer, scene) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep space gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b1a');
  bg.addColorStop(0.5, '#111c38');
  bg.addColorStop(1, '#050711');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Colored nebula bands & key starlight hotspots for crisp metallic reflections
  const lobes = [
    { x: w * 0.22, y: h * 0.32, r: 110, color: 'rgba(56, 189, 248, 0.55)' }, // Cyan nebula
    { x: w * 0.75, y: h * 0.42, r: 120, color: 'rgba(251, 146, 60, 0.45)' }, // Warm star/planet bounce
    { x: w * 0.50, y: h * 0.20, r: 70,  color: 'rgba(255, 255, 255, 0.85)' }, // Overhead star highlight
    { x: w * 0.85, y: h * 0.72, r: 95,  color: 'rgba(99, 102, 241, 0.45)' }, // Indigo rim
  ];

  for (const l of lobes) {
    const grad = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    grad.addColorStop(0, l.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  const equirectTex = new THREE.CanvasTexture(canvas);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.colorSpace = THREE.SRGBColorSpace;

  // Pre-filter into a roughness-aware PMREM cube map
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(equirectTex);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.25;

  equirectTex.dispose();
  pmrem.dispose();
}