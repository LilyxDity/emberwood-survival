// The game's rules and state, with no drawing and no browser in it: the survivor, the
// clearing's trees, rocks and berry bushes, the campfire and shelter you build, the wolves
// that hunt at night, hunger and health, the day/night cycle and the score. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react (and play
// sounds) without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, and every random choice comes from the seeded generator, so the same
// seed always plays the same game.

import { BERRY_FOOD, COST, DAY_LENGTH, FIELD, FIRE_LIGHT, PHASES, PLAYER, RESOURCE, SHELTER_LIGHT, WOLF } from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_BUILD = 4;
export const EVENT_EAT = 8;
export const EVENT_WOLF_DIE = 16;
export const EVENT_OVER = 32;
export const EVENT_DAY = 64;
export const EVENT_NIGHT = 128;
export const EVENT_HOWL = 256;

const TREE_COUNT = 10;
const ROCK_COUNT = 6;
const BUSH_COUNT = 6;
const MAX_TREES = 14;
const MAX_ROCKS = 8;
const MAX_BUSHES = 8;

/** Phase of the day for a dayT in [0, 1). */
export function phaseOf(dayT) {
  for (const phase of PHASES) if (dayT < phase.until) return phase;
  return PHASES[PHASES.length - 1];
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 60,
    radius: PLAYER.radius,
    facing: -Math.PI / 2,
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    invulnerable: 0,
    attackCooldown: 0,
    swing: 0,
  };
  const inv = { wood: 0, stone: 0, berries: 0 };
  const fire = { built: false, x: 0, y: 0 };
  const shelter = { built: false, x: 0, y: 0 };
  const resources = [];
  const wolves = [];
  const stars = [];
  const tufts = [];
  for (let i = 0; i < 90; i += 1) stars.push({ x: random() * FIELD.width, y: random() * 110, r: 0.6 + random() * 1.4, tw: random() * Math.PI * 2 });
  for (let i = 0; i < 220; i += 1) tufts.push({ x: random() * FIELD.width, y: 190 + random() * (FIELD.height - 200), s: 0.6 + random() * 0.8 });

  const state = {
    player, inv, fire, shelter, resources, wolves, stars, tufts,
    elapsed: 0, day: 1, dayT: 0, phase: PHASES[1],
    score: 0, gathered: 0, wolvesSlain: 0,
    toast: '', toastT: 0,
    nightSpawned: false, dawnSpawned: true,
  };

  function scatter(kind, count) {
    let placed = 0;
    for (let tries = 0; tries < count * 40 && placed < count; tries += 1) {
      const x = 60 + random() * (FIELD.width - 120);
      const y = 200 + random() * (FIELD.height - 260);
      if (dist(x, y, FIELD.width / 2, FIELD.height / 2 + 50) < 150) continue;
      let clear = true;
      for (const r of resources) {
        if (r.active && dist(x, y, r.x, r.y) < 74) { clear = false; break; }
      }
      if (!clear) continue;
      resources.push({ active: true, kind, x, y, hp: RESOURCE[kind].hp, maxHp: RESOURCE[kind].hp, sway: random() * Math.PI * 2 });
      placed += 1;
    }
  }

  function countKind(kind) {
    let n = 0;
    for (const r of resources) if (r.active && r.kind === kind) n += 1;
    return n;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 60;
    player.facing = -Math.PI / 2;
    player.moving = false;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.invulnerable = 0;
    player.attackCooldown = 0;
    player.swing = 0;
    inv.wood = 0;
    inv.stone = 0;
    inv.berries = 0;
    fire.built = false;
    shelter.built = false;
    resources.length = 0;
    wolves.length = 0;
    state.elapsed = 0;
    state.day = 1;
    state.dayT = 0;
    state.phase = PHASES[1];
    state.score = 0;
    state.gathered = 0;
    state.wolvesSlain = 0;
    state.toast = '';
    state.toastT = 0;
    state.nightSpawned = false;
    state.dawnSpawned = true;
    scatter(KIND_TREE, TREE_COUNT);
    scatter(KIND_ROCK, ROCK_COUNT);
    scatter(KIND_BUSH, BUSH_COUNT);
  }

  function say(message, seconds) {
    state.toast = message;
    state.toastT = seconds;
  }

  function nearestResource(kindWanted) {
    let best = null;
    let bestD = Infinity;
    for (const r of resources) {
      if (!r.active) continue;
      if (kindWanted && r.kind !== kindWanted) continue;
      const d = dist(player.x, player.y, r.x, r.y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best === null ? null : { resource: best, d: bestD };
  }

  function nearestWolf() {
    let best = null;
    let bestD = Infinity;
    for (const w of wolves) {
      if (!w.active) continue;
      const d = dist(player.x, player.y, w.x, w.y);
      if (d < bestD) { bestD = d; best = w; }
    }
    return best === null ? null : { wolf: best, d: bestD };
  }

  function tryBuild(kind) {
    if (kind === 'fire') {
      if (fire.built) return 0;
      if (inv.wood < COST.fire.wood || inv.stone < COST.fire.stone) return 0;
      inv.wood -= COST.fire.wood;
      inv.stone -= COST.fire.stone;
      fire.x = Math.min(FIELD.width - 60, Math.max(60, player.x + Math.cos(player.facing) * 48));
      fire.y = Math.min(FIELD.height - 60, Math.max(210, player.y + Math.sin(player.facing) * 48));
      fire.built = true;
      state.score += 100;
      say('Campfire built! Its light keeps the wolves back.', 4);
      return EVENT_BUILD;
    }
    if (kind === 'shelter') {
      if (shelter.built || !fire.built) return 0;
      if (inv.wood < COST.shelter.wood) return 0;
      if (dist(player.x, player.y, fire.x, fire.y) > 240) {
        say('Build the shelter close to your campfire.', 2.5);
        return 0;
      }
      inv.wood -= COST.shelter.wood;
      // The shelter stands beside the fire, never on top of it.
      const side = fire.x + 140 <= FIELD.width - 70 ? 140 : -140;
      shelter.x = fire.x + side;
      shelter.y = Math.min(FIELD.height - 60, Math.max(210, fire.y + 24));
      shelter.built = true;
      state.score += 500;
      say('Shelter built! You have a home in Emberwood.', 4);
      return EVENT_BUILD;
    }
    return 0;
  }

  function tryEat() {
    if (inv.berries <= 0) return 0;
    if (player.hunger >= PLAYER.maxHunger) return 0;
    inv.berries -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + BERRY_FOOD);
    say('You eat a handful of berries. (+30 hunger)', 2);
    return EVENT_EAT;
  }

  function spawnWolves() {
    const count = Math.min(1 + state.day, 5);
    for (let i = 0; i < count; i += 1) {
      const edge = Math.floor(random() * 4);
      let x = 0;
      let y = 0;
      if (edge === 0) { x = random() * FIELD.width; y = 200; }
      else if (edge === 1) { x = random() * FIELD.width; y = FIELD.height - 30; }
      else if (edge === 2) { x = 30; y = 200 + random() * (FIELD.height - 230); }
      else { x = FIELD.width - 30; y = 200 + random() * (FIELD.height - 230); }
      wolves.push({ active: true, x, y, hp: WOLF.hp, attackCooldown: 0, biteAnim: 0, phase: random() * Math.PI * 2 });
    }
  }

  function attack() {
    if (player.attackCooldown > 0) return 0;
    player.attackCooldown = PLAYER.attackCooldown;
    player.swing = 0.22;
    let events = 0;
    // Wolves first: the nearest one inside reach takes the hit.
    const near = nearestWolf();
    if (near && near.d <= PLAYER.attackRange + WOLF.radius) {
      const w = near.wolf;
      w.hp -= 1;
      const push = 110;
      const d = Math.max(1, near.d);
      w.x += ((w.x - player.x) / d) * push;
      w.y += ((w.y - player.y) / d) * push;
      w.x = Math.min(FIELD.width - 20, Math.max(20, w.x));
      w.y = Math.min(FIELD.height - 20, Math.max(20, w.y));
      if (w.hp <= 0) {
        w.active = false;
        state.wolvesSlain += 1;
        state.score += 50;
        say('Wolf driven off! (+50)', 2);
        events |= EVENT_WOLF_DIE;
      }
      return events;
    }
    // Otherwise chop the nearest resource inside reach.
    const found = nearestResource(null);
    if (found && found.d <= PLAYER.attackRange + RESOURCE[found.resource.kind].radius) {
      const r = found.resource;
      r.hp -= 1;
      const gain = RESOURCE[r.kind].yield;
      for (const key of Object.keys(gain)) {
        inv[key] += gain[key];
        state.gathered += gain[key];
        state.score += 5 * gain[key];
      }
      if (r.hp <= 0) r.active = false;
      events |= EVENT_GATHER;
    }
    return events;
  }

  /**
   * One fixed step. `input` is { mx, my, attack, build, eat }: mx/my a unit move vector,
   * attack a held axe swing, build 'fire' | 'shelter' | null, eat a berry request.
   */
  function step(dt, input) {
    let events = 0;
    const wasDay = state.day;
    const wasNight = state.phase.name === 'Night';
    state.elapsed += dt;
    state.day = 1 + Math.floor(state.elapsed / DAY_LENGTH);
    state.dayT = (state.elapsed % DAY_LENGTH) / DAY_LENGTH;
    state.phase = phaseOf(state.dayT);

    if (state.day > wasDay) {
      events |= EVENT_DAY;
      say(`Day ${state.day} dawns. You survived the night. (+200)`, 4);
      state.score += 200;
      state.dawnSpawned = false;
      for (const w of wolves) w.active = false;
    }
    if (!wasNight && state.phase.name === 'Night' && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnWolves();
      events |= EVENT_NIGHT | EVENT_HOWL;
      say('Night falls — wolves are coming! Stay by the fire.', 4);
    }
    if (state.phase.name !== 'Night') state.nightSpawned = false;
    if (!state.dawnSpawned && state.phase.name === 'Dawn') {
      state.dawnSpawned = true;
      if (countKind(KIND_TREE) < MAX_TREES) scatter(KIND_TREE, 2);
      if (countKind(KIND_ROCK) < MAX_ROCKS) scatter(KIND_ROCK, 1);
      if (countKind(KIND_BUSH) < MAX_BUSHES) scatter(KIND_BUSH, 2);
    }

    // Movement, with a push-out from trees and rocks so the survivor walks around them.
    const mx = input.mx || 0;
    const my = input.my || 0;
    const len = Math.hypot(mx, my);
    player.moving = len > 0.01;
    if (player.moving) {
      const nx = player.x + (mx / len) * PLAYER.speed * dt;
      const ny = player.y + (my / len) * PLAYER.speed * dt;
      player.facing = Math.atan2(my, mx);
      player.x = Math.min(FIELD.width - 24, Math.max(24, nx));
      player.y = Math.min(FIELD.height - 24, Math.max(190, ny));
      for (const r of resources) {
        if (!r.active || r.kind === KIND_BUSH) continue;
        const rr = RESOURCE[r.kind].radius + player.radius - 6;
        const d = dist(player.x, player.y, r.x, r.y);
        if (d > 0 && d < rr) {
          player.x = r.x + ((player.x - r.x) / d) * rr;
          player.y = r.y + ((player.y - r.y) / d) * rr;
        }
      }
    }

    if (player.attackCooldown > 0) player.attackCooldown = Math.max(0, player.attackCooldown - dt);
    if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    if (input.attack) events |= attack();
    if (input.build) events |= tryBuild(input.build);
    if (input.eat) events |= tryEat();

    // Hunger, starvation and slow recovery by a full belly.
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
    if (player.hunger <= 0) {
      player.health = Math.max(0, player.health - PLAYER.starveDrain * dt);
    } else if (player.hunger > 50 && player.health < PLAYER.maxHealth) {
      player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.regen * dt);
    }

    // Wolves hunt: chase the survivor, but never step into firelight or shelter safety.
    const speed = WOLF.speed + WOLF.speedPerDay * (state.day - 1);
    for (const w of wolves) {
      if (!w.active) continue;
      if (w.attackCooldown > 0) w.attackCooldown = Math.max(0, w.attackCooldown - dt);
      if (w.biteAnim > 0) w.biteAnim = Math.max(0, w.biteAnim - dt);
      const dPlayer = dist(w.x, w.y, player.x, player.y);
      let tx = player.x;
      let ty = player.y;
      let flee = false;
      if (fire.built && dist(w.x, w.y, fire.x, fire.y) < FIRE_LIGHT + 30) {
        flee = true;
        tx = fire.x;
        ty = fire.y;
      } else if (shelter.built && dist(w.x, w.y, shelter.x, shelter.y) < SHELTER_LIGHT + 30) {
        flee = true;
        tx = shelter.x;
        ty = shelter.y;
      }
      let dx = tx - w.x;
      let dy = ty - w.y;
      const d = Math.hypot(dx, dy) || 1;
      if (flee) {
        // Back away to just outside the light and circle there, snarling.
        const want = (fire.built && dist(w.x, w.y, fire.x, fire.y) < FIRE_LIGHT + 40) ? FIRE_LIGHT + 55 : SHELTER_LIGHT + 55;
        const cx = fire.built ? fire.x : shelter.x;
        const cy = fire.built ? fire.y : shelter.y;
        const cd = dist(w.x, w.y, cx, cy) || 1;
        if (cd < want) {
          w.x += ((w.x - cx) / cd) * speed * dt;
          w.y += ((w.y - cy) / cd) * speed * dt;
        } else {
          // Circle the light's edge.
          const ang = Math.atan2(w.y - cy, w.x - cx) + dt * 0.5;
          w.x = cx + Math.cos(ang) * want;
          w.y = cy + Math.sin(ang) * want;
        }
      } else {
        w.x += (dx / d) * speed * dt;
        w.y += (dy / d) * speed * dt;
      }
      w.x = Math.min(FIELD.width - 20, Math.max(20, w.x));
      w.y = Math.min(FIELD.height - 20, Math.max(190, w.y));
      if (dPlayer <= WOLF.biteRange + player.radius && w.attackCooldown === 0 && player.invulnerable === 0) {
        w.attackCooldown = WOLF.biteCooldown;
        w.biteAnim = 0.3;
        player.health = Math.max(0, player.health - WOLF.biteDamage);
        player.invulnerable = PLAYER.invulnerable;
        events |= EVENT_HIT;
        if (player.health <= 0) events |= EVENT_OVER;
      }
      // Wolves that wander too far off at dawn simply leave.
      if (state.phase.name === 'Dawn' && dPlayer > 700) w.active = false;
    }

    if (state.toastT > 0) state.toastT = Math.max(0, state.toastT - dt);
    if (player.health <= 0) events |= EVENT_OVER;
    return events;
  }

  reset();
  return { state, reset, step, nearestResource, nearestWolf };
}
