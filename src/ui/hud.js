export function createHUD({ onStart, onRestart, onResume }) {
  // Inject HUD styles
  const style = document.createElement('style');
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Silkscreen:wght@400;700&display=swap');

    :root {
      --hud-lime: #d4ff00;
      --hud-lime-dim: rgba(212, 255, 0, 0.28);
      --hud-bg: rgba(6, 10, 8, 0.72);
      --hud-warn: #facc15;
      --hud-crit: #ef4444;
    }

    #hud-root {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 20;
      font-family: 'Share Tech Mono', monospace;
      color: var(--hud-lime);
      user-select: none;
      overflow: hidden;
    }

    /* Subtle CRT scanline overlay */
    #hud-root::before {
      content: '';
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        to bottom,
        transparent 0px,
        transparent 3px,
        rgba(0, 0, 0, 0.14) 4px
      );
      pointer-events: none;
    }

    .hud-panel {
      position: absolute;
      background: var(--hud-bg);
      border: 1px solid var(--hud-lime);
      box-shadow: 0 0 12px rgba(212, 255, 0, 0.12), inset 0 0 18px rgba(212, 255, 0, 0.04);
      padding: 10px 14px;
      backdrop-filter: blur(2px);
    }

    /* Tactical corner notch */
    .hud-panel::after {
      content: '';
      position: absolute;
      bottom: -1px;
      right: -1px;
      width: 10px;
      height: 10px;
      background: linear-gradient(135deg, transparent 50%, var(--hud-lime) 50%);
    }

    .hud-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      letter-spacing: 1.5px;
      border-bottom: 1px solid var(--hud-lime-dim);
      padding-bottom: 4px;
      margin-bottom: 8px;
      text-transform: uppercase;
    }

    .hud-dot {
      width: 7px;
      height: 7px;
      background: var(--hud-lime);
      box-shadow: 0 0 6px var(--hud-lime);
      animation: hudBlink 1.2s infinite;
    }

    @keyframes hudBlink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0.2; }
    }

    /* Top-Left: Hull & Status */
    #hud-hull { top: 18px; left: 18px; width: 230px; }

    .hull-cells {
      display: flex;
      gap: 6px;
      margin-bottom: 6px;
    }

    .hull-cell {
      flex: 1;
      height: 14px;
      border: 1px solid var(--hud-lime-dim);
      background: rgba(212, 255, 0, 0.08);
      transition: background 0.2s, box-shadow 0.2s;
    }

    .hull-cell.active-high { background: #84cc16; box-shadow: 0 0 8px #84cc16; border-color: #bef264; }
    .hull-cell.active-mid  { background: #facc15; box-shadow: 0 0 8px #facc15; border-color: #fef08a; }
    .hull-cell.active-low  { background: #ef4444; box-shadow: 0 0 8px #ef4444; border-color: #fca5a5; }

    .hud-sub {
      font-size: 12px;
      display: flex;
      justify-content: space-between;
      opacity: 0.9;
    }

    /* Top-Right: Score & Planet Distance */
    #hud-telemetry { top: 18px; right: 18px; width: 240px; }

    .score-val {
      font-family: 'Silkscreen', monospace;
      font-size: 24px;
      letter-spacing: 2px;
      line-height: 1.1;
      margin-bottom: 8px;
      text-shadow: 0 0 10px rgba(212, 255, 0, 0.45);
    }

    .dist-bar-wrap {
      height: 8px;
      border: 1px solid var(--hud-lime-dim);
      background: rgba(212, 255, 0, 0.06);
      margin-top: 4px;
      overflow: hidden;
    }

    .dist-bar-fill {
      height: 100%;
      width: 0%;
      background: repeating-linear-gradient(
        90deg,
        var(--hud-lime) 0px,
        var(--hud-lime) 6px,
        transparent 6px,
        transparent 8px
      );
      transition: width 0.1s linear;
    }

    /* Bottom-Left: Vertical Velocity Gauge */
    #hud-speed {
      bottom: 18px;
      left: 18px;
      display: flex;
      gap: 12px;
      align-items: flex-end;
    }

    .speed-bars {
      display: flex;
      flex-direction: column-reverse;
      gap: 3px;
      width: 22px;
    }

    .speed-seg {
      height: 6px;
      border: 1px solid var(--hud-lime-dim);
      background: transparent;
    }

    .speed-seg.on {
      background: var(--hud-lime);
      box-shadow: 0 0 6px rgba(212, 255, 0, 0.6);
    }

    .speed-meta {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
    }

    .speed-num {
      font-family: 'Silkscreen', monospace;
      font-size: 20px;
    }

    /* Bottom-Right: Tactical Radar Scope */
    #hud-radar {
      bottom: 18px;
      right: 18px;
      width: 112px;
      height: 112px;
      padding: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .radar-circle {
      position: relative;
      width: 92px;
      height: 92px;
      border-radius: 50%;
      border: 1px solid var(--hud-lime);
      background:
        radial-gradient(circle, transparent 48%, var(--hud-lime-dim) 49%, transparent 50%),
        linear-gradient(to right, transparent 49.5%, var(--hud-lime-dim) 50%, transparent 50.5%),
        linear-gradient(to bottom, transparent 49.5%, var(--hud-lime-dim) 50%, transparent 50.5%);
      overflow: hidden;
    }

    .radar-sweep {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      background: conic-gradient(from 0deg, rgba(212, 255, 0, 0.38) 0deg, transparent 70deg);
      animation: radarSpin 2.6s linear infinite;
    }

    @keyframes radarSpin {
      to { transform: rotate(360deg); }
    }

    #hud-radar-canvas {
        position: absolute;
        inset: 0;
        width: 92px;
        height: 92px;
    }

    /* Center Crosshair */
    #hud-crosshair {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 34px;
      height: 34px;
      transform: translate(-50%, -50%);
      opacity: 0.7;
    }

    /* Fullscreen Overlays (Start / Win / Game Over) */
    #hud-overlay {
      position: fixed;
      inset: 0;
      z-index: 30;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(3, 6, 5, 0.78);
      backdrop-filter: blur(4px);
      pointer-events: auto;
    }

    #hud-overlay.hidden { display: none; }

    .overlay-box {
      width: 440px;
      max-width: 90vw;
      background: rgba(6, 10, 8, 0.94);
      border: 2px solid var(--hud-lime);
      box-shadow: 0 0 30px rgba(212, 255, 0, 0.18);
      padding: 28px 32px;
      text-align: center;
      font-family: 'Share Tech Mono', monospace;
      color: var(--hud-lime);
    }

    .overlay-title {
      font-family: 'Silkscreen', monospace;
      font-size: 32px;
      letter-spacing: 3px;
      margin: 0 0 8px;
      text-shadow: 0 0 14px rgba(212, 255, 0, 0.5);
    }

    .overlay-sub {
      font-size: 13px;
      opacity: 0.85;
      margin-bottom: 20px;
      line-height: 1.5;
    }

    .overlay-controls {
      text-align: left;
      font-size: 12px;
      border: 1px solid var(--hud-lime-dim);
      padding: 10px 14px;
      margin-bottom: 22px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px 12px;
    }

    .hud-btn {
      font-family: 'Silkscreen', monospace;
      font-size: 15px;
      padding: 12px 28px;
      background: var(--hud-lime);
      color: #050806;
      border: none;
      cursor: pointer;
      letter-spacing: 1px;
      transition: transform 0.1s, box-shadow 0.15s;
    }

    .hud-btn:hover {
      transform: translateY(-1px);
      box-shadow: 0 0 18px rgba(212, 255, 0, 0.7);
    }
  `;
  document.head.appendChild(style);

  // Build HUD DOM
  const root = document.createElement('div');
  root.id = 'hud-root';
  root.innerHTML = `
    <div id="hud-hull" class="hud-panel">
      <div class="hud-header">
        <span>SYS // HULL INTEGRITY</span>
        <span class="hud-dot"></span>
      </div>
      <div class="hull-cells" id="hud-hull-cells">
        <div class="hull-cell"></div>
        <div class="hull-cell"></div>
        <div class="hull-cell"></div>
      </div>
      <div class="hud-sub">
        <span id="hud-status">NOMINAL</span>
        <span id="hud-lives-text">3 / 3</span>
      </div>
    </div>

    <div id="hud-telemetry" class="hud-panel">
      <div class="hud-header">
        <span>TELEMETRY // SCORE</span>
        <span>[01]</span>
      </div>
      <div class="score-val" id="hud-score">000000</div>
      <div class="hud-sub">
        <span>TARGET DIST</span>
        <span id="hud-dist">2400m</span>
      </div>
      <div class="dist-bar-wrap">
        <div class="dist-bar-fill" id="hud-dist-bar"></div>
      </div>
    </div>

    <div id="hud-speed" class="hud-panel">
      <div class="speed-bars" id="hud-speed-bars">
        ${Array.from({ length: 8 }, () => '<div class="speed-seg"></div>').join('')}
      </div>
      <div class="speed-meta">
        <span style="font-size:10px; opacity:0.7;">THRUST VEL</span>
        <span class="speed-num" id="hud-vel">000</span>
        <span id="hud-cam" style="font-size:11px;">CAM: CHASE</span>
      </div>
    </div>

    <div id="hud-radar" class="hud-panel">
        <div class="radar-circle">
            <div class="radar-sweep"></div>
            <canvas id="hud-radar-canvas" width="92" height="92"></canvas>
        </div>
    </div>

    <svg id="hud-crosshair" viewBox="0 0 36 36" fill="none">
      <path d="M12 4 H4 V12 M24 4 H32 V12 M12 32 H4 V24 M24 32 H32 V24" stroke="#d4ff00" stroke-width="1.5"/>
      <circle cx="18" cy="18" r="1.5" fill="#d4ff00"/>
    </svg>
  `;
  document.body.appendChild(root);

  // Build Overlay DOM
  const overlay = document.createElement('div');
  overlay.id = 'hud-overlay';
  overlay.innerHTML = `
    <div class="overlay-box">
      <h1 class="overlay-title" id="ov-title">SPACE RACER</h1>
      <p class="overlay-sub" id="ov-sub">NAVIGATE THE ASTEROID FIELD. REACH THE TARGET PLANET.</p>
      <div class="overlay-controls">
        <span><b>W / S</b> : PITCH</span>
        <span><b>A / D</b> : YAW / ROLL</span>
        <span><b>SHIFT / CTRL</b> : THRUST</span>
        <span><b>SPACE</b> : FIRE LASERS</span>
        <span><b>V</b> : CAMERA VIEW</span>
        <span><b>G</b> : GOD MODE</span>
        <span><b>P</b> : PAUSE</span>
        <span><b>R</b> : RESTART</span>
      </div>
      <button class="hud-btn" id="ov-btn">INITIATE LAUNCH</button>
    </div>
  `;
  document.body.appendChild(overlay);

  // Cache DOM refs
  const hullCells = Array.from(document.querySelectorAll('#hud-hull-cells .hull-cell'));
  const statusEl = document.getElementById('hud-status');
  const livesTextEl = document.getElementById('hud-lives-text');
  const scoreEl = document.getElementById('hud-score');
  const distEl = document.getElementById('hud-dist');
  const distBarEl = document.getElementById('hud-dist-bar');
  const speedSegs = Array.from(document.querySelectorAll('#hud-speed-bars .speed-seg'));
  const velEl = document.getElementById('hud-vel');
  const camEl = document.getElementById('hud-cam');

  const radarCanvas = document.getElementById('hud-radar-canvas');
  const radarCtx = radarCanvas.getContext('2d');
  const _tmpMat = new Float32Array(16); // avoids allocations

  const ovTitle = document.getElementById('ov-title');
  const ovSub = document.getElementById('ov-sub');
  const ovBtn = document.getElementById('ov-btn');

  let currentMode = 'start';
  ovBtn.addEventListener('click', () => {
    overlay.classList.add('hidden');
    if (currentMode === 'start') onStart?.();
    else if (currentMode === 'paused') onResume?.();
    else onRestart?.();
  });

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  function update({ lives, maxLives = 3, score, speed, minSpeed = 20, maxSpeed = 140, distance, totalDistance = 2400, cameraMode = 'CHASE', invulnerable = false, godMode = false, radar = null,}) {
    // Hull cells
    const colorClass = lives >= 3 ? 'active-high' : lives === 2 ? 'active-mid' : 'active-low';
    hullCells.forEach((cell, i) => {
      cell.className = 'hull-cell' + (i < lives ? ` ${colorClass}` : '');
    });
    livesTextEl.textContent = `${lives} / ${maxLives}`;

    if (godMode) statusEl.textContent = 'GOD MODE';
    else if (invulnerable) statusEl.textContent = 'SHIELD SYNC...';
    else if (lives <= 1) statusEl.textContent = 'CRITICAL HULL';
    else statusEl.textContent = 'NOMINAL';

    // Score & Distance
    scoreEl.textContent = String(Math.floor(score)).padStart(6, '0');
    const clampedDist = Math.max(0, Math.round(distance));
    distEl.textContent = `${clampedDist}m`;
    const progress = Math.max(0, Math.min(100, (1 - clampedDist / totalDistance) * 100));
    distBarEl.style.width = `${progress}%`;

    // Velocity segments
    velEl.textContent = String(Math.round(speed)).padStart(3, '0');
    const ratio = Math.max(0, Math.min(1, (speed - minSpeed) / (maxSpeed - minSpeed)));
    const litCount = Math.max(1, Math.round(ratio * speedSegs.length));
    speedSegs.forEach((seg, i) => seg.classList.toggle('on', i < litCount));

    camEl.textContent = `CAM: ${cameraMode.toUpperCase()}`;

    // Live Tactical Radar (X/Z top-down, ship at center, -Z is up)
    if (radar && radar.shipPos) {
      const ctx = radarCtx;
      const cx = 46, cy = 46, maxR = 41;
      const range = 220; // world units visible on scope
      ctx.clearRect(0, 0, 92, 92);

      // 1. Nearby asteroids (lime blips)
      if (radar.asteroidsMesh) {
        const mesh = radar.asteroidsMesh;
        const arr = mesh.instanceMatrix.array;
        ctx.fillStyle = '#d4ff00';
        for (let i = 0; i < mesh.count; i++) {
          const o = i * 16;
          // Skip destroyed asteroids (scaled to 0)
          if (arr[o] * arr[o] + arr[o + 1] * arr[o + 1] + arr[o + 2] * arr[o + 2] < 0.001) continue;

          const dx = arr[o + 12] - radar.shipPos.x;
          const dz = arr[o + 14] - radar.shipPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > range) continue;

          const px = cx + (dx / range) * maxR;
          const py = cy + (dz / range) * maxR; // -Z is up
          ctx.fillRect(px - 1, py - 1, 2.5, 2.5);
        }
      }

      // 2. Target planet (orange blip, clamped to rim when far away)
      if (radar.planetPos) {
        const dx = radar.planetPos.x - radar.shipPos.x;
        const dz = radar.planetPos.z - radar.shipPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const clamped = Math.min(dist / range, 1);
        const px = cx + (dx / dist) * clamped * maxR;
        const py = cy + (dz / dist) * clamped * maxR;

        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#fb923c';
        ctx.fill();
      }

      // 3. Ship marker at center
      ctx.beginPath();
      ctx.moveTo(cx, cy - 3.5);
      ctx.lineTo(cx - 2.5, cy + 2.5);
      ctx.lineTo(cx + 2.5, cy + 2.5);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    
  }

  function showOverlay(type, { score = 0 } = {}) {
    currentMode = type;
    overlay.classList.remove('hidden');
    if (type === 'win') {
      ovTitle.textContent = 'ORBIT REACHED';
      ovSub.textContent = `MISSION COMPLETE // ASTEROIDS DESTROYED: ${Math.floor(score)}`;
      ovBtn.textContent = 'FLY AGAIN';
    } else if (type === 'gameover') {
      ovTitle.textContent = 'HULL BREACHED';
      ovSub.textContent = `SHIP DESTROYED // ASTEROIDS DESTROYED: ${Math.floor(score)}`;
      ovBtn.textContent = 'RETRY MISSION';
    } else if (type === 'paused') {
      ovTitle.textContent = 'PAUSED';
      ovSub.textContent = 'PRESS P TO RESUME OR R TO RESTART MISSION.';
      ovBtn.textContent = 'RESUME';
    } else {
      ovTitle.textContent = 'SPACE RACER';
      ovSub.textContent = 'NAVIGATE THE ASTEROID FIELD. REACH THE TARGET PLANET.';
      ovBtn.textContent = 'INITIATE LAUNCH';
    }
  }

  return { update, showOverlay, hideOverlay };
  
}