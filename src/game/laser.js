import * as THREE from 'three/webgpu';
import { segmentIntersectsSphere } from './collision.js';

export function createLaserSystem(scene, ship, onFire) {

  const boltGeo = new THREE.CylinderGeometry(0.12, 0.12, 3.6, 8);
  boltGeo.rotateX(Math.PI / 2); // align along Z
  const boltMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xd4ff00).multiplyScalar(3.5),
    toneMapped: false,
  });

  const flashGeo = new THREE.SphereGeometry(1, 12, 8);
  const fragGeo = new THREE.DodecahedronGeometry(0.45, 0);

  const bolts = [];
  const effects = [];

  const BOLT_SPEED = 160;
  const BOLT_LIFETIME = 1.6;
  const FIRE_COOLDOWN = 0.2;

  let cooldown = 0;
  let fireHeld = false;

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      fireHeld = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') fireHeld = false;
  });

  function fireBolt() {
    const mesh = new THREE.Mesh(boltGeo, boltMat);
    const startPos = ship.root.position.clone().add(new THREE.Vector3(0, -0.1, -2.5));
    mesh.position.copy(startPos);
    scene.add(mesh);

    const vel = new THREE.Vector3(
      ship.state.vx,
      ship.state.vy,
      -(BOLT_SPEED + ship.state.speed)
    );

    bolts.push({
      mesh,
      pos: startPos.clone(),
      prevPos: startPos.clone(),
      vel,
      life: BOLT_LIFETIME,
    });
    
    onFire?.();
  }

  function spawnExplosion(position, scale) {
    // 1. Expanding orange-white flash sphere
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfdba74,
      transparent: true,
      opacity: 0.9,
    });
    const flash = new THREE.Mesh(flashGeo, flashMat);
    flash.position.copy(position);
    flash.scale.setScalar(scale * 0.5);
    scene.add(flash);
    effects.push({
      mesh: flash,
      type: 'flash',
      age: 0,
      maxAge: 0.25,
      baseScale: scale,
    });

    // 2. Flying rocky fragments
    const fragCount = 8;
    for (let i = 0; i < fragCount; i++) {
      const fragMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf97316 : 0xa8a29e,
        transparent: true,
        opacity: 1,
      });
      const frag = new THREE.Mesh(fragGeo, fragMat);
      frag.position.copy(position);
      frag.scale.setScalar(scale * 0.28);
      scene.add(frag);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2
      )
        .normalize()
        .multiplyScalar(12 + Math.random() * 18);

      effects.push({
        mesh: frag,
        type: 'frag',
        vel,
        age: 0,
        maxAge: 0.45,
      });
    }
  }

  function update(dt, asteroids) {
    if (dt === 0) return 0;

    cooldown = Math.max(0, cooldown - dt);
    if (fireHeld && cooldown === 0) {
      fireBolt();
      cooldown = FIRE_COOLDOWN;
    }

    let hitsThisFrame = 0;

    // Move bolts & run segment-sphere collision tests
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.prevPos.copy(b.pos);
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);
      b.life -= dt;

      let hit = false;
      for (let j = 0; j < asteroids.items.length; j++) {
        const a = asteroids.items[j];
        if (!a.alive) continue;

        if (segmentIntersectsSphere(b.prevPos, b.pos, a.pos, a.radius)) {
          asteroids.destroy(j);
          spawnExplosion(a.pos, a.scale);
          hitsThisFrame++;
          hit = true;
          break;
        }
      }

      if (hit || b.life <= 0) {
        scene.remove(b.mesh);
        bolts.splice(i, 1);
      }
    }

    // Update explosion flashes and fragments
    for (let i = effects.length - 1; i >= 0; i--) {
      const fx = effects[i];
      fx.age += dt;
      const progress = fx.age / fx.maxAge;

      if (progress >= 1) {
        scene.remove(fx.mesh);
        fx.mesh.material.dispose();
        effects.splice(i, 1);
        continue;
      }

      if (fx.type === 'flash') {
        fx.mesh.scale.setScalar(fx.baseScale * (0.5 + progress * 1.8));
        fx.mesh.material.opacity = 0.9 * (1 - progress);
      } else {
        fx.mesh.position.addScaledVector(fx.vel, dt);
        fx.mesh.rotation.x += 6 * dt;
        fx.mesh.rotation.y += 5 * dt;
        fx.mesh.scale.multiplyScalar(1 - 1.5 * dt);
        fx.mesh.material.opacity = 1 - progress;
      }
    }

    return hitsThisFrame;
  }

  function reset() {
    for (const b of bolts) scene.remove(b.mesh);
    bolts.length = 0;
    for (const fx of effects) {
      scene.remove(fx.mesh);
      fx.mesh.material.dispose();
    }
    effects.length = 0;
    cooldown = 0;
  }

  
  return { update, reset };

}
