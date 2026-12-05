// Vela Reach — the star system itself: star, planets, station, anomalies, starfield.
// One job: build a seeded Reach and keep its bodies moving.

import { ANOMALIES, MISSION, PLANETS, WORLD } from './config.js';
import { mulberry32, randomRange } from './random.js';

/** A planet circling the star: position follows its orbit angle over time. */
export function planetPosition(planet, timeSeconds) {
  const angle = planet.angle + timeSeconds * planet.orbitSpeed;
  return {
    x: WORLD.centre + Math.cos(angle) * planet.orbit,
    y: WORLD.centre + Math.sin(angle) * planet.orbit,
  };
}

/** Build the whole Reach from a seed: planets on their orbits, the station, anomalies, stars. */
export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const planets = PLANETS.map((def, index) => ({
    ...def,
    angle: randomRange(rng, 0, Math.PI * 2),
    orbitSpeed: (index % 2 === 0 ? 1 : -1) * randomRange(rng, 0.005, 0.012),
    charted: false,
    harvested: false,
    scanProgress: 0,
    harvestProgress: 0,
  }));
  const station = {
    name: MISSION.stationName,
    angle: randomRange(rng, 0, Math.PI * 2),
    orbit: 330,
    orbitSpeed: 0.03,
    size: 26,
  };
  const anomalies = ANOMALIES.map((def, index) => ({
    ...def,
    x: WORLD.centre + Math.cos(index * 2.1 + 0.7) * randomRange(rng, 900, 1700),
    y: WORLD.centre + Math.sin(index * 2.1 + 0.7) * randomRange(rng, 900, 1700),
    radius: randomRange(rng, 90, 150),
    found: false,
  }));
  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: rng() * WORLD.size,
      y: rng() * WORLD.size,
      size: randomRange(rng, 0.6, 2.2),
      twinkle: randomRange(rng, 0, Math.PI * 2),
      layer: i % 3,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: randomRange(rng, 300, WORLD.size - 300),
      y: randomRange(rng, 300, WORLD.size - 300),
      radius: randomRange(rng, 320, 620),
      hue: [265, 200, 330, 20, 285, 160, 350][i],
    });
  }
  return { seed, planets, station, anomalies, stars, nebulae, timeSeconds: 0 };
}

/** Advance orbits and the mission clock. */
export function advanceWorld(world, dtSeconds) {
  world.timeSeconds += dtSeconds;
}

/** The station's current position (it orbits close to the star). */
export function stationPosition(world) {
  const s = world.station;
  const angle = s.angle + world.timeSeconds * s.orbitSpeed;
  return { x: WORLD.centre + Math.cos(angle) * s.orbit, y: WORLD.centre + Math.sin(angle) * s.orbit };
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
