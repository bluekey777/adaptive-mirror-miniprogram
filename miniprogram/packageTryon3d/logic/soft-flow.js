/**
 * Soft Flow page switch.
 * Leave 0–110ms, prep one frame at 110ms, enter through ~330ms.
 * Forward leaves left and enters from the right. Back reverses.
 */

const LEAVE_MS = 110;
const PREP_MS = 20;
const ENTER_MS = 200;

function direction(fromNo, toNo) {
  return Number(toNo) < Number(fromNo) ? 'back' : 'forward';
}

function leaveClass(dir) {
  return dir === 'back' ? 'flow-leave-back' : 'flow-leave-forward';
}

function prepClass(dir) {
  return dir === 'back' ? 'flow-prep-back' : 'flow-prep-forward';
}

function createController(hooks) {
  let locked = false;
  const timers = [];
  function clear() {
    while (timers.length) clearTimeout(timers.pop());
  }
  function wait(ms, fn) {
    timers.push(setTimeout(fn, ms));
  }
  return {
    locked() { return locked; },
    dispose() {
      clear();
      locked = false;
    },
    start(dir, apply) {
      if (locked || typeof apply !== 'function') return false;
      const way = dir === 'back' ? 'back' : 'forward';
      locked = true;
      hooks.onPhase(leaveClass(way));
      wait(LEAVE_MS, () => {
        apply(prepClass(way));
        wait(PREP_MS, () => {
          hooks.onPhase('flow-enter');
          wait(ENTER_MS, () => {
            locked = false;
            hooks.onPhase('');
          });
        });
      });
      return true;
    }
  };
}

module.exports = {
  LEAVE_MS,
  PREP_MS,
  ENTER_MS,
  direction,
  leaveClass,
  prepClass,
  createController
};
