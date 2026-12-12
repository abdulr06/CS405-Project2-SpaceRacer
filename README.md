# Space Racer — CS405 Project 2

A 3D WebGPU space-racer built with **Three.js r187 (`0.187.0`)**, **WebGPURenderer**, and **Three.js Shading Language (TSL)**. Pilot a heavy interceptor through a drifting asteroid field, clear hazards with lasers, and reach the ringed target planet before losing all three lives.

**GitHub Repository:** `https://github.com/abdulr06/CS405-Project2-SpaceRacer`

---

## How to Run

Requires a current **Chrome** or **Edge** browser with WebGPU enabled and **Node.js** installed.

```bash
npm install
npm run dev
```

Open the local Vite URL printed in the terminal (typically `http://localhost:5173`).

---

## Controls

| Key | Action |
| :--- | :--- |
| **W / S** or **↑ / ↓** | Pitch / Steer up & down |
| **A / D** or **← / →** | Yaw / Steer left & right |
| **Shift** | Boost thrust (up to max speed) |
| **C** or **Ctrl** | Brake (down to min speed, never stops) |
| **Space** | Fire lasers (hold for continuous fire) |
| **V** | Toggle Chase / Cockpit camera (Bézier transition) |
| **P** | Pause / Resume game |
| **R** | Restart mission in place (no page reload) |
| **G** | Toggle God Mode free camera (pauses gameplay) |
| **God Mode: Mouse Drag** | Look around |
| **God Mode: W A S D / Q E / Shift** | Fly freely / Down & Up / Speed boost |
| **God Mode: 1 / 2** | Quick focus on Ship (`1`) or Target Planet (`2`) |

---

## Technique Table

### Texture Mapping (`T1–T6`)

| ID | Technique | Code Location | Where It Shows in the Game |
| :--- | :--- | :--- | :--- |
| **T1** | UV-mapped textures with correct colour spaces (`SRGBColorSpace` for colour, `NoColorSpace` for data) | `src/textures/pbrMaps.js` (`finalizeTexture`, `heightToNormalTexture`), `src/scene/planet.js` (`createPlanet`) | Ship hull, asteroids, and planet surface; colours stay accurate while normal and roughness maps remain linear. |
| **T2** | Object-space spherical UV mapping in TSL + antimeridian seam fix | `src/scene/planet.js` (`createPlanet`, `mat.colorNode` using `positionLocal` and `.grad()`) | Target planet ahead in the corridor; texture rotates cleanly with the sphere with no vertical seam at the back. |
| **T3** | Sky sphere surrounding the scene | `src/scene/sky.js` (`createSky`, `createStarfieldTexture`) | Starfield and subtle nebula clouds surrounding the corridor, centred on the camera with `depthWrite: false`. |
| **T4** | Normal mapping | `src/textures/pbrMaps.js` (`heightToNormalTexture`), applied in `src/scene/ship.js` and `src/scene/asteroids.js` | Brushed armour panel seams on the ship hull and cratered rock relief on every asteroid. |
| **T5** | Mipmaps & anisotropic filtering | `src/scene/planet.js` (`createPlanet`), `src/textures/pbrMaps.js` (`finalizeTexture`, `heightToNormalTexture`) | Distant asteroids and the target planet stay smooth and shimmer-free as you approach from 2,400 units away. |
| **T6** | Non-albedo texture channels (roughness, emissive, alpha) | `src/textures/pbrMaps.js` (`createShipPBRMaps`, `createAsteroidPBRMaps`), `src/scene/planet.js` (`createRingTexture`) | Metallic vs. matte roughness contrast and glowing lime wing accents on the ship; translucent concentric bands on the planetary ring. |

### Scene, Cameras & Lighting (`S1–S4`)

| ID | Technique | Code Location | Where It Shows in the Game |
| :--- | :--- | :--- | :--- |
| **S1** | Multi-level animated ship scene graph (4 levels) | `src/scene/ship.js` (`createShip`: `root → hull → left/rightWingAssemble → left/rightPod → flames`) | Player ship banking/pitching smoothly with flickering thruster flames scaled by current speed. |
| **S2** | Cubic Bézier cameras (custom Bernstein evaluation) | `src/camera/bezier.js` (`evalCubicBezier`), `src/camera/intro.js`, `src/camera/controller.js` | 2-segment $C^1$ intro fly-in on launch; $C^1$ velocity-matched chase camera; local-frame Bézier arc when switching to cockpit view (`V`). |
| **S3** | Star light source & PBR lit materials | `src/main.js` (`starLight`, `starMesh`), `src/scene/planet.js`, `src/scene/ship.js`, `src/scene/asteroids.js` | Warm directional starlight with a visible blooming sun; clear day/night terminator across the target planet and asteroids. |
| **S4** | Custom God Mode free camera with Bézier return | `src/camera/godMode.js` (`createGodMode`) | Press `G` to freeze gameplay (`gameDt = 0`), fly freely with mouse drag + WASD/QE, and press `G` again to glide back along a Bézier curve. |

### Further Techniques (Section 3.3)

| Technique | Code Location | Where It Shows in the Game |
| :--- | :--- | :--- |
| **Environment Mapping** | `src/scene/environment.js` (`setupEnvironment` via `PMREMGenerator`) | Metallic ship hull and cockpit canopy reflect the surrounding space nebula and starlight hotspots. |
| **Multi-pass Post-Processing** | `src/post/postProcessing.js` (`createPostProcessing` via `RenderPipeline` & `BloomNode`) | Selective bloom on lasers, thrusters, and the sun; subtle screen vignette; red screen flash on asteroid collision. |
| **GPU Instancing** | `src/scene/asteroids.js` (`createAsteroids` using `InstancedMesh` + `setColorAt`) | All 180 tumbling, drifting asteroids rendered in a single draw call with per-instance transforms and colour tints. |
| **Procedural Geometry & Textures** | `src/scene/asteroids.js` (`createRockyGeometry`), `src/textures/pbrMaps.js` | Displaced dodecahedron rock geometry and procedural PBR height/normal/roughness/emissive maps. |
| **Particle Effects** | `src/game/laser.js` (`spawnExplosion`) | Expanding flash sphere and flying rock fragments whenever a laser destroys an asteroid. |

---

## Assets & Licences

* **`public/textures/planet_2k.jpg`** — 2K Jupiter equirectangular map from [Solar System Scope](https://www.solarsystemscope.com/textures/), licensed under **CC BY 4.0**.
* All other textures (ship PBR maps, asteroid PBR maps, starfield sky, planetary ring, environment map), geometry, and Web Audio sound effects (`src/game/audio.js`) are generated procedurally in code.

---

## Reused Code & AI Assistance

* **Reused code:** Built from scratch using Three.js r187 (`three/webgpu`, `three/tsl`) and its official `BloomNode` add-on. No external game engines, physics libraries, or camera-control add-ons were used.
* **AI assistance:** Used an AI assistant (Gemini) for debugging and implementation advice—specifically for troubleshooting the TSL antimeridian mipmap seam fix (`.grad()`), checking $C^1$ Bézier joint continuity, refining the ship's procedural geometry/palette, and diagnosing the planetary ring normal orientation. All code was reviewed, tested, and integrated into the project by me.
