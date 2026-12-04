// Starward Survey — physics simulation.
// Gravity from sun and planets, ship thrust, collision detection.

import { CONFIG } from './config.js';

export function computeGravity(ship, world) {
  let gx = 0, gy = 0;
  const { sun, planets } = world;

  // Sun gravity (strong)
  const dxSun = sun.x - ship.x;
  const dySun = sun.y - ship.y;
  const distSunSq = dxSun * dxSun + dySun * dySun;
  const distSun = Math.sqrt(distSunSq);
  if (distSun > 0) {
    const force = sun.mass / distSunSq;
    gx += (dxSun / distSun) * force;
    gy += (dySun / distSun) * force;
  }

  // Planet gravity (weaker)
  planets.forEach(p => {
    const dx = p.x - ship.x;
    const dy = p.y - ship.y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq);
    if (dist > 0) {
      const force = p.mass / distSq;
      gx += (dx / dist) * force;
      gy += (dy / dist) * force;
    }
  });

  return { x: gx, y: gy };
}

export function applyThrust(ship, input, dt) {
  if (ship.fuel <= 0) return { x: 0, y: 0 };

  let tx = 0, ty = 0;
  if (input.thrustUp) ty -= 1;
  if (input.thrustDown) ty += 1;
  if (input.thrustLeft) tx -= 1;
  if (input.thrustRight) tx += 1;

  if (tx !== 0 || ty !== 0) {
    const len = Math.hypot(tx, ty);
    tx /= len;
    ty /= len;

    const accel = CONFIG.SHIP_THRUST_ACCEL * dt;
    ship.vx += tx * accel;
    ship.vy += ty * accel;
    ship.thrusting = true;

    // Fuel consumption
    ship.fuel -= CONFIG.SHIP_FUEL_CONSUMPTION * dt;
    if (ship.fuel < 0) ship.fuel = 0;

    return { x: tx * accel, y: ty * accel };
  }
  ship.thrusting = false;
  return { x: 0, y: 0 };
}

export function updateShipPhysics(ship, world, input, dt) {
  // Gravity
  const grav = computeGravity(ship, world);
  ship.vx += grav.x * dt;
  ship.vy += grav.y * dt;

  // Thrust
  applyThrust(ship, input, dt);

  // Clamp to max speed
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * CONFIG.SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * CONFIG.SHIP_MAX_SPEED;
  }

  // Position update
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Trail
  ship.trail.unshift({ x: ship.x, y: ship.y, life: 1 });
  if (ship.trail.length > CONFIG.TRAIL_MAX_POINTS) {
    ship.trail.pop();
  }
}

export function checkCollisions(ship, world) {
  const { sun, planets, stations } = world;
  const results = {
    hitSun: false,
    hitPlanet: null,
    dockedStation: null
  };

  // Sun collision = instant death
  const dxSun = ship.x - sun.x;
  const dySun = ship.y - sun.y;
  const distSun = Math.hypot(dxSun, dySun);
  if (distSun < sun.radius + CONFIG.SHIP_RADIUS) {
    results.hitSun = true;
    return results;
  }

  // Planet collision = hull damage + bounce
  if (ship.invuln <= 0) {
    for (const p of planets) {
      const dx = ship.x - p.x;
      const dy = ship.y - p.y;
      const dist = Math.hypot(dx, dy);
      const minDist = p.radius + CONFIG.SHIP_RADIUS;
      if (dist < minDist) {
        results.hitPlanet = p;
        // Bounce: reflect velocity away from planet
        const nx = dx / dist;
        const ny = dy / dist;
        const dot = ship.vx * nx + ship.vy * ny;
        if (dot < 0) {
          ship.vx -= 2 * dot * nx;
          ship.vy -= 2 * dot * ny;
        }
        // Push out of collision
        ship.x = p.x + nx * (minDist + 2);
        ship.y = p.y + ny * (minDist + 2);
        break; // Only one planet hit per frame
      }
    }
  }

  // Station docking check (handled in state.js, but we expose proximity)
  for (const s of stations) {
    const dx = ship.x - s.x;
    const dy = ship.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist < CONFIG.STATION_DOCK_RANGE && getShipSpeed(ship) < CONFIG.STATION_MAX_DOCK_SPEED) {
      results.dockedStation = s;
      break;
    }
  }

  return results;
}

export function getShipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}