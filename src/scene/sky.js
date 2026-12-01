import * as THREE from 'three/webgpu';

function createStarfieldTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Deep space background
  ctx.fillStyle = '#03050a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle nebula clouds
  const nebulae = [
    { x: 500, y: 400, r: 420, color: 'rgba(37, 99, 235, 0.14)' },
    { x: 1450, y: 620, r: 480, color: 'rgba(139, 92, 246, 0.12)' },
    { x: 1050, y: 260, r: 340, color: 'rgba(14, 165, 233, 0.10)' },
  ];
  for (const n of nebulae) {
    const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    grad.addColorStop(0, n.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Stars with varied brightness and tint
  const starColors = ['#ffffff', '#dbeafe', '#fef3c7', '#bfdbfe'];
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const size = Math.random() < 0.92 ? Math.random() * 1.4 + 0.4 : Math.random() * 2.4 + 1.2;
    ctx.fillStyle = starColors[Math.floor(Math.random() * starColors.length)];
    ctx.globalAlpha = 0.4 + Math.random() * 0.6;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; // T1: sRGB for color maps
  return tex;
}

export function createSky() {
  const geo = new THREE.SphereGeometry(4000, 32, 24);
  const mat = new THREE.MeshBasicMaterial({
    map: createStarfieldTexture(),
    side: THREE.BackSide,
    depthWrite: false, // Section 4: prevent sky from interfering with depth buffer
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'SkySphere';

  function update(camera) {
    mesh.position.copy(camera.position);
  }

  return { mesh, update };
}