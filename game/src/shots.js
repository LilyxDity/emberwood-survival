// The screenshot scenes behind ?shot=1..4. Each one plays the real rules forward from a
// fresh world for a fixed number of steps, steered by a simple autopilot — walk to the
// nearest needed tree, rock or berry bush and chop it, build the campfire at dusk, stand
// by the fire through the night, build the shelter at dawn — so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { COST, FIELD, PLAYER, RESOURCE, STEP } from './config.js';
import { EVENT_OVER, KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { SCREEN_PLAY } from './render.js';

/** Wood/stone the survivor effectively owns, counting what is already built. */
function owned(state) {
  return {
    wood: state.inv.wood + (state.fire.built ? COST.fire.wood : 0) + (state.shelter.built ? COST.shelter.wood : 0),
    stone: state.inv.stone + (state.fire.built ? COST.fire.stone : 0),
  };
}

/**
 * One autopilot decision. `goal` is { wood, stone, berries, buildFire, buildShelter }:
 * gather until the owned totals are met, build the campfire at dusk, stand by the fire at
 * night, build the shelter at dawn of day 2.
 */
function autopilot(world, goal) {
  const state = world.state;
  const player = state.player;
  const have = owned(state);
  const idle = { mx: 0, my: 0, attack: false, build: null, eat: false };

  if (player.hunger < 45 && state.inv.berries > 0) return { ...idle, eat: true };

  // Night: stay in the firelight and swing at any wolf that comes close.
  if (state.phase.name === 'Night' && state.fire.built) {
    const dFire = Math.hypot(player.x - state.fire.x, player.y - state.fire.y);
    const near = world.nearestWolf();
    const attack = near !== null && near.d <= PLAYER.attackRange + 18;
    if (dFire > 46) {
      return { mx: (state.fire.x - player.x) / dFire, my: (state.fire.y - player.y) / dFire, attack, build: null, eat: false };
    }
    return { ...idle, attack };
  }

  // Build the shelter at dawn of day 2, standing by the fire.
  if (goal.buildShelter && state.day >= 2 && state.fire.built && !state.shelter.built && have.wood >= COST.fire.wood + COST.shelter.wood) {
    const dFire = Math.hypot(player.x - state.fire.x, player.y - state.fire.y);
    if (dFire > 230) {
      return { mx: (state.fire.x - player.x) / dFire, my: (state.fire.y - player.y) / dFire, attack: false, build: null, eat: false };
    }
    return { ...idle, build: 'shelter' };
  }

  // Build the campfire at dusk (or at once if night caught us without one).
  if (goal.buildFire && !state.fire.built && have.wood >= COST.fire.wood && have.stone >= COST.fire.stone) {
    if (state.dayT >= 0.56 || state.phase.name === 'Night') return { ...idle, build: 'fire' };
  }

  // Gather what is still missing: wood first, then stone, then berries.
  let kind = null;
  if (have.wood < goal.wood) kind = KIND_TREE;
  else if (have.stone < goal.stone) kind = KIND_ROCK;
  else if (state.inv.berries < goal.berries) kind = KIND_BUSH;
  else if (goal.buildFire && !state.fire.built) {
    // Everything is gathered; wait near the middle of the clearing until dusk.
    const dx = FIELD.width / 2 - player.x;
    const dy = FIELD.height / 2 + 40 - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 30) return { mx: dx / d, my: dy / d, attack: false, build: null, eat: false };
    return idle;
  }
  if (kind === null) {
    const near = world.nearestWolf();
    return { ...idle, attack: near !== null && near.d <= PLAYER.attackRange + 18 };
  }
  const found = world.nearestResource(kind);
  if (found === null) return idle;
  const reach = PLAYER.attackRange + RESOURCE[kind].radius - 6;
  if (found.d <= reach) return { ...idle, attack: true };
  return {
    mx: (found.resource.x - player.x) / found.d,
    my: (found.resource.y - player.y) / found.d,
    attack: false,
    build: null,
    eat: false,
  };
}

/** Run the world for `seconds` of autopilot play, or until the game ends. */
function playFor(world, seconds, goal) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, autopilot(world, goal)) & EVENT_OVER) break;
  }
}

/** Run until `test(state)` is true, or `maxSeconds` pass. */
function playUntil(world, test, maxSeconds, goal) {
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (test(world.state)) return true;
    if (world.step(STEP, autopilot(world, goal)) & EVENT_OVER) return false;
  }
  return test(world.state);
}

const GATHER = { wood: 99, stone: 0, berries: 4, buildFire: false, buildShelter: false };
const FIRE_DAY = { wood: 5, stone: 3, berries: 0, buildFire: true, buildShelter: false };
const FULL_DAY = { wood: 12, stone: 3, berries: 0, buildFire: true, buildShelter: true };

/**
 * Set `world` to the named scene ('1' daytime gathering, '2' campfire at dusk, '3' night
 * wolves, '4' dawn with the shelter built) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === '2' || name === '3' || name === '4') {
    const goal = name === '4' ? FULL_DAY : FIRE_DAY;
    playUntil(world, (s) => s.fire.built, 110, goal);
    playFor(world, 2, goal);
  }
  if (name === '3' || name === '4') {
    playUntil(world, (s) => s.dayT >= 0.75, 40, name === '4' ? FULL_DAY : FIRE_DAY);
    playFor(world, 3, name === '4' ? FULL_DAY : FIRE_DAY);
  }
  if (name === '4') {
    playUntil(world, (s) => s.day >= 2 && s.dayT >= 0.02, 50, FULL_DAY);
    playUntil(world, (s) => s.shelter.built, 20, FULL_DAY);
    playFor(world, 2, FULL_DAY);
  }
  if (name === '1') {
    playFor(world, 20, GATHER);
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
