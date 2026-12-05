// Vela Reach — bootstrap: canvas, loop, clicks, and the screenshot scenes.
// One job: start the game and hand each frame to the rules and the renderer.

import { SEED_DEFAULT, VIEW } from './config.js';
import { createGame, restartSurvey, startSurvey, stepGame, tryHarvest, tryScan, SCREEN_LOSE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './game.js';
import { bindInput, createInput, pressed, readMovement } from './input.js';
import { drawFrame } from './render.js';
import { stageShot } from './shots.js';
import { distance, planetPosition } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

/** Report a fatal error where a headless check can see it (title) and where a player can (status). */
window.addEventListener('error', (event) => {
  document.title = `ERROR: ${event.message}`;
  status.textContent = `Error: ${event.message}`;
});

/** Fit the fixed 1280x720 view onto the window without stretching it. */
export function resizeCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || SEED_DEFAULT;
const shot = params.get('shot');
// ?freeze=1 holds a staged scene still, so a screenshot catches the exact frame.
const frozen = params.has('freeze');

// A ?shot= URL stages a real played-forward scene instead of the title screen.
let game = shot ? stageShot(shot, seed) : createGame(seed);
const input = bindInput(canvas, createInput());
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

/** Turn a screen click into a world point and autopilot the Kestrel there (or to a world). */
function handleClick(game) {
  const click = input.consumeClick();
  if (!click) return;
  if (game.screen === SCREEN_TITLE) { startSurvey(game); return; }
  if (game.screen === SCREEN_WIN || game.screen === SCREEN_LOSE) return;
  // Camera offset: the view is centred on the ship, clamped to the Reach.
  const camX = Math.max(VIEW.width / 2, Math.min(4800 - VIEW.width / 2, game.ship.x)) - VIEW.width / 2;
  const camY = Math.max(VIEW.height / 2, Math.min(4800 - VIEW.height / 2, game.ship.y)) - VIEW.height / 2;
  const wx = click.x + camX;
  const wy = click.y + camY;
  let target = { x: wx, y: wy };
  for (const planet of game.world.planets) {
    const pos = planetPosition(planet, game.world.timeSeconds);
    if (distance(wx, wy, pos.x, pos.y) < planet.size + 40) {
      const dx = game.ship.x - pos.x;
      const dy = game.ship.y - pos.y;
      const d = Math.hypot(dx, dy) || 1;
      target = { x: pos.x + (dx / d) * (planet.size + 110), y: pos.y + (dy / d) * (planet.size + 110) };
      break;
    }
  }
  game.ship.target = target;
  game.message = 'Autopilot set.';
  game.messageTimer = 1.5;
}

let last = performance.now();

/** One frame: advance the rules, then draw them. */
export function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleClick(game);
  if (!frozen) {
    if (game.screen === SCREEN_TITLE && (pressed(input, 'enter') || pressed(input, ' '))) startSurvey(game);
    if ((game.screen === SCREEN_WIN || game.screen === SCREEN_LOSE) && pressed(input, 'r')) restartSurvey(game);
    if (game.screen === SCREEN_PLAY) {
      if (pressed(input, 'q')) tryScan(game);
      if (pressed(input, 'e')) tryHarvest(game);
      if (pressed(input, 'r')) restartSurvey(game);
      stepGame(game, readMovement(input), dt);
    }
    // The world clock runs on every screen, so the title backdrop drifts and twinkles.
    game.world.timeSeconds += dt;
  }
  drawFrame(ctx, game);
  status.textContent = `Sol ${game.sol}, fuel ${Math.ceil(game.fuel)}, cargo ${game.cargo}, charted ${game.world.planets.filter((p) => p.charted).length} of 6`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
