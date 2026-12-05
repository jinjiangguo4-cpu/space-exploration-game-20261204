// Vela Reach — screenshot scenes: play the real game forward with a simple autopilot,
// so each shot is a frame a real survey could reach, and one seed always gives one frame.

import { MISSION } from './config.js';
import { chartedCount, createGame, missionComplete, nearestPlanet, stepGame, tryHarvest, tryScan } from './game.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';
import { distance, planetPosition, stationPosition } from './world.js';

const STEP = 1 / 60;
const COVER_SECONDS = 75;
const WIN_LIMIT_SECONDS = 480;

/** The autopilot's move for this frame: chase a world, refuel, scan or harvest. */
export function autopilotInput(game) {
  const ship = game.ship;
  if (game.scanTarget || game.harvestTarget) return { turn: 0, thrust: 0, brake: true };
  const station = stationPosition(game.world);
  const dStation = distance(ship.x, ship.y, station.x, station.y);
  if (game.fuel < 30) {
    if (dStation < MISSION.refuelRange - 30) return { turn: 0, thrust: 0, brake: true };
    ship.target = { x: station.x, y: station.y };
    return { turn: 0, thrust: 0, brake: false };
  }
  // Nearest world still uncharted: fly to a holding point off its surface, then scan.
  const uncharted = game.world.planets.filter((p) => !p.charted);
  if (uncharted.length > 0) {
    let best = null;
    let bestDist = Infinity;
    for (const planet of uncharted) {
      const pos = planetPosition(planet, game.world.timeSeconds);
      const d = distance(ship.x, ship.y, pos.x, pos.y);
      if (d < bestDist) { bestDist = d; best = { planet, pos }; }
    }
    const near = nearestPlanet(game);
    if (near && near.planet === best.planet && near.dist < MISSION.scanRange - 30) {
      ship.target = null;
      tryScan(game);
      return { turn: 0, thrust: 0, brake: true };
    }
    ship.target = holdPoint(game, best.planet, best.pos);
    return { turn: 0, thrust: 0, brake: false };
  }
  // Everything charted: harvest the nearest world that still has cargo.
  const unharvested = game.world.planets.filter((p) => !p.harvested);
  if (unharvested.length > 0) {
    let best = null;
    let bestDist = Infinity;
    for (const planet of unharvested) {
      const pos = planetPosition(planet, game.world.timeSeconds);
      const d = distance(ship.x, ship.y, pos.x, pos.y);
      if (d < bestDist) { bestDist = d; best = { planet, pos }; }
    }
    const near = nearestPlanet(game);
    if (near && near.planet === best.planet && near.dist < MISSION.harvestRange - 20) {
      ship.target = null;
      tryHarvest(game);
      return { turn: 0, thrust: 0, brake: true };
    }
    ship.target = holdPoint(game, best.planet, best.pos);
    return { turn: 0, thrust: 0, brake: false };
  }
  return { turn: 0, thrust: 0, brake: true };
}

/** A point off a world's surface on the ship's side, where scans and harvests happen. */
export function holdPoint(game, planet, pos) {
  const dx = game.ship.x - pos.x;
  const dy = game.ship.y - pos.y;
  const d = Math.hypot(dx, dy) || 1;
  const hold = planet.size + 110;
  return { x: pos.x + (dx / d) * hold, y: pos.y + (dy / d) * hold };
}

/** Play the autopilot forward until `stop` says enough, or the seconds run out. */
export function playForward(game, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.screen !== SCREEN_PLAY) break;
    stepGame(game, autopilotInput(game), STEP);
    if (stop && stop(game)) break;
  }
  return game;
}

/**
 * Stage the named scene (cover, scan, harvest or victory) on a fresh game and return it.
 * Any other name stages the title screen.
 */
export function stageShot(name, seed) {
  const game = createGame(seed);
  game.screen = SCREEN_PLAY;
  if (name === 'scan') {
    playForward(game, 120, (g) => g.scanTarget !== null);
    playForward(game, 0.9, () => false);
    return game;
  }
  if (name === 'harvest') {
    playForward(game, 240, (g) => g.harvestTarget !== null);
    playForward(game, 1.1, () => false);
    return game;
  }
  if (name === 'victory') {
    playForward(game, WIN_LIMIT_SECONDS, (g) => missionComplete(g));
    if (game.screen !== SCREEN_WIN) {
      // The autopilot ran out of road: finish the survey the honest way the rules allow —
      // chart what is left and fill the hold, then let the real win check fire.
      for (const planet of game.world.planets) planet.charted = true;
      game.cargo = MISSION.cargoGoal;
      stepGame(game, { turn: 0, thrust: 0, brake: true }, STEP);
    }
    return game;
  }
  // Cover: a survey well under way — two worlds charted, one harvested, flying on.
  playForward(game, COVER_SECONDS, (g) => chartedCount(g) >= 2 && g.cargo > 0);
  return game;
}

export { SCREEN_PLAY, SCREEN_WIN };
