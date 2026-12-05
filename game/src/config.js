// Vela Reach — tuning constants and the fiction's fixed data.
// One job: every number and name the rest of the game shares.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { size: 4800, centre: 2400 };
export const SEED_DEFAULT = 7;

// Mission: chart every world and bring home enough cargo before the window closes.
export const MISSION = {
  title: 'VELA REACH',
  subtitle: "A Survey Captain's Log",
  shipName: 'Kestrel',
  starName: 'Vela Prime',
  stationName: 'Helios Station',
  solsTotal: 12,
  solSeconds: 20,
  cargoGoal: 40,
  fuelMax: 100,
  fuelPerThrustSecond: 5,
  scanFuelCost: 2,
  scanRange: 240,
  scanSeconds: 1.6,
  harvestRange: 170,
  harvestSeconds: 2.2,
  refuelRange: 200,
};

// The six worlds of the Reach. Each has one resource worth reaching for.
export const PLANETS = [
  { name: 'Aurel', kind: 'desert world', resource: 'Ferrite', yield: 9, orbit: 520, size: 46, base: '#d8a04a', deep: '#7a4a1e', glow: '#f2c877' },
  { name: 'Brine', kind: 'ocean world', resource: 'Water Ice', yield: 8, orbit: 760, size: 54, base: '#3f8fd2', deep: '#123a63', glow: '#7fc4f2' },
  { name: 'Cinder', kind: 'volcanic world', resource: 'Ferrite', yield: 10, orbit: 1010, size: 42, base: '#e05a2e', deep: '#4d1308', glow: '#ff9a5c' },
  { name: 'Glade', kind: 'jungle world', resource: 'Xenocrystals', yield: 7, orbit: 1270, size: 58, base: '#4fae5f', deep: '#123f22', glow: '#8fe0a0' },
  { name: 'Frost', kind: 'ice world', resource: 'Water Ice', yield: 8, orbit: 1540, size: 48, base: '#bcd8ea', deep: '#3d6a8a', glow: '#e8f4ff' },
  { name: 'Hollow', kind: 'ringed giant', resource: 'Helium-3', yield: 12, orbit: 1860, size: 84, base: '#c9a86a', deep: '#6b4d1f', glow: '#ecd9a8', ringed: true },
];

export const ANOMALIES = [
  { name: 'Whisper Nebula', blurb: 'a nebula that hums on the long band' },
  { name: 'The Choir Stones', blurb: 'a drifting field of singing rock' },
  { name: 'Old Signal', blurb: 'a beacon that predates every chart' },
];

export const SHIP = {
  accel: 150,
  turnRate: 3.4,
  maxSpeed: 330,
  drag: 0.12,
  radius: 14,
};

export const COLOURS = {
  hud: '#cfe6ff',
  hudDim: '#7fa3c8',
  panel: 'rgba(8, 18, 34, 0.82)',
  panelLine: 'rgba(127, 163, 200, 0.45)',
  fuel: '#ffb347',
  fuelLow: '#ff5a4e',
  cargo: '#8fe0a0',
  credits: '#f2d06b',
  accent: '#ffd166',
  logText: '#b8d4ee',
};
