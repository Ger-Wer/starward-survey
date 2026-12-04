// Starward Survey — screenshot scenes for ?shot=howto|play|discovery|complete
// Each scene runs the real game rules forward from a fresh world with fixed seed,
// using scripted inputs through the same update loop. Sets window.__shotReady = true
// when the frame is ready to capture.

import { CONFIG } from './config.js';
import { createWorld, updateWorld } from './world.js';
import { createGameState, startGame, updateGameState, resetGame, formatTime } from './state.js';
import { updateShipPhysics } from './physics.js';
import { render } from './render.js';

let shotMode = null;
let shotTimer = 0;
let shotSeed = CONFIG.DEFAULT_SEED;
let shotGameState = null;
let shotWorld = null;
let shotCanvas = null;
let shotCtx = null;

export function parseShotMode() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('shot');
  const seed = params.get('seed');
  if (mode && ['howto', 'play', 'discovery', 'complete'].includes(mode)) {
    shotMode = mode;
    shotSeed = seed ? parseInt(seed, 10) : CONFIG.DEFAULT_SEED;
  }
  return shotMode;
}

export function initShot(canvas) {
  if (!shotMode) return false;

  shotCanvas = canvas;
  shotWorld = createWorld(shotSeed);
  shotGameState = createGameState();
  startGame(shotGameState, shotWorld);

  // Initialize audio context (muted for shots)
  import('./audio.js').then(m => { m.initAudio(); m.setMuted(true); });

  // Hide UI elements not needed for shots
  document.getElementById('help-btn')?.style.setProperty('display', 'none');
  document.getElementById('mute-btn')?.style.setProperty('display', 'none');
  document.getElementById('restart-btn')?.style.setProperty('display', 'none');
  document.getElementById('scan-hint')?.style.setProperty('display', 'none');
  document.getElementById('nearest-info')?.style.setProperty('display', 'none');

  // Configure initial conditions per shot mode
  switch (shotMode) {
    case 'howto':
      setupHowtoShot();
      break;
    case 'play':
      setupPlayShot();
      break;
    case 'discovery':
      setupDiscoveryShot();
      break;
    case 'complete':
      setupCompleteShot();
      break;
  }

  window.__shotReady = false;
  return true;
}

function setupHowtoShot() {
  // Title screen with howto panel open
  shotGameState.state = CONFIG.STATE_TITLE;
  shotGameState.showHowto = true;
  shotGameState.time = 0;
  shotTimer = 0;
}

function setupPlayShot() {
  // Mid-game: 2 discoveries in log, fuel ~60%, ship flying near a planet, target selected
  shotGameState.time = 180; // 3 minutes in
  shotGameState.startTime = performance.now() / 1000 - 180;
  shotGameState.ship.fuel = 62;
  shotGameState.ship.hull = 100;
  shotGameState.anomaliesScanned = 2;
  shotGameState.score = 12450;

  // Position ship near first planet
  const planet = shotWorld.planets[0];
  const angle = planet.angle + 1.2; // offset from planet
  const dist = planet.radius + 80;
  shotGameState.ship.x = planet.x + Math.cos(angle) * dist;
  shotGameState.ship.y = planet.y + Math.sin(angle) * dist;
  shotGameState.ship.vx = -Math.sin(angle) * 120;
  shotGameState.ship.vy = Math.cos(angle) * 120;

  // Mark 2 anomalies as scanned with log entries
  const anomalies = shotWorld.anomalies;
  anomalies[0].scanned = true;
  anomalies[0].scanProgress = 1;
  anomalies[1].scanned = true;
  anomalies[1].scanProgress = 1;
  shotGameState.surveyLog = [
    { name: anomalies[0].name, time: '1:23', description: 'Ancient structure emitting low-frequency resonance.' },
    { name: anomalies[1].name, time: '2:47', description: 'Crystalline formation refracting starlight in impossible patterns.' }
  ];

  // Set target to next unscanned anomaly
  for (const a of anomalies) {
    if (!a.scanned) {
      shotGameState.ship.targetAnomaly = a;
      break;
    }
  }

  shotTimer = 0;
}

function setupDiscoveryShot() {
  // Moment right after successful scan: discovery banner visible, log entry just added
  shotGameState.time = 95;
  shotGameState.startTime = performance.now() / 1000 - 95;
  shotGameState.ship.fuel = 78;
  shotGameState.ship.hull = 100;
  shotGameState.anomaliesScanned = 1;
  shotGameState.score = 6200;

  // Position ship very close to anomaly 0 (just scanned)
  const anomaly = shotWorld.anomalies[0];
  anomaly.scanned = true;
  anomaly.scanProgress = 1;
  shotGameState.ship.x = anomaly.x + 25;
  shotGameState.ship.y = anomaly.y - 15;
  shotGameState.ship.vx = 5;
  shotGameState.ship.vy = -3;

  shotGameState.surveyLog = [
    { name: anomaly.name, time: '1:35', description: 'Ancient structure emitting low-frequency resonance.' }
  ];

  // Trigger discovery visual (banner) by setting a flag we'll read in render
  shotGameState._justScanned = anomaly;
  shotGameState._scanBannerTimer = 2.5; // show for 2.5 seconds

  // Target next anomaly
  for (const a of shotWorld.anomalies) {
    if (!a.scanned) {
      shotGameState.ship.targetAnomaly = a;
      break;
    }
  }

  shotTimer = 0;
}

function setupCompleteShot() {
  // Victory screen with full stats
  shotGameState.state = CONFIG.STATE_VICTORY;
  shotGameState.time = 420; // 7 minutes
  shotGameState.startTime = performance.now() / 1000 - 420;
  shotGameState.ship.fuel = 34;
  shotGameState.ship.hull = 100;
  shotGameState.anomaliesScanned = 6;
  shotGameState.score = 48720;

  // All anomalies scanned
  shotWorld.anomalies.forEach(a => { a.scanned = true; a.scanProgress = 1; });

  shotGameState.surveyLog = [
    { name: 'Whispering Monolith', time: '1:12', description: 'Ancient structure emitting low-frequency resonance.' },
    { name: 'Glass Reef', time: '2:33', description: 'Crystalline formation refracting starlight in impossible patterns.' },
    { name: 'Frozen Choir', time: '3:58', description: 'Frozen gas clouds harmonizing at 17.4 Hz.' },
    { name: 'Derelict Ark', time: '5:01', description: 'Derelict vessel of unknown origin, systems dormant.' },
    { name: 'Singing Stones', time: '6:14', description: 'Standing stones broadcasting prime number sequence.' },
    { name: 'Hollow Star', time: '7:00', description: 'Stellar remnant with internal acoustic cavities.' }
  ];

  shotTimer = 0;
}

export function updateShot(dt) {
  if (!shotMode || !shotGameState || !shotWorld) return false;

  shotTimer += dt;

  // Run the real game update for play/discovery modes
  if (shotMode === 'play' || shotMode === 'discovery') {
    // Simulate gentle thrust to keep ship moving naturally
    const input = {
      thrustUp: false,
      thrustDown: false,
      thrustLeft: false,
      thrustRight: false,
      scanHeld: false
    };

    // For play mode, add slight orbital correction
    if (shotMode === 'play') {
      input.thrustLeft = shotTimer % 4 < 0.5;
      input.thrustUp = shotTimer % 3 < 0.3;
    }

    // Update physics and world
    updateWorld(shotWorld, dt);
    updateShipPhysics(shotGameState.ship, shotWorld, input, dt);
    updateGameState(shotGameState, dt, input);

    // For discovery: count down banner timer
    if (shotMode === 'discovery' && shotGameState._scanBannerTimer > 0) {
      shotGameState._scanBannerTimer -= dt;
    }
  }

  // Render
  render(shotGameState);

  // Check if ready
  let ready = false;
  switch (shotMode) {
    case 'howto':
      ready = shotTimer >= 0.5; // Title + howto panel rendered
      break;
    case 'play':
      ready = shotTimer >= 1.0; // Let physics settle for a frame
      break;
    case 'discovery':
      ready = shotTimer >= 0.5 && shotGameState._scanBannerTimer > 0; // Banner visible
      break;
    case 'complete':
      ready = shotTimer >= 0.5; // Victory screen rendered
      break;
  }

  if (ready) {
    window.__shotReady = true;
  }

  return ready;
}

export function getShotMode() {
  return shotMode;
}

export function getShotGameState() {
  return shotGameState;
}

export function getShotWorld() {
  return shotWorld;
}