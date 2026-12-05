// Vela Reach — the game itself: state, scanning, harvesting, the log, winning and losing.
// One job: hold the rules and advance them one frame at a time.

import { COLOURS, MISSION, WORLD } from './config.js';
import { buildWorld, distance, planetPosition, stationPosition } from './world.js';
import { createShip, stepShip } from './ship.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

/** A fresh game: new Reach, new ship, full tanks, an empty log. */
export function createGame(seed) {
  const game = {
    seed,
    world: buildWorld(seed),
    ship: createShip(),
    screen: SCREEN_TITLE,
    fuel: MISSION.fuelMax,
    cargo: 0,
    credits: 0,
    sol: 1,
    solClock: 0,
    log: [],
    scanTarget: null,
    harvestTarget: null,
    message: '',
    messageTimer: 0,
    elapsed: 0,
    stranded: false,
    timeUp: false,
    particles: [],
    discoveries: 0,
  };
  addLog(game, `Kestrel cleared ${MISSION.stationName}. Survey of the Reach begins.`);
  addLog(game, `Objective: chart all 6 worlds and haul ${MISSION.cargoGoal} units of cargo.`);
  return game;
}

/** Add a dated entry to the captain's log (newest last, capped at 40). */
export function addLog(game, text) {
  game.log.push({ sol: game.sol, text });
  if (game.log.length > 40) game.log.shift();
}

/** How many worlds are charted so far. */
export function chartedCount(game) {
  return game.world.planets.filter((p) => p.charted).length;
}

/** The mission is won when every world is charted and the cargo goal is met. */
export function missionComplete(game) {
  return chartedCount(game) === game.world.planets.length && game.cargo >= MISSION.cargoGoal;
}

/** Final score: credits for finds, plus a bonus for time left on the clock. */
export function finalScore(game) {
  const solsLeft = Math.max(0, MISSION.solsTotal - game.sol + 1);
  return game.credits + solsLeft * 15 + game.cargo * 2;
}

/** Nearest planet to the ship, with its distance. */
export function nearestPlanet(game) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of game.world.planets) {
    const pos = planetPosition(planet, game.world.timeSeconds);
    const d = distance(game.ship.x, game.ship.y, pos.x, pos.y) - planet.size;
    if (d < bestDist) { bestDist = d; best = { planet, pos, dist: d }; }
  }
  return best;
}

/** Begin a scan of a planet in range (costs fuel, takes a moment, then charts it). */
export function tryScan(game) {
  const near = nearestPlanet(game);
  if (!near || near.dist > MISSION.scanRange) {
    game.message = 'No world in scan range — fly closer.';
    game.messageTimer = 2.5;
    return;
  }
  if (near.planet.charted) {
    game.message = `${near.planet.name} is already charted.`;
    game.messageTimer = 2.5;
    return;
  }
  if (game.fuel < MISSION.scanFuelCost) {
    game.message = 'Not enough fuel to run the scanner.';
    game.messageTimer = 2.5;
    return;
  }
  game.scanTarget = near.planet;
  near.planet.scanProgress = 0.0001;
}

/** Begin harvesting a charted planet in range (takes a moment, then fills the hold). */
export function tryHarvest(game) {
  const near = nearestPlanet(game);
  if (!near || near.dist > MISSION.harvestRange) {
    game.message = 'Too far to harvest — close in on a charted world.';
    game.messageTimer = 2.5;
    return;
  }
  if (!near.planet.charted) {
    game.message = `${near.planet.name} is uncharted — scan it first (Q).`;
    game.messageTimer = 2.5;
    return;
  }
  if (near.planet.harvested) {
    game.message = `${near.planet.name} is already mined out.`;
    game.messageTimer = 2.5;
    return;
  }
  game.harvestTarget = near.planet;
  near.planet.harvestProgress = 0.0001;
}

/** Burst of sparks when a discovery lands. */
function burst(game, x, y, colour, count) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 140;
    game.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.9, colour });
  }
}

/** Finish a scan: chart the world, pay out credits, write the log. */
function finishScan(game, planet) {
  planet.charted = true;
  planet.scanProgress = 0;
  game.scanTarget = null;
  game.fuel = Math.max(0, game.fuel - MISSION.scanFuelCost);
  const payout = 12 + planet.yield;
  game.credits += payout;
  game.discoveries += 1;
  const pos = planetPosition(planet, game.world.timeSeconds);
  burst(game, pos.x, pos.y, planet.glow, 26);
  addLog(game, `Charted ${planet.name} (${planet.kind}) — ${planet.resource} deposits, yield ${planet.yield}. +${payout} cr.`);
  game.message = `${planet.name} charted! ${planet.resource} found.`;
  game.messageTimer = 3;
}

/** Finish a harvest: fill the hold, pay out credits, write the log. */
function finishHarvest(game, planet) {
  planet.harvested = true;
  planet.harvestProgress = 0;
  game.harvestTarget = null;
  game.cargo += planet.yield;
  const payout = planet.yield * 3;
  game.credits += payout;
  const pos = planetPosition(planet, game.world.timeSeconds);
  burst(game, pos.x, pos.y, '#8fe0a0', 30);
  addLog(game, `Harvested ${planet.yield} units of ${planet.resource} on ${planet.name}. Hold ${game.cargo}/${MISSION.cargoGoal}. +${payout} cr.`);
  game.message = `+${planet.yield} ${planet.resource} secured.`;
  game.messageTimer = 3;
}

/** Advance one frame of play: clock, ship, scan, harvest, refuel, win/lose. */
export function stepGame(game, input, dt) {
  if (game.screen !== SCREEN_PLAY) return;
  game.elapsed += dt;
  game.solClock += dt;
  if (game.solClock >= MISSION.solSeconds) {
    game.solClock -= MISSION.solSeconds;
    game.sol += 1;
    addLog(game, `Sol ${game.sol} begins. ${Math.max(0, MISSION.solsTotal - game.sol + 1)} sols left in the window.`);
  }
  const effectiveInput = game.fuel > 0
    ? input
    : { turn: input.turn, thrust: 0, brake: input.brake };
  const moved = stepShip(game.ship, effectiveInput, dt);
  if (moved.thrust > 0 && game.fuel > 0) {
    game.fuel = Math.max(0, game.fuel - MISSION.fuelPerThrustSecond * dt);
  }
  if (game.messageTimer > 0) game.messageTimer -= dt;

  // Scanning and harvesting tick while the ship holds station near the world.
  if (game.scanTarget) {
    const near = nearestPlanet(game);
    if (!near || near.planet !== game.scanTarget || near.dist > MISSION.scanRange + 40) {
      game.scanTarget.scanProgress = 0;
      game.scanTarget = null;
      game.message = 'Scan broken — hold position near the world.';
      game.messageTimer = 2.5;
    } else {
      game.scanTarget.scanProgress += dt / MISSION.scanSeconds;
      if (game.scanTarget.scanProgress >= 1) finishScan(game, game.scanTarget);
    }
  }
  if (game.harvestTarget) {
    const near = nearestPlanet(game);
    if (!near || near.planet !== game.harvestTarget || near.dist > MISSION.harvestRange + 40) {
      game.harvestTarget.harvestProgress = 0;
      game.harvestTarget = null;
      game.message = 'Harvest interrupted — stay close to the world.';
      game.messageTimer = 2.5;
    } else {
      game.harvestTarget.harvestProgress += dt / MISSION.harvestSeconds;
      if (game.harvestTarget.harvestProgress >= 1) finishHarvest(game, game.harvestTarget);
    }
  }

  // Refuel at Helios Station.
  const station = stationPosition(game.world);
  if (distance(game.ship.x, game.ship.y, station.x, station.y) < MISSION.refuelRange) {
    if (game.fuel < MISSION.fuelMax) {
      game.fuel = Math.min(MISSION.fuelMax, game.fuel + 34 * dt);
      if (game.fuel >= MISSION.fuelMax - 0.5) addLog(game, 'Tanks full at Helios Station. The Reach is open again.');
    }
  }

  // Discoveries: flying through an anomaly for the first time writes the log.
  for (const anomaly of game.world.anomalies) {
    if (!anomaly.found && distance(game.ship.x, game.ship.y, anomaly.x, anomaly.y) < anomaly.radius) {
      anomaly.found = true;
      game.credits += 8;
      game.discoveries += 1;
      burst(game, anomaly.x, anomaly.y, '#c9a7ff', 22);
      addLog(game, `Found ${anomaly.name} — ${anomaly.blurb}. +8 cr.`);
    }
  }

  // Particles fade.
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }

  // Endings.
  if (missionComplete(game)) {
    game.screen = SCREEN_WIN;
    addLog(game, `Survey complete. Kestrel returns with ${game.cargo} units and ${game.credits} credits.`);
    return;
  }
  if (game.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 6) {
    const nearStation = distance(game.ship.x, game.ship.y, station.x, station.y) < MISSION.refuelRange;
    if (!nearStation) {
      game.screen = SCREEN_LOSE;
      game.stranded = true;
      addLog(game, 'Tanks dry, drifting cold. The Kestrel never came home.');
    }
  }
  if (game.sol > MISSION.solsTotal) {
    game.screen = SCREEN_LOSE;
    game.timeUp = true;
    addLog(game, 'The survey window closed with worlds still uncharted.');
  }
}

/** Start a fresh survey from the title screen. */
export function startSurvey(game) {
  const fresh = createGame(game.seed);
  Object.assign(game, fresh);
  game.screen = SCREEN_PLAY;
}

/** Restart after a win or a loss. */
export function restartSurvey(game) {
  startSurvey(game);
}

export { COLOURS, WORLD };
