// Keyboard and pointer input. Held keys give a move vector; one-shot presses (start,
// pause, build, eat) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. A mouse click sets a walk target — and
// if the click lands on a tree, rock, bush or wolf, that becomes the gather/fight target.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BUILD_FIRE = 4;
export const ACTION_BUILD_SHELTER = 8;
export const ACTION_EAT = 16;
export const ACTION_RESTART = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const ATTACK = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const EAT = new Set(['KeyE']);
const BUILD_FIRE = new Set(['Digit2']);
const BUILD_SHELTER = new Set(['Digit4']);
const RESTART = new Set(['KeyR']);
const SELECT_AXE = new Set(['Digit1', 'Digit3']);

export function createInput(target, toField) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let attack = false;
  let actions = 0;
  /** Where the player walks to after a click, in clearing coordinates, or null. */
  let clickTarget = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (ATTACK.has(event.code)) {
      attack = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (BUILD_FIRE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUILD_FIRE;
    } else if (BUILD_SHELTER.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUILD_SHELTER;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (SELECT_AXE.has(event.code)) {
      // Slot 1 is the axe (always in hand); slot 3 eats a berry too.
      if (event.code === 'Digit3' && !event.repeat) actions |= ACTION_EAT;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (ATTACK.has(event.code)) attack = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    attack = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    clickTarget = toField(event.clientX, event.clientY);
  });

  return {
    /** Unit move vector from held keys, or toward the click target. */
    moveVector(player) {
      const kx = (right ? 1 : 0) - (left ? 1 : 0);
      const ky = (down ? 1 : 0) - (up ? 1 : 0);
      if (kx !== 0 || ky !== 0) {
        clickTarget = null;
        const len = Math.hypot(kx, ky);
        return { mx: kx / len, my: ky / len };
      }
      if (clickTarget) {
        const dx = clickTarget.x - player.x;
        const dy = clickTarget.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d < 8) {
          clickTarget = null;
          return { mx: 0, my: 0 };
        }
        return { mx: dx / d, my: dy / d };
      }
      return { mx: 0, my: 0 };
    },
    attackHeld() {
      return attack;
    },
    /** The click target, or null when the player got there or steered by keys. */
    target() {
      return clickTarget;
    },
    clearTarget() {
      clickTarget = null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
