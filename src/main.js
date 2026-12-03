import * as THREE from 'three/webgpu';
import { createShip } from './scene/ship.js';
import { createSky } from './scene/sky.js';
import { createAsteroids } from './scene/asteroids.js';
import { createCameraController } from './camera/controller.js';
import { checkShipAsteroidCollisions } from './game/collision.js';
import { createLaserSystem } from './game/laser.js';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.5,
  6000
);

const renderer = new THREE.WebGPURenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

// Star light source (S3)
const starLight = new THREE.DirectionalLight(0xffffff, 3.0);
starLight.position.set(150, 90, 60);
scene.add(starLight);
scene.add(new THREE.AmbientLight(0x1a1f2e, 0.35));

// 3-level Ship Scene Graph (S1, G1)
const ship = createShip();
scene.add(ship.root);

// Sky sphere (T3) & Instanced Asteroid Field (G3, 3.3)
const sky = createSky();
scene.add(sky.mesh);

const asteroids = createAsteroids(180);
scene.add(asteroids.mesh);

const camController = createCameraController(camera, ship);
const lasers = createLaserSystem(scene, ship);
let lives = 3;
let score = 0;
let gameState = 'playing'; // 'playing' | 'won' | 'gameover'

// Target Planet (G2)
const PLANET_RADIUS = 120;
const planet = new THREE.Mesh(
  new THREE.SphereGeometry(PLANET_RADIUS, 48, 32),
  new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 })
);
planet.position.set(0, 0, -2400);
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

    const gameDt = isPaused || gameState !== 'playing' ? 0 : rawDt;

    ship.update(gameDt);
    asteroids.update(gameDt);
    planet.rotation.y += 0.12 * gameDt;

    if (gameState === 'playing') {
      if (checkShipAsteroidCollisions(ship, asteroids)) {
        lives = Math.max(0, lives - 1);
        console.log(`Hit! Lives remaining: ${lives}`);
        if (lives === 0) {
          gameState = 'gameover';
          console.log('GAME OVER');
        }
      
      }

      const hits = lasers.update(gameDt, asteroids);
        if (hits > 0) {
          score += hits;
          console.log(`Score: ${score}`);
        }

      // G2: Win when entering 1.5 * radius around the target planet
      const distToPlanet = ship.root.position.distanceTo(planet.position);
      if (distToPlanet < PLANET_RADIUS * 1.5) {
        gameState = 'won';
        console.log('YOU WIN!');
      }
    }

    camController.update(gameDt);
    sky.update(camera);
    renderer.render(scene, camera);
  });
}

start();