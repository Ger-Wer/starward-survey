// Starward Survey — game state machine and rules.
// Scanning anomalies, docking at stations, win/lose conditions, survey log.

import { CONFIG } from './config.js';
import { checkCollisions } from './physics.js';
import { playDiscoveryChord, playImpact, playVictoryFanfare } from './audio.js';

export function createInitialShip() {
  return {
    x: CONFIG.WORLD_W / 2 + 200, // start near sun but not in it
    y: CONFIG.WORLD_H / 2,
    vx: -30, // initial orbital-ish velocity
    vy: -40,
    radius: CONFIG.SHIP_RADIUS,
    fuel: CONFIG.SHIP_INITIAL_FUEL,
    hull: CONFIG.SHIP_INITIAL_HULL,
    invuln: 0,
    trail: [],
    targetAnomaly: null, // anomaly being targeted for UI line
    // Drift death tracking
    driftTimer: 0,
    lastThrustTime: 0
  };
}

export function createGameState() {
  return {
    // Core state
    state: CONFIG.STATE_TITLE,
    previousState: CONFIG.STATE_TITLE,
    world: null,
    ship: null,

    // Timing
    time: 0,
    startTime: 0,
    pauseStart: 0,
    totalPausedTime: 0,

    // Scanning
    scanningAnomaly: null,
    scanStartTime: 0,

    // Docking
    dockedStation: null,

    // Survey log
    surveyLog: [], // {name, time, description}
    anomaliesScanned: 0,

    // Score
    score: 0,

    // Audio
    muted: false,

    // Input
    input: {
      thrustUp: false,
      thrustDown: false,
      thrustLeft: false,
      thrustRight: false,
      scanHeld: false,
      pausePressed: false,
      mutePressed: false,
      helpPressed: false,
      restartPressed: false,
      startPressed: false,
      mouseX: 0,
      mouseY: 0,
      mouseDown: false
    },

    // UI
    showHowto: false,
    helpButtonHover: false,
    muteButtonHover: false,
    restartButtonHover: false,
    targetLineHover: null
  };
}

export function startGame(gameState, world) {
  gameState.world = world;
  gameState.ship = createInitialShip();
  gameState.state = CONFIG.STATE_PLAYING;
  gameState.time = 0;
  gameState.startTime = performance.now() / 1000;
  gameState.totalPausedTime = 0;
  gameState.surveyLog = [];
  gameState.anomaliesScanned = 0;
  gameState.score = 0;
  gameState.scanningAnomaly = null;
  gameState.dockedStation = null;
  gameState.ship.targetAnomaly = null;
  gameState.ship.driftTimer = 0;
}

export function updateGameState(gameState, dt, input) {
  const { ship, world, state } = gameState;
  if (!ship || !world || state !== CONFIG.STATE_PLAYING) return;

  // Update invulnerability timer
  if (ship.invuln > 0) {
    ship.invuln -= dt;
  }

  // Track thrust for drift death
  const thrusting = input.thrustUp || input.thrustDown || input.thrustLeft || input.thrustRight;
  if (thrusting) {
    ship.lastThrustTime = gameState.time;
  }

  // --- Collision checks ---
  const collisions = checkCollisions(ship, world);

  // Sun hit = instant defeat
  if (collisions.hitSun) {
    endGame(gameState, 'sun');
    return;
  }

  // Planet hit
  if (collisions.hitPlanet) {
    ship.hull -= CONFIG.SHIP_HULL_DAMAGE_PLANET;
    ship.invuln = CONFIG.SHIP_INVULN_TIME;
    playImpact();
    if (ship.hull <= 0) {
      endGame(gameState, 'hull');
      return;
    }
  }

  // --- Docking ---
  if (collisions.dockedStation && ship.fuel < 100) {
    gameState.dockedStation = collisions.dockedStation;
    collisions.dockedStation.docked = true;
    // Refuel
    ship.fuel += CONFIG.STATION_REFUEL_RATE * dt;
    if (ship.fuel > 100) ship.fuel = 100;
  } else if (gameState.dockedStation) {
    gameState.dockedStation.docked = false;
    gameState.dockedStation = null;
  }

  // --- Scanning ---
  const speed = Math.hypot(ship.vx, ship.vy);
  let nearestAnomaly = null;
  let nearestDist = Infinity;

  for (const a of world.anomalies) {
    if (a.scanned) continue;
    const dx = a.x - ship.x;
    const dy = a.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestAnomaly = a;
    }
  }

  // Update target anomaly for UI (closest unscanned)
  ship.targetAnomaly = nearestAnomaly;

  // Scan logic
  const canScan = nearestAnomaly &&
    nearestDist < CONFIG.ANOMALY_SCAN_RANGE &&
    speed < CONFIG.ANOMALY_MAX_SCAN_SPEED;

  if (canScan && input.scanHeld) {
    if (!gameState.scanningAnomaly) {
      gameState.scanningAnomaly = nearestAnomaly;
      gameState.scanStartTime = gameState.time;
      nearestAnomaly.scanProgress = 0;
    } else if (gameState.scanningAnomaly === nearestAnomaly) {
      const elapsed = gameState.time - gameState.scanStartTime;
      nearestAnomaly.scanProgress = Math.min(1, elapsed / CONFIG.ANOMALY_SCAN_TIME);
      if (elapsed >= CONFIG.ANOMALY_SCAN_TIME) {
        // Scan complete!
        completeScan(gameState, nearestAnomaly);
      }
    }
  } else {
    // Cancel scan
    if (gameState.scanningAnomaly) {
      gameState.scanningAnomaly.scanProgress = 0;
      gameState.scanningAnomaly = null;
    }
  }

  // --- Drift death (out of fuel, low speed, no station nearby) ---
  if (ship.fuel <= 0) {
    const nearStation = world.stations.some(s => {
      const dx = s.x - ship.x;
      const dy = s.y - ship.y;
      return Math.hypot(dx, dy) < CONFIG.STATION_DOCK_RANGE * 2;
    });
    if (speed < CONFIG.SHIP_DRIFT_DEATH_SPEED && !nearStation) {
      ship.driftTimer += dt;
      if (ship.driftTimer >= CONFIG.SHIP_DRIFT_DEATH_TIME) {
        endGame(gameState, 'drift');
        return;
      }
    } else {
      ship.driftTimer = 0;
    }
  } else {
    ship.driftTimer = 0;
  }

  // --- Victory check ---
  if (gameState.anomaliesScanned >= CONFIG.ANOMALY_COUNT) {
    endGame(gameState, 'victory');
  }

  // Discovery banner countdown
  if (gameState._scanBannerTimer > 0) {
    gameState._scanBannerTimer -= dt;
    if (gameState._scanBannerTimer <= 0) gameState._justScanned = null;
  }
}

function completeScan(gameState, anomaly) {
  anomaly.scanned = true;
  anomaly.scanProgress = 1;
  gameState.anomaliesScanned++;
  gameState.scanningAnomaly = null;

  // Log entry
  const descriptions = [
    'Ancient structure emitting low-frequency resonance.',
    'Crystalline formation refracting starlight in impossible patterns.',
    'Frozen gas clouds harmonizing at 17.4 Hz.',
    'Derelict vessel of unknown origin, systems dormant.',
    'Standing stones broadcasting prime number sequence.',
    'Stellar remnant with internal acoustic cavities.'
  ];
  const desc = descriptions[gameState.surveyLog.length % descriptions.length];

  gameState.surveyLog.push({
    name: anomaly.name,
    time: formatTime(gameState.time),
    description: desc
  });

  // Discovery banner (rendered for a few seconds, also in the shot scene)
  gameState._justScanned = anomaly;
  gameState._scanBannerTimer = 2.5;

  // Score: base + time bonus + fuel bonus
  const timeBonus = Math.max(0, 5000 - Math.floor(gameState.time * 10));
  const fuelBonus = Math.floor(gameState.ship.fuel * 5);
  gameState.score += 1000 + timeBonus + fuelBonus;
  playDiscoveryChord();
}

export function endGame(gameState, reason) {
  gameState.state = reason === 'victory' ? CONFIG.STATE_VICTORY : CONFIG.STATE_DEFEAT;
  gameState.defeatReason = reason;
  // Final score already accumulated during play
  if (reason === 'victory') playVictoryFanfare();
  else playImpact();
}

export function resetGame(gameState) {
  // Full reset for "Play Again" — but keep the SAME input object: setupInput
  // captured its reference, so replacing it would kill keyboard/mouse input.
  gameState.state = CONFIG.STATE_TITLE;
  gameState.world = null;
  gameState.ship = null;
  gameState.time = 0;
  gameState.surveyLog = [];
  gameState.anomaliesScanned = 0;
  gameState.score = 0;
  gameState.scanningAnomaly = null;
  gameState.dockedStation = null;
  gameState.defeatReason = null;
  gameState.showHowto = false;
  const input = gameState.input;
  input.thrustUp = false; input.thrustDown = false;
  input.thrustLeft = false; input.thrustRight = false;
  input.scanHeld = false; input.pausePressed = false; input.mutePressed = false;
  input.helpPressed = false; input.restartPressed = false; input.startPressed = false;
  input.mouseX = 0; input.mouseY = 0; input.mouseDown = false;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function getNearestAnomalyInfo(ship, world) {
  if (!ship || !world) return null;
  let nearest = null;
  let nearestDist = Infinity;
  for (const a of world.anomalies) {
    if (a.scanned) continue;
    const dx = a.x - ship.x;
    const dy = a.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = a;
    }
  }
  if (!nearest) return null;
  const angle = Math.atan2(nearest.y - ship.y, nearest.x - ship.x);
  return { anomaly: nearest, distance: nearestDist, angle };
}