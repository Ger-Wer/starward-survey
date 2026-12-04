// Starward Survey — configuration constants.
// All gameplay numbers live here so they're easy to tune and audit.

export const CONFIG = {
  // Canvas / world
  CANVAS_W: 1280,
  CANVAS_H: 720,
  WORLD_W: 1280,
  WORLD_H: 720,

  // Sun
  SUN_RADIUS: 80,
  SUN_MASS: 500000,
  SUN_GLOW_RADIUS: 120,

  // Planets
  PLANET_COUNT: 5,
  PLANET_MIN_RADIUS: 30,
  PLANET_MAX_RADIUS: 55,
  PLANET_MIN_ORBIT: 180,
  PLANET_MAX_ORBIT: 320,
  PLANET_MIN_SPEED: 0.00015,
  PLANET_MAX_SPEED: 0.00035,
  PLANET_MASS_MULT: 1200, // mass = radius * PLANET_MASS_MULT
  PLANET_NAMES: ['Tess', 'Korrin', 'Veyla', 'Mire', 'Ostro'],

  // Anomalies
  ANOMALY_COUNT: 6,
  ANOMALY_RADIUS: 18,
  ANOMALY_SCAN_RANGE: 70,
  ANOMALY_MAX_SCAN_SPEED: 60,
  ANOMALY_SCAN_TIME: 1.5, // seconds
  ANOMALY_NAMES: [
    'Whispering Monolith',
    'Glass Reef',
    'Frozen Choir',
    'Derelict Ark',
    'Singing Stones',
    'Hollow Star'
  ],

  // Fuel stations
  STATION_COUNT: 2,
  STATION_RADIUS: 22,
  STATION_DOCK_RANGE: 60,
  STATION_MAX_DOCK_SPEED: 50,
  STATION_REFUEL_RATE: 25, // % per second

  // Ship
  SHIP_RADIUS: 10,
  SHIP_THRUST_ACCEL: 140, // px/s^2
  SHIP_MAX_SPEED: 260, // px/s
  SHIP_FUEL_CONSUMPTION: 6, // % per second at full thrust
  SHIP_INITIAL_FUEL: 100,
  SHIP_INITIAL_HULL: 100,
  SHIP_HULL_DAMAGE_PLANET: 25,
  SHIP_INVULN_TIME: 0.8, // seconds after planet hit
  SHIP_DRIFT_DEATH_SPEED: 8, // px/s
  SHIP_DRIFT_DEATH_TIME: 3, // seconds below threshold with no station nearby

  // Visual
  STAR_COUNT: 180,
  STARFIELD_PARALLAX: 0.15,
  TRAIL_MAX_POINTS: 60,
  TRAIL_FADE_TIME: 1.2,

  // UI
  HUD_FONT: '14px "IBM Plex Mono", "JetBrains Mono", monospace',
  HUD_LARGE_FONT: '18px "IBM Plex Mono", "JetBrains Mono", monospace',
  LOG_FONT: '12px "IBM Plex Mono", "JetBrains Mono", monospace',
  PANEL_BG: 'rgba(10,12,18,0.92)',
  PANEL_BORDER: 'rgba(120,160,255,0.35)',
  ACCENT_CYAN: '#4ad3ff',
  ACCENT_GOLD: '#ffd14a',
  ACCENT_GREEN: '#4aff9d',
  ACCENT_RED: '#ff5a5a',
  ACCENT_ORANGE: '#ff9e4a',
  TEXT_DIM: '#8aa0c8',
  TEXT_BRIGHT: '#e8f0ff',

  // Game states
  STATE_TITLE: 'title',
  STATE_PLAYING: 'playing',
  STATE_PAUSED: 'paused',
  STATE_HOWTO: 'howto',
  STATE_VICTORY: 'victory',
  STATE_DEFEAT: 'defeat',

  // Random seed
  DEFAULT_SEED: 7
};