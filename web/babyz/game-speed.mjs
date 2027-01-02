// Virtual simulation clock for Babyz Reframed, driving all 30 ms room and character updates
// so Game Speed (Pause, 0.5x to 3x) and Debug Options (Pause, Resume, Step One Tick) scale or
// step simulation time without altering UI timers or music pitch.
import {BROWSER_GAME_SPEED_STEPS} from "../shared/browser-game-speed-slider.js";

export const BABYZ_TICK_MS = 30;
export const BABYZ_SPEED_STEPS = BROWSER_GAME_SPEED_STEPS;

function boundTo(target, name, cache) {
  const value = Reflect.get(target, name, target);
  if (typeof value !== "function" || /^[A-Z]/.test(String(name)) || /(?:Context|Observer)$/.test(String(name))) {
    return value;
  }
  let entry = cache.get(name);
  if (entry?.[0] !== value) cache.set(name, entry = [value, value.bind(target)]);
  return entry[1];
}

export function createBabyzSimulationClock(base = globalThis) {
  const realNow = () => base?.performance?.now?.() ?? Date.now();
  let realAnchor = realNow();
  let virtualAnchor = realAnchor;
  const origin = virtualAnchor;
  let rate = 1;
  let resumeRate = 1;
  let nextId = 0;
  let disposed = false;
  const tasks = new Map();
  const listeners = new Set();
  const boundBase = new Map();
  const boundPerf = new Map();

  function virtualNow() {
    if (rate <= 0) return virtualAnchor;
    return virtualAnchor + (realNow() - realAnchor) * rate;
  }

  function clearRealTimer(task) {
    if (task.realId !== null) {
      base.clearTimeout(task.realId);
      task.realId = null;
    }
  }

  function runTask(task, now) {
    if (disposed || !tasks.has(task.id)) return;
    clearRealTimer(task);
    if (task.interval === null) {
      tasks.delete(task.id);
    } else {
      do {
        task.due += task.interval;
      } while (task.due <= now);
      scheduleTask(task);
    }
    task.callback(...task.args);
  }

  function scheduleTask(task) {
    clearRealTimer(task);
    if (disposed || rate <= 0 || !tasks.has(task.id)) return;
    const remainingVirtual = Math.max(0, task.due - virtualNow());
    const realDelay = remainingVirtual / rate;
    task.realId = base.setTimeout(() => {
      task.realId = null;
      if (rate <= 0) return;
      runTask(task, virtualNow());
    }, realDelay);
  }

  function rescheduleAll() {
    for (const task of tasks.values()) clearRealTimer(task);
    if (disposed || rate <= 0) return;
    const now = virtualNow();
    const dueNow = [];
    for (const task of tasks.values()) {
      if (task.due <= now) dueNow.push(task);
      else scheduleTask(task);
    }
    dueNow.sort((a, b) => a.due - b.due || a.id - b.id);
    for (const task of dueNow) runTask(task, virtualNow());
  }

  function notify() {
    const snapshot = control.snapshot();
    for (const listener of [...listeners]) listener(snapshot);
  }

  function setRate(nextRate) {
    const numeric = Number(nextRate);
    if (!BABYZ_SPEED_STEPS.includes(numeric)) {
      throw new RangeError(`Unsupported Babyz game speed: ${nextRate}`);
    }
    if (numeric === rate) return rate;
    virtualAnchor = virtualNow();
    realAnchor = realNow();
    if (numeric > 0) resumeRate = numeric;
    rate = numeric;
    rescheduleAll();
    notify();
    return rate;
  }

  function pause() {
    return setRate(0);
  }

  function resume() {
    return setRate(resumeRate > 0 ? resumeRate : 1);
  }

  function stepOneTick() {
    if (disposed) return control.tick;
    if (rate > 0) setRate(0);
    const target = virtualAnchor + BABYZ_TICK_MS;
    for (let guard = 0; guard < 4096; guard++) {
      let earliest = null;
      for (const task of tasks.values()) {
        if (task.due <= target && (!earliest || task.due < earliest.due || (task.due === earliest.due && task.id < earliest.id))) {
          earliest = task;
        }
      }
      if (!earliest) break;
      virtualAnchor = Math.max(virtualAnchor, earliest.due);
      realAnchor = realNow();
      runTask(earliest, virtualAnchor);
    }
    virtualAnchor = target;
    realAnchor = realNow();
    notify();
    return control.tick;
  }

  function setTimeout(callback, delay = 0, ...args) {
    if (disposed || typeof callback !== "function") return 0;
    const id = ++nextId;
    const numericDelay = Math.max(0, Number(delay) || 0);
    const task = {id, callback, args, due: virtualNow() + numericDelay, interval: null, realId: null};
    tasks.set(id, task);
    scheduleTask(task);
    return id;
  }

  function setInterval(callback, delay = 0, ...args) {
    if (disposed || typeof callback !== "function") return 0;
    const id = ++nextId;
    const interval = Math.max(1, Number(delay) || 1);
    const task = {id, callback, args, due: virtualNow() + interval, interval, realId: null};
    tasks.set(id, task);
    scheduleTask(task);
    return id;
  }

  function clearTimer(id) {
    const task = tasks.get(id);
    if (!task) return;
    tasks.delete(id);
    clearRealTimer(task);
  }

  const performanceProxy = new Proxy(base?.performance ?? {now: realNow}, {
    get(target, name) {
      if (name === "now") return virtualNow;
      return boundTo(target, name, boundPerf);
    },
  });

  const control = Object.freeze({
    get rate() { return rate; },
    get paused() { return rate === 0; },
    get tick() { return Math.max(0, Math.floor((virtualNow() - origin) / BABYZ_TICK_MS)); },
    get pendingTimers() { return tasks.size; },
    now: virtualNow,
    setRate,
    pause,
    resume,
    stepOneTick,
    snapshot() {
      return {
        rate,
        paused: rate === 0,
        tick: Math.max(0, Math.floor((virtualNow() - origin) / BABYZ_TICK_MS)),
        pendingTimers: tasks.size,
      };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      disposed = true;
      for (const task of tasks.values()) clearRealTimer(task);
      tasks.clear();
      listeners.clear();
    },
  });

  const clock = new Proxy(base, {
    get(target, name) {
      if (name === "setTimeout") return setTimeout;
      if (name === "clearTimeout" || name === "clearInterval") return clearTimer;
      if (name === "setInterval") return setInterval;
      if (name === "performance") return performanceProxy;
      if (name === "babyzSimControl") return control;
      return boundTo(target, name, boundBase);
    },
  });

  return Object.freeze({clock, control});
}

export function installBabyzSimulationClock(doc, base = doc?.defaultView ?? globalThis) {
  if (doc?.babyzSimClock && doc?.babyzSimControl) {
    return Object.freeze({clock: doc.babyzSimClock, control: doc.babyzSimControl});
  }
  const sim = createBabyzSimulationClock(base);
  if (doc) {
    doc.babyzSimClock = sim.clock;
    doc.babyzSimControl = sim.control;
  }
  return sim;
}
