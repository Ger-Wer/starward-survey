// Starward Survey — rendering (canvas world + DOM HUD/log).
// Draws sun, planets, anomalies, stations, ship, trail, starfield,
// and updates the HUD DOM elements and survey log panel.

import { CONFIG } from './config.js';

let canvas = null;
let ctx = null;
let hudElements = {};

export function initRender(canvasEl) {
  canvas = canvasEl;
  ctx = canvas.getContext('2d');
  canvas.width = CONFIG.CANVAS_W;
  canvas.height = CONFIG.CANVAS_H;

  // Cache HUD DOM elements
  hudElements = {
    fuelBar: document.getElementById('fuel-bar'),
    fuelPct: document.getElementById('fuel-pct'),
    hullBar: document.getElementById('hull-bar'),
    hullPct: document.getElementById('hull-pct'),
    dataCount: document.getElementById('data-count'),
    timeEl: document.getElementById('time-elapsed'),
    scoreEl: document.getElementById('score'),
    logList: document.getElementById('log-list'),
    nearestInfo: document.getElementById('nearest-info'),
    scanHint: document.getElementById('scan-hint'),
    helpBtn: document.getElementById('help-btn'),
    muteBtn: document.getElementById('mute-btn'),
    restartBtn: document.getElementById('restart-btn'),
    titleScreen: document.getElementById('title-screen'),
    howtoPanel: document.getElementById('howto-panel'),
    howtoClose: document.getElementById('howto-close'),
    victoryScreen: document.getElementById('victory-screen'),
    defeatScreen: document.getElementById('defeat-screen'),
    defeatReason: document.getElementById('defeat-reason'),
    finalTime: document.getElementById('final-time'),
    finalFuel: document.getElementById('final-fuel'),
    finalScore: document.getElementById('final-score'),
    finalLog: document.getElementById('final-log'),
    defeatTime: document.getElementById('defeat-time'),
    defeatFuel: document.getElementById('defeat-fuel'),
    defeatScore: document.getElementById('defeat-score')
  };

  return {
    helpButton: hudElements.helpBtn ? getRect(hudElements.helpBtn) : null,
    muteButton: hudElements.muteBtn ? getRect(hudElements.muteBtn) : null,
    restartButton: hudElements.restartBtn ? getRect(hudElements.restartBtn) : null,
    howtoPanel: hudElements.howtoPanel ? {
      ...getRect(hudElements.howtoPanel),
      closeButton: hudElements.howtoClose ? getRect(hudElements.howtoClose) : null,
      startButton: document.getElementById('howto-start') ? getRect(document.getElementById('howto-start')) : null
    } : null,
    titleStartButton: document.getElementById('title-start') ? getRect(document.getElementById('title-start')) : null,
    victoryRestartButton: document.getElementById('victory-restart') ? getRect(document.getElementById('victory-restart')) : null,
    defeatRestartButton: document.getElementById('defeat-restart') ? getRect(document.getElementById('defeat-restart')) : null
  };
}

function getRect(el) {
  const r = el.getBoundingClientRect();
  const canvasRect = canvas.getBoundingClientRect();
  return {
    x: r.left - canvasRect.left,
    y: r.top - canvasRect.top,
    w: r.width,
    h: r.height
  };
}

export function render(gameState) {
  if (!ctx || !gameState.world) return;

  const { world, ship, state, time, muted, showHowto, surveyLog, anomaliesScanned, score, defeatReason } = gameState;
  const cx = CONFIG.WORLD_W / 2;
  const cy = CONFIG.WORLD_H / 2;

  // Clear
  ctx.fillStyle = '#06080f';
  ctx.fillRect(0, 0, CONFIG.CANVAS_W, CONFIG.CANVAS_H);

  // Starfield (parallax)
  renderStarfield(world.starfield, ship);

  // Sun
  renderSun(world.sun);

  // Planets
  world.planets.forEach(p => renderPlanet(p));

  // Stations
  world.stations.forEach(s => renderStation(s, ship));

  // Anomalies
  world.anomalies.forEach(a => renderAnomaly(a, ship));

  // Ship trail
  if (ship) renderTrail(ship);

  // Target line (dashed line to targeted anomaly)
  if (ship && ship.targetAnomaly && !ship.targetAnomaly.scanned) {
    renderTargetLine(ship, ship.targetAnomaly);
  }

  // Ship
  if (ship) renderShip(ship);

  // Scan progress ring
  if (gameState.scanningAnomaly) {
    renderScanProgress(gameState.scanningAnomaly, ship);
  }

  // Docking indicator
  if (gameState.dockedStation) {
    renderDockIndicator(gameState.dockedStation, ship);
  }

  // Discovery banner (screenshot "discovery" scene and real finds)
  if (gameState._justScanned && gameState._scanBannerTimer > 0) {
    renderDiscoveryBanner(gameState._justScanned);
  }

  // Paused overlay
  if (state === CONFIG.STATE_PAUSED) {
    ctx.fillStyle = 'rgba(6,8,15,0.55)';
    ctx.fillRect(0, 0, CONFIG.CANVAS_W, CONFIG.CANVAS_H);
    ctx.font = 'bold 42px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#e8f0ff';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', CONFIG.CANVAS_W / 2, CONFIG.CANVAS_H / 2);
    ctx.font = '16px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#8aa0c8';
    ctx.fillText('Press P to resume', CONFIG.CANVAS_W / 2, CONFIG.CANVAS_H / 2 + 34);
  }

  // Update HUD DOM
  updateHUD(gameState);

  // Update log panel
  updateLogPanel(surveyLog);

  // Update nearest anomaly indicator
  updateNearestIndicator(gameState);

  // Scan hint
  updateScanHint(gameState);
}

function renderStarfield(stars, ship) {
  const vx = ship ? ship.vx : 0;
  const vy = ship ? ship.vy : 0;
  stars.forEach(star => {
    const px = star.x - vx * CONFIG.STARFIELD_PARALLAX * star.parallax * 0.1;
    const py = star.y - vy * CONFIG.STARFIELD_PARALLAX * star.parallax * 0.1;
    const twinkle = Math.sin(Date.now() * 0.001 * star.twinkleSpeed + star.twinklePhase) * 0.3 + 0.7;
    const alpha = star.brightness * twinkle;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(px % CONFIG.CANVAS_W, py % CONFIG.CANVAS_H, star.size, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function renderSun(sun) {
  const { x, y, radius, glowRadius, rotation } = sun;

  // Corona glow
  const gradient = ctx.createRadialGradient(x, y, radius * 0.5, x, y, glowRadius);
  gradient.addColorStop(0, 'rgba(255, 200, 50, 0.4)');
  gradient.addColorStop(0.5, 'rgba(255, 150, 30, 0.2)');
  gradient.addColorStop(1, 'rgba(255, 100, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Sun body
  const bodyGrad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  bodyGrad.addColorStop(0, '#fff8cc');
  bodyGrad.addColorStop(0.3, '#ffd14a');
  bodyGrad.addColorStop(0.7, '#ff9e4a');
  bodyGrad.addColorStop(1, '#cc6600');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail (subtle rotation lines)
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = 'rgba(255, 180, 40, 0.15)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * radius * 0.3, Math.sin(ang) * radius * 0.3);
    ctx.lineTo(Math.cos(ang) * radius * 0.9, Math.sin(ang) * radius * 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

function renderPlanet(p) {
  const { x, y, radius, hue, saturation, lightness, hasRings, ringHue, ringInner, ringOuter, craters, rotation } = p;

  // Rings first (behind planet)
  if (hasRings) {
    const ringGrad = ctx.createRadialGradient(x, y, ringInner, x, y, ringOuter);
    ringGrad.addColorStop(0, `hsla(${ringHue}, 60%, 50%, 0.3)`);
    ringGrad.addColorStop(0.5, `hsla(${ringHue}, 50%, 45%, 0.5)`);
    ringGrad.addColorStop(1, `hsla(${ringHue}, 40%, 40%, 0)`);
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.ellipse(x, y, ringOuter, ringOuter * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, ringInner, ringInner * 0.4, 0, 0, Math.PI * 2);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  // Planet body
  const bodyGrad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 0, x, y, radius);
  bodyGrad.addColorStop(0, `hsl(${hue}, ${saturation}%, ${lightness + 20}%)`);
  bodyGrad.addColorStop(0.7, `hsl(${hue}, ${saturation}%, ${lightness}%)`);
  bodyGrad.addColorStop(1, `hsl(${hue}, ${saturation}%, ${Math.max(10, lightness - 15)}%)`);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Craters
  if (craters.length > 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    craters.forEach(c => {
      ctx.fillStyle = `rgba(0,0,0,${c.darkness})`;
      ctx.beginPath();
      ctx.arc(Math.cos(c.angle) * c.dist, Math.sin(c.angle) * c.dist, c.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  // Name label (when close)
  ctx.font = '11px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(232,240,255,0.8)';
  ctx.textAlign = 'center';
  ctx.fillText(p.name, x, y - radius - 10);
}

function renderStation(s, ship) {
  const { x, y, radius, hue, rotation, docked } = s;

  // Docking beam
  if (docked && ship) {
    ctx.strokeStyle = 'rgba(74, 211, 255, 0.6)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 5]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ship.x, ship.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Station body (hexagon)
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = `hsl(${hue}, 80%, 50%)`;
  ctx.strokeStyle = `hsl(${hue}, 80%, 70%)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const px = Math.cos(ang) * radius;
    const py = Math.sin(ang) * radius * 0.6;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center glow
  const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.5);
  coreGrad.addColorStop(0, '#fff');
  coreGrad.addColorStop(1, `hsl(${hue}, 80%, 50%)`);
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Label
  ctx.font = '10px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(232,240,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('STATION', x, y + radius + 18);
}

function renderAnomaly(a, ship) {
  const { x, y, radius, scanned, scanProgress, pulsePhase, pulseSpeed, hue, glowIntensity } = a;

  if (scanned) {
    // Scanned: dimmed with checkmark
    ctx.globalAlpha = 0.35;
  }

  // Pulse glow
  const pulse = Math.sin(Date.now() * 0.001 * pulseSpeed + pulsePhase) * 0.5 + 0.5;
  const glowRadius = radius + 8 + pulse * 6 * glowIntensity;

  const glowGrad = ctx.createRadialGradient(x, y, radius, x, y, glowRadius);
  glowGrad.addColorStop(0, `hsla(${hue}, 80%, 60%, ${0.3 * glowIntensity * (scanned ? 0.3 : 1)})`);
  glowGrad.addColorStop(1, `hsla(${hue}, 80%, 60%, 0)`);
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Core
  const coreGrad = ctx.createRadialGradient(x - radius * 0.2, y - radius * 0.2, 0, x, y, radius);
  const baseSat = scanned ? 30 : 80;
  const baseLight = scanned ? 40 : 55;
  coreGrad.addColorStop(0, `hsl(${hue}, ${baseSat}%, ${baseLight + 20}%)`);
  coreGrad.addColorStop(1, `hsl(${hue}, ${baseSat}%, ${baseLight}%)`);
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Question mark or checkmark
  ctx.font = scanned ? 'bold 16px "IBM Plex Mono", monospace' : 'bold 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = scanned ? 'rgba(74, 255, 157, 0.9)' : 'rgba(255, 255, 255, 0.95)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(scanned ? '✓' : '?', x, y + (scanned ? 1 : 0));

  ctx.globalAlpha = 1;

  // Name label
  ctx.font = '10px "IBM Plex Mono", monospace';
  ctx.fillStyle = scanned ? 'rgba(138,160,200,0.6)' : 'rgba(232,240,255,0.8)';
  ctx.textAlign = 'center';
  ctx.fillText(a.name, x, y - radius - 10);
}

function renderTrail(ship) {
  if (!ship.trail || ship.trail.length < 2) return;

  ctx.strokeStyle = 'rgba(74, 211, 255, 0.6)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = ship.trail.length - 1; i > 0; i--) {
    const p1 = ship.trail[i];
    const p2 = ship.trail[i - 1];
    const life = p1.life;
    const alpha = life * 0.4;
    const width = Math.max(1, life * 3);

    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
}

function renderTargetLine(ship, target) {
  ctx.strokeStyle = 'rgba(74, 211, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function renderShip(ship) {
  const { x, y, vx, vy, radius, invuln } = ship;
  const angle = Math.atan2(vy, vx) - Math.PI / 2; // nose points in velocity direction

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Invulnerability flash
  if (invuln > 0) {
    ctx.globalAlpha = 0.5 + Math.sin(Date.now() * 0.02) * 0.5;
  }

  // Ship body (triangle)
  ctx.fillStyle = '#4ad3ff';
  ctx.strokeStyle = '#1a3a5c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -radius * 1.8); // nose
  ctx.lineTo(radius * 1.1, radius * 1.2); // right wing
  ctx.lineTo(radius * 0.3, radius * 0.5); // right indent
  ctx.lineTo(0, radius * 1.5); // tail center
  ctx.lineTo(-radius * 0.3, radius * 0.5); // left indent
  ctx.lineTo(-radius * 1.1, radius * 1.2); // left wing
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit
  ctx.fillStyle = 'rgba(232,240,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(0, -radius * 0.3, radius * 0.35, radius * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // Engine glow when thrusting (handled in main via ship.thrusting flag)
  if (ship.thrusting) {
    const grad = ctx.createRadialGradient(0, radius * 1.2, 0, 0, radius * 1.2, radius * 1.5);
    grad.addColorStop(0, '#ffd14a');
    grad.addColorStop(0.5, '#ff9e4a');
    grad.addColorStop(1, 'rgba(255,100,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, radius * 1.3, radius * 0.6, radius * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function renderScanProgress(anomaly, ship) {
  const { x, y, radius, scanProgress } = anomaly;
  if (scanProgress <= 0 || scanProgress >= 1) return;

  ctx.strokeStyle = 'rgba(74, 255, 157, 0.9)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, radius + 14, -Math.PI / 2, -Math.PI / 2 + scanProgress * Math.PI * 2);
  ctx.stroke();
}

function renderDiscoveryBanner(anomaly) {
  const w = 560;
  const h = 74;
  const x = (CONFIG.CANVAS_W - w) / 2;
  const y = 96;
  ctx.fillStyle = 'rgba(10,12,18,0.92)';
  ctx.strokeStyle = 'rgba(74,255,157,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.font = 'bold 20px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#4aff9d';
  ctx.textAlign = 'center';
  ctx.fillText('DISCOVERY!', CONFIG.CANVAS_W / 2, y + 30);
  ctx.font = '16px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText(anomaly.name, CONFIG.CANVAS_W / 2, y + 56);
}

function renderDockIndicator(station, ship) {
  ctx.strokeStyle = 'rgba(74, 211, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(station.x, station.y);
  ctx.lineTo(ship.x, ship.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // "REFUELING" text
  ctx.font = 'bold 12px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#4ad3ff';
  ctx.textAlign = 'center';
  ctx.fillText('REFUELING', (station.x + ship.x) / 2, (station.y + ship.y) / 2 - 20);
}

function updateHUD(gameState) {
  const { ship, time, score, muted, state } = gameState;
  if (!ship) return;

  const fuelPct = Math.max(0, Math.floor(ship.fuel));
  const hullPct = Math.max(0, Math.floor(ship.hull));

  if (hudElements.fuelBar) hudElements.fuelBar.style.width = fuelPct + '%';
  if (hudElements.fuelPct) hudElements.fuelPct.textContent = fuelPct + '%';
  if (hudElements.hullBar) hudElements.hullBar.style.width = hullPct + '%';
  if (hudElements.hullPct) hudElements.hullPct.textContent = hullPct + '%';
  if (hudElements.dataCount) hudElements.dataCount.textContent = `${gameState.anomaliesScanned}/6`;
  if (hudElements.timeEl) hudElements.timeEl.textContent = formatTime(time);
  if (hudElements.scoreEl) hudElements.scoreEl.textContent = score.toLocaleString();

  // Mute button
  if (hudElements.muteBtn) {
    hudElements.muteBtn.textContent = muted ? '🔇' : '🔊';
    hudElements.muteBtn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  }

  // Screen visibility
  const showTitle = state === CONFIG.STATE_TITLE;
  const showHowto = gameState.showHowto;
  const showVictory = state === CONFIG.STATE_VICTORY;
  const showDefeat = state === CONFIG.STATE_DEFEAT;

  if (hudElements.titleScreen) hudElements.titleScreen.style.display = showTitle ? 'flex' : 'none';
  if (hudElements.howtoPanel) hudElements.howtoPanel.style.display = showHowto ? 'flex' : 'none';
  if (hudElements.victoryScreen) hudElements.victoryScreen.style.display = showVictory ? 'flex' : 'none';
  if (hudElements.defeatScreen) hudElements.defeatScreen.style.display = showDefeat ? 'flex' : 'none';

  if (showVictory && hudElements.finalTime) {
    hudElements.finalTime.textContent = formatTime(time);
    hudElements.finalFuel.textContent = fuelPct + '%';
    hudElements.finalScore.textContent = score.toLocaleString();
    if (hudElements.finalLog) {
      // Compact rows (name + time only) so all 6 findings fit the panel.
      hudElements.finalLog.innerHTML = gameState.surveyLog.map(e =>
        `<div class="log-entry"><span class="log-name">${e.name}</span><span class="log-time">${e.time}</span></div>`
      ).join('');
    }
  }

  if (showDefeat && hudElements.defeatReason) {
    const reasons = {
      sun: 'Incinerated by the sun',
      hull: 'Hull breached — ship destroyed',
      drift: 'Adrift — out of fuel'
    };
    hudElements.defeatReason.textContent = reasons[gameState.defeatReason] || 'Mission failed';
    if (hudElements.defeatTime) hudElements.defeatTime.textContent = formatTime(time);
    if (hudElements.defeatFuel) hudElements.defeatFuel.textContent = fuelPct + '%';
    if (hudElements.defeatScore) hudElements.defeatScore.textContent = score.toLocaleString();
  }
}

function updateLogPanel(log) {
  if (!hudElements.logList) return;
  if (log.length === 0) {
    hudElements.logList.innerHTML = '<div class="log-empty">No anomalies surveyed yet</div>';
    return;
  }
  hudElements.logList.innerHTML = log.map((e, i) =>
    `<div class="log-entry"><span class="log-idx">${i + 1}.</span><span class="log-name">${e.name}</span><span class="log-time">${e.time}</span></div>`
  ).join('');
}

function updateNearestIndicator(gameState) {
  if (!hudElements.nearestInfo || !gameState.ship || !gameState.world) return;
  const { ship, world } = gameState;
  let nearest = null, nearestDist = Infinity;
  for (const a of world.anomalies) {
    if (a.scanned) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < nearestDist) { nearestDist = d; nearest = a; }
  }
  if (!nearest) {
    hudElements.nearestInfo.textContent = 'All anomalies surveyed';
    return;
  }
  const angle = Math.atan2(nearest.y - ship.y, nearest.x - ship.x);
  // Screen coords: 0 = east, +90° = south. Order matches clockwise from east.
  const dir = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8];
  hudElements.nearestInfo.innerHTML = `⬤ ${nearest.name} — ${Math.round(nearestDist)}px <span class="dir">${dir}</span>`;
}

function updateScanHint(gameState) {
  if (!hudElements.scanHint) return;
  const { ship, world, scanningAnomaly } = gameState;
  if (!ship || !world) { hudElements.scanHint.style.display = 'none'; return; }

  const speed = Math.hypot(ship.vx, ship.vy);
  let nearest = null, nearestDist = Infinity;
  for (const a of world.anomalies) {
    if (a.scanned) continue;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < nearestDist) { nearestDist = d; nearest = a; }
  }

  const canScan = nearest && nearestDist < CONFIG.ANOMALY_SCAN_RANGE && speed < CONFIG.ANOMALY_MAX_SCAN_SPEED;
  if (canScan) {
    hudElements.scanHint.style.display = 'block';
    if (scanningAnomaly) {
      const pct = Math.round(scanningAnomaly.scanProgress * 100);
      hudElements.scanHint.textContent = `Scanning... ${pct}% (hold E)`;
      hudElements.scanHint.style.color = '#4aff9d';
    } else {
      hudElements.scanHint.textContent = 'Hold E to scan';
      hudElements.scanHint.style.color = '#ffd14a';
    }
  } else {
    hudElements.scanHint.style.display = 'none';
  }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}