import * as THREE from 'three/webgpu';
import { createShip } from './scene/ship.js';
import { createSky } from './scene/sky.js';
import { createAsteroids } from './scene/asteroids.js';
import { createCameraController } from './camera/controller.js';
import { createGodMode } from './camera/godMode.js';
import { createIntroCamera } from './camera/intro.js';
import { checkShipAsteroidCollisions } from './game/collision.js';
import { createLaserSystem } from './game/laser.js';
import { createPlanet } from './scene/planet.js';
import { setupEnvironment } from './scene/environment.js';
import { createPostProcessing } from './post/postProcessing.js';
import { createHUD } from './ui/hud.js';
import { createAudio } from './game/audio.js';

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

// Star light source + visible blooming sun (S3)
const starLight = new THREE.DirectionalLight(0xffe8c2, 3.2);
starLight.position.set(150, 90, 60);
scene.add(starLight);
scene.add(new THREE.AmbientLight(0x1a1f2e, 0.35));

const starDir = starLight.position.clone().normalize();
const starMesh = new THREE.Mesh(
  new THREE.SphereGeometry(140, 24, 16),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfff1d0).multiplyScalar(3.5),
    toneMapped: false,
  })
);
scene.add(starMesh);

// 3-level Ship Scene Graph (S1, G1)
const ship = createShip();
scene.add(ship.root);

// Sky sphere (T3) & Instanced Asteroid Field (G3, 3.3)
const sky = createSky();
scene.add(sky.mesh);

const asteroids = createAsteroids(180);
scene.add(asteroids.mesh);

// Target Planet with TSL object-space spherical UV + seam fix (T2, G2)
const PLANET_RADIUS = 120;
const planet = createPlanet(PLANET_RADIUS);
scene.add(planet.mesh);

// Cameras (S2, S4)
const camController = createCameraController(camera, ship);
const godMode = createGodMode(camera, renderer.domElement);
const introCam = createIntroCamera(camera, ship);

const audio = createAudio();
const lasers = createLaserSystem(scene, ship, audio.playLaser);

let lives = 3;
let score = 0;
let gameState = 'start'; // 'start' | 'intro' | 'playing' | 'won' | 'gameover'

function restartGame() {
  lives = 3;
  score = 0;
  ship.reset();
  asteroids.reset();
  lasers.reset();
  camController.reset();
  introCam.reset();
  hud.hideOverlay();
  gameState = 'intro';
}

// Tactical HUD & Overlays (G7, G8)
const hud = createHUD({
  onStart: () => {
    introCam.reset();
    gameState = 'intro';
  },
  onResume: () => {
    if (gameState === 'paused') {
      hud.hideOverlay();
      gameState = 'playing';
    }
  },
  onRestart: restartGame,
});

// God Mode toggle (G) + quick inspection focus (1: Ship, 2: Planet)
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyG' && (gameState === 'playing' || gameState === 'intro')) {
    if (godMode.active) {
      godMode.exit();
    } else {
      godMode.enter();
    }
  }
  if (godMode.active) {
    if (e.code === 'Digit1') {
      godMode.focusOn(ship.root.position, new THREE.Vector3(14, 6, 14));
    } else if (e.code === 'Digit2') {
      godMode.focusOn(planet.mesh.position, new THREE.Vector3(0, 60, 280));
    }
  }
  // Pause toggle (P)
  if (e.code === 'KeyP' && !godMode.active) {
    if (gameState === 'playing') {
      gameState = 'paused';
      hud.showOverlay('paused');
    } else if (gameState === 'paused') {
      hud.hideOverlay();
      gameState = 'playing';
    }
  }

  // Restart without page reload (R)
  if (e.code === 'KeyR' && !godMode.active && gameState !== 'start') {
    restartGame();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();

async function start() {
  await renderer.init();
  setupEnvironment(renderer, scene);
  const post = createPostProcessing(renderer, scene, camera);

  renderer.setAnimationLoop((now) => {
    const rawDt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    // Pause gameplay during Start, Intro, Paused, Win/GameOver, or God Mode
    const gameDt = !godMode.active && gameState === 'playing' ? rawDt : 0;

    ship.update(gameDt);
    asteroids.update(gameDt);
    planet.update(godMode.active ? rawDt : gameDt); // Keep planet spinning in God Mode for demo

    const distToPlanet = ship.root.position.distanceTo(planet.mesh.position);

    if (!godMode.active && gameState === 'playing') {
      if (checkShipAsteroidCollisions(ship, asteroids)) {
        lives = Math.max(0, lives - 1);
        post.triggerHitFlash();
        audio.playHit(); // <-- NEW

        if (lives === 0) {
          gameState = 'gameover';
          hud.showOverlay('gameover', { score });
        }
      }

      const hits = lasers.update(gameDt, asteroids);
      if (hits > 0) {
        score += hits;
        audio.playExplosion(); // <-- NEW
      }

      // G2: Win when entering 1.5 * radius around the target planet
      if (distToPlanet < PLANET_RADIUS * 1.5) {
        gameState = 'won';
        hud.showOverlay('win', { score });
      }
    }

    // Camera routing
    if (godMode.active) {
      godMode.update(rawDt);
    } else if (gameState === 'start') {
      introCam.updateIdle(now * 0.001);
    } else if (gameState === 'intro') {
      const done = introCam.updateFlyIn(rawDt);
      if (done) {
        camController.reset();
        gameState = 'playing';
      }
    } else {
      camController.update(gameDt);
    }

    sky.update(camera);
    starMesh.position.copy(camera.position).addScaledVector(starDir, 3200); // <-- NEW

    // Update HUD telemetry
    const activeCamLabel = godMode.active
      ? 'GOD [1:SHIP 2:PLANET]'
      : gameState === 'intro'
      ? 'INTRO FLY-IN'
      : camController.getMode();

    hud.update({
      lives,
      maxLives: 3,
      score,
      speed: ship.state.speed,
      minSpeed: ship.state.minSpeed,
      maxSpeed: ship.state.maxSpeed,
      distance: distToPlanet - PLANET_RADIUS,
      totalDistance: 2400 - PLANET_RADIUS,
      cameraMode: activeCamLabel,
      invulnerable: ship.state.invulnTimer > 0,
      godMode: godMode.active,
      radar: {
        shipPos: ship.root.position,
        planetPos: planet.mesh.position,
        asteroidsMesh: asteroids.mesh,
      },
    });

    post.update(rawDt);
    post.render();
  });
  
}

start();