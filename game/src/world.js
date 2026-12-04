// Starward Survey — world generation.
// Builds the Kestrel Reach star system: sun, planets, anomalies, fuel stations,
// and the background starfield. Deterministic via seeded RNG.

import { CONFIG } from './config.js';
import { createRNG } from './random.js';

export function createSun(rng) {
  return {
    x: CONFIG.WORLD_W / 2,
    y: CONFIG.WORLD_H / 2,
    radius: CONFIG.SUN_RADIUS,
    glowRadius: CONFIG.SUN_GLOW_RADIUS,
    mass: CONFIG.SUN_MASS,
    type: 'sun',
    // Visual properties
    baseHue: 45, // yellow-orange
    coronaHue: 25,
    rotation: 0,
    rotationSpeed: 0.0008
  };
}

export function createPlanets(rng) {
  const planets = [];
  const usedAngles = [];
  const cx = CONFIG.WORLD_W / 2;
  const cy = CONFIG.WORLD_H / 2;

  for (let i = 0; i < CONFIG.PLANET_COUNT; i++) {
    // Pick orbit radius with some spacing
    const orbitRadius = CONFIG.PLANET_MIN_ORBIT +
      (CONFIG.PLANET_MAX_ORBIT - CONFIG.PLANET_MIN_ORBIT) * rng.next();

    // Pick angle not too close to previous planets
    let angle;
    let attempts = 0;
    do {
      angle = rng.next() * Math.PI * 2;
      attempts++;
    } while (attempts < 20 && usedAngles.some(a => Math.abs(a - angle) < 0.6));
    usedAngles.push(angle);

    const radius = CONFIG.PLANET_MIN_RADIUS +
      (CONFIG.PLANET_MAX_RADIUS - CONFIG.PLANET_MIN_RADIUS) * rng.next();

    const speed = CONFIG.PLANET_MIN_SPEED +
      (CONFIG.PLANET_MAX_SPEED - CONFIG.PLANET_MIN_SPEED) * rng.next();

    const direction = rng.nextBool() ? 1 : -1;

    // Visual variety
    const hue = rng.next() * 360;
    const hasRings = rng.nextBool(0.3);
    const ringHue = (hue + 30 + rng.next() * 60) % 360;
    const hasCraters = rng.nextBool(0.7);
    const craterCount = hasCraters ? 8 + rng.nextInt(12) : 0;
    const craters = [];
    for (let c = 0; c < craterCount; c++) {
      craters.push({
        angle: rng.next() * Math.PI * 2,
        dist: radius * (0.2 + rng.next() * 0.6),
        size: 2 + rng.next() * (radius * 0.15),
        darkness: 0.2 + rng.next() * 0.3
      });
    }

    planets.push({
      name: CONFIG.PLANET_NAMES[i] || `Planet ${i + 1}`,
      orbitRadius,
      angle,
      angularSpeed: speed * direction,
      radius,
      mass: radius * CONFIG.PLANET_MASS_MULT,
      type: 'planet',
      // Visual
      hue,
      saturation: 50 + rng.next() * 30,
      lightness: 35 + rng.next() * 20,
      hasRings,
      ringHue,
      ringInner: radius * 1.25,
      ringOuter: radius * 1.65,
      craters,
      rotation: rng.next() * Math.PI * 2,
      rotationSpeed: (rng.next() - 0.5) * 0.0004
    });
  }
  return planets;
}

export function createAnomalies(rng, planets) {
  const anomalies = [];
  const cx = CONFIG.WORLD_W / 2;
  const cy = CONFIG.WORLD_H / 2;
  const sunRadius = CONFIG.SUN_RADIUS;

  // Place anomalies at various distances from sun, avoiding planets
  for (let i = 0; i < CONFIG.ANOMALY_COUNT; i++) {
    let x, y;
    let attempts = 0;
    do {
      // Distance from sun: between inner and outer planet orbits
      const minDist = sunRadius + 40;
      const maxDist = Math.max(...planets.map(p => p.orbitRadius)) + 80;
      const dist = minDist + rng.next() * (maxDist - minDist);
      const angle = rng.next() * Math.PI * 2;
      x = cx + Math.cos(angle) * dist;
      y = cy + Math.sin(angle) * dist;
      attempts++;
    } while (attempts < 50 && (
      // Too close to sun
      Math.hypot(x - cx, y - cy) < sunRadius + 30 ||
      // Too close to any planet
      planets.some(p => Math.hypot(x - p.x, y - p.y) < p.radius + 50) ||
      // Too close to other anomalies
      anomalies.some(a => Math.hypot(x - a.x, y - a.y) < 80)
    ));

    anomalies.push({
      name: CONFIG.ANOMALY_NAMES[i] || `Anomaly ${i + 1}`,
      x, y,
      radius: CONFIG.ANOMALY_RADIUS,
      type: 'anomaly',
      scanned: false,
      scanProgress: 0,
      // Visual pulse
      pulsePhase: rng.next() * Math.PI * 2,
      pulseSpeed: 2 + rng.next() * 3,
      // Color
      hue: 180 + rng.next() * 60, // cyan-teal range
      glowIntensity: 0.6 + rng.next() * 0.4
    });
  }
  return anomalies;
}

export function createStations(rng, planets) {
  const stations = [];
  const cx = CONFIG.WORLD_W / 2;
  const cy = CONFIG.WORLD_H / 2;

  for (let i = 0; i < CONFIG.STATION_COUNT; i++) {
    let x, y;
    let attempts = 0;
    do {
      // Place stations in the mid-system, away from sun and planets
      const minDist = CONFIG.SUN_RADIUS + 100;
      const maxDist = Math.max(...planets.map(p => p.orbitRadius)) + 40;
      const dist = minDist + rng.next() * (maxDist - minDist);
      const angle = rng.next() * Math.PI * 2;
      x = cx + Math.cos(angle) * dist;
      y = cy + Math.sin(angle) * dist;
      attempts++;
    } while (attempts < 50 && (
      Math.hypot(x - cx, y - cy) < CONFIG.SUN_RADIUS + 80 ||
      planets.some(p => Math.hypot(x - p.x, y - p.y) < p.radius + 70) ||
      stations.some(s => Math.hypot(x - s.x, y - s.y) < 120)
    ));

    stations.push({
      x, y,
      radius: CONFIG.STATION_RADIUS,
      type: 'station',
      // Visual
      hue: 60, // yellow-orange
      rotation: 0,
      rotationSpeed: 0.002,
      docked: false,
      dockProgress: 0
    });
  }
  return stations;
}

export function createStarfield(rng) {
  const stars = [];
  for (let i = 0; i < CONFIG.STAR_COUNT; i++) {
    stars.push({
      x: rng.next() * CONFIG.WORLD_W,
      y: rng.next() * CONFIG.WORLD_H,
      size: 0.5 + rng.next() * 1.5,
      brightness: 0.3 + rng.next() * 0.7,
      twinkleSpeed: 0.5 + rng.next() * 2,
      twinklePhase: rng.next() * Math.PI * 2,
      // Parallax layer (0 = fixed background, 1 = moves with camera)
      parallax: rng.next() * CONFIG.STARFIELD_PARALLAX
    });
  }
  return stars;
}

export function createWorld(seed = CONFIG.DEFAULT_SEED) {
  const rng = createRNG(seed);
  const sun = createSun(rng);
  const planets = createPlanets(rng);
  // Update planet positions from orbital elements
  planets.forEach(p => {
    p.x = sun.x + Math.cos(p.angle) * p.orbitRadius;
    p.y = sun.y + Math.sin(p.angle) * p.orbitRadius;
  });
  const anomalies = createAnomalies(rng, planets);
  const stations = createStations(rng, planets);
  const starfield = createStarfield(rng);

  return {
    sun,
    planets,
    anomalies,
    stations,
    starfield,
    rng // keep for any runtime randomness (e.g., particle effects)
  };
}

export function updateWorld(world, dt) {
  const { sun, planets } = world;
  // Update planet orbits
  planets.forEach(p => {
    p.angle += p.angularSpeed * dt * 1000; // dt in seconds, speed in rad/ms
    p.x = sun.x + Math.cos(p.angle) * p.orbitRadius;
    p.y = sun.y + Math.sin(p.angle) * p.orbitRadius;
    p.rotation += p.rotationSpeed * dt * 1000;
  });
  // Sun rotation
  sun.rotation += sun.rotationSpeed * dt * 1000;
  // Station rotation
  world.stations.forEach(s => {
    s.rotation += s.rotationSpeed * dt * 1000;
  });
}