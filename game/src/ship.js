// Vela Reach — the survey ship: thrust, turn, drift, and the autopilot that flies to a click.
// One job: move the Kestrel and remember where it is going.

import { SHIP } from './config.js';

/** A fresh ship, parked beside Helios Station at the start of a survey. */
export function createShip() {
  return {
    x: 2400 + 330,
    y: 2400 - 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    target: null,
    trail: [],
  };
}

/** Point the ship at a world point and return the turn input that gets it there. */
export function steerToward(ship, tx, ty) {
  const wanted = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Step the ship one frame. `input` carries turn (-1..1), thrust (0/1) and brake.
 * The autopilot, when a target is set, steers and thrusts toward it and stops on arrival.
 */
export function stepShip(ship, input, dt) {
  let turn = input.turn;
  let thrust = input.thrust;
  if (ship.target) {
    const dx = ship.target.x - ship.x;
    const dy = ship.target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < 26) {
      ship.target = null;
    } else {
      const diff = steerToward(ship, ship.target.x, ship.target.y);
      turn = Math.max(-1, Math.min(1, diff * 2.2));
      thrust = Math.abs(diff) < 0.9 && (dist > 120 || speed < 60) ? 1 : 0;
      if (dist < 90 && speed > 50) thrust = 0;
    }
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - 3.2 * dt);
    ship.vy *= Math.max(0, 1 - 3.2 * dt);
    if (Math.hypot(ship.vx, ship.vy) < 4) { ship.vx = 0; ship.vy = 0; }
  }
  ship.angle += turn * SHIP.turnRate * dt;
  ship.thrusting = thrust > 0;
  if (thrust > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(60, Math.min(4740, ship.x));
  ship.y = Math.max(60, Math.min(4740, ship.y));
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 42) ship.trail.shift();
  return { turn, thrust };
}
