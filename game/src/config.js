// Every tuning number and colour in one place. The clearing is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds in one full day/night cycle. */
export const DAY_LENGTH = 120;

/** dayT phase boundaries within one day: dawn, day, dusk, night. */
export const PHASES = [
  { until: 0.08, name: 'Dawn', darkness: 0.18 },
  { until: 0.55, name: 'Day', darkness: 0 },
  { until: 0.65, name: 'Dusk', darkness: 0.32 },
  { until: 1.01, name: 'Night', darkness: 0.55 },
];

export const PLAYER = {
  radius: 16,
  speed: 235,
  maxHealth: 100,
  maxHunger: 100,
  /** Reach of an axe swing: chopping and fighting share it. */
  attackRange: 64,
  attackCooldown: 0.45,
  invulnerable: 1.2,
  /** Hunger lost per second; a full belly lasts about four minutes. */
  hungerDrain: 0.42,
  /** Health lost per second while starving. */
  starveDrain: 2,
  /** Health regained per second while well fed. */
  regen: 1,
};

export const COST = {
  fire: { wood: 5, stone: 3 },
  shelter: { wood: 6 },
};

/** Radius of campfire light; wolves will not step inside it. */
export const FIRE_LIGHT = 230;
/** Radius of shelter safety; wolves keep clear of it too. */
export const SHELTER_LIGHT = 200;

export const RESOURCE = {
  tree: { hp: 3, yield: { wood: 1 }, radius: 24 },
  rock: { hp: 3, yield: { stone: 1 }, radius: 22 },
  bush: { hp: 2, yield: { berries: 2 }, radius: 20 },
};

export const WOLF = {
  hp: 2,
  radius: 18,
  biteRange: 32,
  biteDamage: 8,
  biteCooldown: 1.1,
  /** Base speed; a little faster each day, always a touch slower than the player. */
  speed: 132,
  speedPerDay: 6,
};

export const BERRY_FOOD = 30;

export const PALETTE = {
  backdrop: '#0b0e14',
  skyDayTop: '#7ec8f2',
  skyDayBottom: '#cfeef7',
  skyDuskTop: '#5a4a8a',
  skyDuskBottom: '#f29a5b',
  skyNightTop: '#0a1026',
  skyNightBottom: '#1d2b4d',
  skyDawnTop: '#8a6a9a',
  skyDawnBottom: '#f7c9a0',
  groundDay: '#5d9b4a',
  groundDayDark: '#4a7f3c',
  groundNight: '#2c4630',
  clearing: '#b89a68',
  clearingNight: '#6d5b3d',
  tree: '#2e6b34',
  treeDark: '#245628',
  treeTrunk: '#6b4a2f',
  rock: '#8d9299',
  rockDark: '#6e737a',
  bush: '#3f7d3a',
  berry: '#d93b4e',
  player: '#e8b64c',
  playerCloak: '#3f6fb5',
  wolf: '#7a7f8c',
  wolfDark: '#5d616c',
  fireCore: '#ffd23f',
  fireMid: '#ff8c1a',
  fireEdge: '#e5481f',
  panel: '#1c2230',
  panelEdge: '#39415a',
  text: '#f2f0e6',
  muted: '#aab3c5',
  health: '#e5484d',
  hunger: '#f2a33c',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run (days survived) is kept between visits (this browser only). */
export const BEST_KEY = 'emberwood.bestDays';
