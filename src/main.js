import * as THREE from 'three/webgpu';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.5,
  5000
);
camera.position.set(0, 4, 15);

const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

// Star light source (S3)
const starLight = new THREE.DirectionalLight(0xffffff, 3.0);
starLight.position.set(100, 60, 40);
scene.add(starLight);
scene.add(new THREE.AmbientLight(0x1a1f2e, 0.4));

// Placeholder ship & distant target planet
const ship = new THREE.Mesh(
  new THREE.ConeGeometry(1, 3, 8),
  new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.6, roughness: 0.3 })
);
ship.rotation.x = -Math.PI / 2;
scene.add(ship);

const planet = new THREE.Mesh(
  new THREE.SphereGeometry(60, 48, 32),
  new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 })
);
planet.position.set(0, 0, -800);
scene.add(planet);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
let isPaused = false;

async function start() {
  await renderer.init();

  renderer.setAnimationLoop((now) => {
    const rawDt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    const gameDt = isPaused ? 0 : rawDt;

    planet.rotation.y += 0.15 * gameDt;
    renderer.render(scene, camera);
  });
}

start();