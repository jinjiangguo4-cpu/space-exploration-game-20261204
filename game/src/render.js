// Vela Reach — everything the eye sees: the Reach, the Kestrel, the HUD and the log.
// One job: draw one frame of the game on the canvas.

import { COLOURS, MISSION, VIEW, WORLD } from './config.js';
import { chartedCount, finalScore, nearestPlanet } from './game.js';
import { distance, planetPosition, stationPosition } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

/** Where the camera looks: follows the ship, clamped to the Reach. */
export function cameraFor(game) {
  const cx = Math.max(VIEW.width / 2, Math.min(WORLD.size - VIEW.width / 2, game.ship.x));
  const cy = Math.max(VIEW.height / 2, Math.min(WORLD.size - VIEW.height / 2, game.ship.y));
  return { x: cx - VIEW.width / 2, y: cy - VIEW.height / 2 };
}

/** Draw the deep-space backdrop: nebulae, then the starfield. */
export function drawBackdrop(ctx, game, camera) {
  const g = ctx.createRadialGradient(640, 360, 60, 640, 360, 900);
  g.addColorStop(0, '#0a1226');
  g.addColorStop(1, '#04060d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const nebula of game.world.nebulae) {
    const sx = nebula.x - camera.x;
    const sy = nebula.y - camera.y;
    if (sx < -nebula.radius || sx > VIEW.width + nebula.radius || sy < -nebula.radius || sy > VIEW.height + nebula.radius) continue;
    const ng = ctx.createRadialGradient(sx, sy, 10, sx, sy, nebula.radius);
    ng.addColorStop(0, `hsla(${nebula.hue}, 70%, 32%, 0.20)`);
    ng.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = ng;
    ctx.fillRect(sx - nebula.radius, sy - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }
  for (const star of game.world.stars) {
    const parallax = 0.25 + star.layer * 0.25;
    const sx = (star.x * parallax - camera.x * parallax) % VIEW.width;
    const sy = (star.y * parallax - camera.y * parallax) % VIEW.height;
    const px = sx < 0 ? sx + VIEW.width : sx;
    const py = sy < 0 ? sy + VIEW.height : sy;
    const tw = 0.55 + 0.45 * Math.sin(game.world.timeSeconds * 2 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfeaff';
    ctx.fillRect(px, py, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

/** Draw the star Vela Prime with its glow. */
export function drawStar(ctx, camera) {
  const sx = WORLD.centre - camera.x;
  const sy = WORLD.centre - camera.y;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 190);
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  glow.addColorStop(0.25, 'rgba(255, 190, 90, 0.45)');
  glow.addColorStop(1, 'rgba(255, 160, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 190, sy - 190, 380, 380);
  const core = ctx.createRadialGradient(sx - 12, sy - 12, 4, sx, sy, 52);
  core.addColorStop(0, '#fff8dd');
  core.addColorStop(0.6, '#ffd76a');
  core.addColorStop(1, '#ff9d3c');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VELA PRIME', sx, sy + 74);
}

/** Draw every orbit path, so the Reach's structure reads even off-planet. */
export function drawOrbits(ctx, game, camera) {
  ctx.strokeStyle = 'rgba(160, 190, 230, 0.14)';
  ctx.lineWidth = 1;
  for (const planet of game.world.planets) {
    ctx.beginPath();
    ctx.arc(WORLD.centre - camera.x, WORLD.centre - camera.y, planet.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Draw one planet: sphere, night side, ring for Hollow, name and status. */
export function drawPlanet(ctx, game, planet, camera) {
  const pos = planetPosition(planet, game.world.timeSeconds);
  const sx = pos.x - camera.x;
  const sy = pos.y - camera.y;
  if (sx < -160 || sx > VIEW.width + 160 || sy < -160 || sy > VIEW.height + 160) return;
  if (planet.ringed) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(236, 217, 168, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.size * 1.75, planet.size * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const sphere = ctx.createRadialGradient(sx - planet.size * 0.4, sy - planet.size * 0.45, planet.size * 0.1, sx, sy, planet.size);
  sphere.addColorStop(0, planet.base);
  sphere.addColorStop(0.7, planet.deep);
  sphere.addColorStop(1, '#0a0f1c');
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(sx, sy, planet.size, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands for a lived-in look.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, planet.size, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy - planet.size * 0.35, planet.size * 0.9, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sx, sy + planet.size * 0.5, planet.size * 0.8, Math.PI + 0.4, Math.PI * 2 - 0.4);
  ctx.stroke();
  ctx.restore();
  // Scan / harvest progress ring.
  const progress = Math.max(planet.scanProgress, planet.harvestProgress);
  if (progress > 0) {
    ctx.strokeStyle = planet.scanProgress > 0 ? '#ffd166' : '#8fe0a0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, planet.size + 14, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(planet.scanProgress > 0 ? 'SCANNING…' : 'HARVESTING…', sx, sy - planet.size - 24);
  }
  // Range ring when this is the nearest world.
  const near = nearestPlanet(game);
  if (near && near.planet === planet && game.screen === SCREEN_PLAY) {
    ctx.strokeStyle = planet.charted ? 'rgba(143, 224, 160, 0.5)' : 'rgba(255, 209, 102, 0.5)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, planet.size + MISSION.scanRange * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name.toUpperCase(), sx, sy + planet.size + 22);
  ctx.fillStyle = planet.charted ? '#8fe0a0' : COLOURS.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  const status = planet.charted
    ? (planet.harvested ? `${planet.resource} · mined out` : `${planet.resource} · yield ${planet.yield}`)
    : `${planet.kind} · uncharted`;
  ctx.fillText(status, sx, sy + planet.size + 40);
}

/** Draw Helios Station: a small ringed dock with a beacon. */
export function drawStation(ctx, game, camera) {
  const pos = stationPosition(game.world);
  const sx = pos.x - camera.x;
  const sy = pos.y - camera.y;
  if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) return;
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c3a5e';
  ctx.beginPath();
  ctx.arc(sx, sy, 12, 0, Math.PI * 2);
  ctx.fill();
  const blink = 0.5 + 0.5 * Math.sin(game.world.timeSeconds * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe6ff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  // Keep the label clear of the captain's log panel (bottom left).
  const labelY = sx < 470 && sy > 540 ? sy - 42 : sy + 42;
  ctx.fillText('HELIOS STATION · REFUEL', sx, labelY);
}

/** Draw an anomaly as a soft violet haze with its name. */
export function drawAnomaly(ctx, game, anomaly, camera) {
  const sx = anomaly.x - camera.x;
  const sy = anomaly.y - camera.y;
  if (sx < -200 || sx > VIEW.width + 200 || sy < -200 || sy > VIEW.height + 200) return;
  const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, anomaly.radius);
  g.addColorStop(0, anomaly.found ? 'rgba(150, 120, 255, 0.16)' : 'rgba(150, 120, 255, 0.34)');
  g.addColorStop(1, 'rgba(150, 120, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(sx - anomaly.radius, sy - anomaly.radius, anomaly.radius * 2, anomaly.radius * 2);
  ctx.fillStyle = anomaly.found ? '#b9a5ff' : '#d9ccff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((anomaly.found ? '✓ ' : '? ') + anomaly.name.toUpperCase(), sx, sy);
}

/** Draw the Kestrel: hull, cockpit, thruster flame, ion trail. */
export function drawShip(ctx, game, camera) {
  const ship = game.ship;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  ctx.save();
  ctx.strokeStyle = 'rgba(140, 200, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ship.trail.forEach((p, i) => {
    const tx = p.x - camera.x;
    const ty = p.y - camera.y;
    if (i === 0) ctx.moveTo(tx, ty);
    else ctx.lineTo(tx, ty);
  });
  ctx.stroke();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flame = 16 + Math.random() * 10;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
    fg.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    fg.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f2ff';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2f6fb2';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Autopilot target marker.
  if (ship.target) {
    const tx = ship.target.x - camera.x;
    const ty = ship.target.y - camera.y;
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 18, ty);
    ctx.lineTo(tx - 6, ty);
    ctx.moveTo(tx + 6, ty);
    ctx.lineTo(tx + 18, ty);
    ctx.moveTo(tx, ty - 18);
    ctx.lineTo(tx, ty - 6);
    ctx.moveTo(tx, ty + 6);
    ctx.lineTo(tx, ty + 18);
    ctx.stroke();
  }
}

/** Draw drifting spark particles from discoveries. */
export function drawParticles(ctx, game, camera) {
  for (const p of game.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A labelled gauge bar for the HUD. */
function drawGauge(ctx, x, y, width, label, value, max, colour, text) {
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, width, 10);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, value / max)) * width, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(text, x + width + 8, y + 10);
}

/** The top HUD bar: fuel, cargo, credits, sol, objective. */
export function drawHud(ctx, game) {
  ctx.fillStyle = COLOURS.panel;
  ctx.fillRect(0, 0, VIEW.width, 58);
  ctx.strokeStyle = COLOURS.panelLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 58.5);
  ctx.lineTo(VIEW.width, 58.5);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VELA REACH', 16, 26);
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Survey ship Kestrel · seed ${game.seed}`, 16, 45);
  const fuelColour = game.fuel < 25 ? COLOURS.fuelLow : COLOURS.fuel;
  drawGauge(ctx, 250, 22, 150, 'FUEL', game.fuel, MISSION.fuelMax, fuelColour, `${Math.ceil(game.fuel)}`);
  drawGauge(ctx, 470, 22, 150, 'CARGO', game.cargo, MISSION.cargoGoal, COLOURS.cargo, `${game.cargo} / ${MISSION.cargoGoal}`);
  ctx.fillStyle = COLOURS.credits;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`CREDITS  ${game.credits}`, 690, 32);
  ctx.fillStyle = COLOURS.hud;
  ctx.fillText(`SOL ${Math.min(game.sol, MISSION.solsTotal)} / ${MISSION.solsTotal}`, 830, 32);
  const charted = chartedCount(game);
  ctx.fillStyle = charted === 6 ? COLOURS.cargo : COLOURS.accent;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`CHARTED ${charted} / 6`, VIEW.width - 16, 32);
  ctx.textAlign = 'left';
  if (game.messageTimer > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW.width / 2, 84);
    ctx.textAlign = 'left';
  }
}

/** The minimap: the whole Reach in one corner. */
export function drawMinimap(ctx, game) {
  const size = 168;
  const x0 = VIEW.width - size - 14;
  const y0 = 72;
  const scale = size / WORLD.size;
  ctx.fillStyle = COLOURS.panel;
  ctx.fillRect(x0 - 6, y0 - 6, size + 12, size + 26);
  ctx.strokeStyle = COLOURS.panelLine;
  ctx.strokeRect(x0 - 6.5, y0 - 6.5, size + 12, size + 26);
  ctx.fillStyle = COLOURS.hudDim;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('REACH MAP', x0, y0 + size + 12);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x0 + WORLD.centre * scale, y0 + WORLD.centre * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of game.world.planets) {
    const pos = planetPosition(planet, game.world.timeSeconds);
    ctx.fillStyle = planet.charted ? planet.base : '#5a7290';
    ctx.beginPath();
    ctx.arc(x0 + pos.x * scale, y0 + pos.y * scale, planet.charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const station = stationPosition(game.world);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(x0 + station.x * scale - 3, y0 + station.y * scale - 3, 6, 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0 + game.ship.x * scale, y0 + game.ship.y * scale, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(x0 + (game.ship.x - VIEW.width / 2) * scale, y0 + (game.ship.y - VIEW.height / 2) * scale, VIEW.width * scale, VIEW.height * scale);
}

/** The captain's log: the last five finds, bottom left. */
export function drawLog(ctx, game) {
  const width = 430;
  const height = 148;
  const x0 = 14;
  const y0 = VIEW.height - height - 14;
  ctx.fillStyle = COLOURS.panel;
  ctx.fillRect(x0, y0, width, height);
  ctx.strokeStyle = COLOURS.panelLine;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, width, height);
  ctx.fillStyle = COLOURS.accent;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("CAPTAIN'S LOG", x0 + 12, y0 + 20);
  const entries = game.log.slice(-5);
  ctx.font = '12px system-ui, sans-serif';
  entries.forEach((entry, i) => {
    ctx.fillStyle = i === entries.length - 1 ? '#ffffff' : COLOURS.logText;
    ctx.fillText(`Sol ${entry.sol} — ${entry.text}`, x0 + 12, y0 + 42 + i * 20, width - 24);
  });
  if (entries.length === 0) {
    ctx.fillStyle = COLOURS.logText;
    ctx.fillText('No entries yet.', x0 + 12, y0 + 42);
  }
}

/** Controls hint along the bottom right, clear of the log panel. */
export function drawHint(ctx, game) {
  ctx.fillStyle = 'rgba(207, 230, 255, 0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const near = nearestPlanet(game);
  const hint = near && near.dist < MISSION.scanRange
    ? 'W A S D / arrows — fly · Q — scan · E — harvest · click — autopilot · Space — brake'
    : 'W A S D / arrows — fly · click a world to autopilot · Q — scan when close · E — harvest';
  ctx.fillText(hint, VIEW.width - 16, VIEW.height - 22);
  ctx.textAlign = 'left';
}

/** A dark veil behind overlay screens. */
function veil(ctx, alpha) {
  ctx.fillStyle = `rgba(3, 6, 14, ${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

/** The title screen: the Reach behind, the mission in front. */
export function drawTitle(ctx, game) {
  veil(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('VELA REACH', VIEW.width / 2, 210);
  ctx.fillStyle = COLOURS.accent;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText("A Survey Captain's Log", VIEW.width / 2, 248);
  ctx.fillStyle = COLOURS.hud;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Chart all six worlds of the Reach and haul 40 units of cargo home before Sol 12 ends.', VIEW.width / 2, 300);
  ctx.fillText('Fuel is life: thrust spends it, Helios Station refills it. Scan first, then harvest.', VIEW.width / 2, 326);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('W A S D / arrows — thrust & turn      Q — scan      E — harvest', VIEW.width / 2, 396);
  ctx.fillText('Click a world to autopilot there      Space — brake      R — restart', VIEW.width / 2, 422);
  ctx.fillStyle = COLOURS.accent;
  ctx.font = '800 20px system-ui, sans-serif';
  const pulse = 0.6 + 0.4 * Math.sin(game.world.timeSeconds * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('— Press ENTER or click to launch —', VIEW.width / 2, 486);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

/** The end screen: victory or loss, with the survey's numbers. */
export function drawEnd(ctx, game) {
  veil(ctx, 0.66);
  const won = game.screen === SCREEN_WIN;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLOURS.cargo : COLOURS.fuelLow;
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : (game.stranded ? 'ADRIFT' : 'WINDOW CLOSED'), VIEW.width / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    won
      ? 'Every world charted, the hold full. The Kestrel comes home a legend of the Reach.'
      : game.stranded
        ? 'Tanks dry and the Reach silent. A rescue tug is on its way — the survey ends here.'
        : 'The survey window closed with worlds still uncharted. The Reach keeps its secrets.',
    VIEW.width / 2, 262,
  );
  ctx.fillStyle = COLOURS.hud;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(`Worlds charted  ${chartedCount(game)} / 6      Cargo  ${game.cargo} / ${MISSION.cargoGoal}`, VIEW.width / 2, 330);
  ctx.fillText(`Discoveries  ${game.discoveries}      Credits  ${game.credits}      Score  ${finalScore(game)}`, VIEW.width / 2, 360);
  ctx.fillStyle = COLOURS.accent;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('Press R to fly again', VIEW.width / 2, 430);
  ctx.textAlign = 'left';
}

/** Draw one full frame: world, ship, HUD, log, and any overlay screen. */
export function drawFrame(ctx, game) {
  const camera = cameraFor(game);
  drawBackdrop(ctx, game, camera);
  drawStar(ctx, camera);
  drawOrbits(ctx, game, camera);
  for (const anomaly of game.world.anomalies) drawAnomaly(ctx, game, anomaly, camera);
  for (const planet of game.world.planets) drawPlanet(ctx, game, planet, camera);
  drawStation(ctx, game, camera);
  drawParticles(ctx, game, camera);
  drawShip(ctx, game, camera);
  if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game);
    return;
  }
  drawHud(ctx, game);
  drawMinimap(ctx, game);
  drawLog(ctx, game);
  drawHint(ctx, game);
  if (game.screen === SCREEN_WIN || game.screen === SCREEN_LOSE) drawEnd(ctx, game);
}

/** Distance helper used by the renderer (kept local so render never imports game logic twice). */
export function renderDistance(ax, ay, bx, by) {
  return distance(ax, ay, bx, by);
}
