export function createTransitionModel(summary) {
  const { stateCount, startState: defaultState, headerWords, actions } = summary;
  if (!Number.isInteger(stateCount) || stateCount < 1 || stateCount > 4096 ||
      !Array.isArray(headerWords) || headerWords.length !== 2 || headerWords[1] !== 0) {
    throw new Error("Unsupported state table or downloaded-state extension");
  }
  const preserveState = headerWords[0];
  function validateState(state) {
    if (!Number.isInteger(state) || state < 0 || state >= stateCount) throw new Error(`Invalid state ${state}`);
  }
  validateState(defaultState);
  validateState(preserveState);
  if (!Array.isArray(actions) || actions.length > 20000) throw new Error("Invalid transition action table");
  const edges = new Map();
  const warnings = [];
  const ids = new Set();
  for (const action of [...actions].sort((a, b) => a.id - b.id)) {
    validateState(action.startState);
    validateState(action.endState);
    if (!Number.isInteger(action.id) || action.id < 0 || ids.has(action.id) ||
        typeof action.transitionEligible !== "boolean") throw new Error("Invalid transition action metadata");
    ids.add(action.id);
    if (!action.transitionEligible || action.startState === action.endState || action.id === 0) continue;
    const key = `${action.startState}:${action.endState}`;
    if (edges.has(key)) warnings.push(`Duplicate transition ${key}: keeping action ${edges.get(key)}, ignoring ${action.id}`);
    else edges.set(key, action.id);
  }
  const outgoing = new Map();
  const incoming = new Map();
  for (const key of edges.keys()) {
    const [from, to] = key.split(":").map(Number);
    if (!outgoing.has(from)) outgoing.set(from, []);
    if (!incoming.has(to)) incoming.set(to, []);
    outgoing.get(from).push(to);
    incoming.get(to).push(from);
  }
  for (const neighbours of [...outgoing.values(), ...incoming.values()]) neighbours.sort((a, b) => a - b);
  const edge = (from, to) => edges.get(`${from}:${to}`);
  function plan(from, to) {
    validateState(from);
    validateState(to);
    if (from === to || from === preserveState || to === preserveState) return { actionIds: [], state: from };
    if (from === defaultState || to === defaultState) return { actionIds: [], state: defaultState };
    let work = 0;
    function tick() {
      if (++work > 100000) throw new Error("Transition search budget exceeded");
    }
    const result = states => ({
      actionIds: states.slice(1).map((state, index) => edge(states[index], state)), state: to,
    });
    if (edge(from, to) !== undefined) return result([from, to]);
    const first = outgoing.get(from) || [];
    const last = incoming.get(to) || [];
    for (const a of first) {
      tick();
      if (edge(a, to) !== undefined) return result([from, a, to]);
    }
    for (const a of first) for (const b of last) {
      tick();
      if (edge(a, b) !== undefined) return result([from, a, b, to]);
    }
    // Native tie order: first intermediate, last intermediate, then interior states.
    for (const a of first) for (const c of last) for (const b of outgoing.get(a) || []) {
      tick();
      if (edge(b, c) !== undefined) return result([from, a, b, c, to]);
    }
    for (const a of first) for (const d of last) for (const b of outgoing.get(a) || []) {
      for (const c of outgoing.get(b) || []) {
        tick();
        if (edge(c, d) !== undefined) return result([from, a, b, c, d, to]);
      }
    }
    throw new Error(`No eligible transition from state ${from} to ${to} within five actions`);
  }
  function advance(state, declared) {
    validateState(state);
    validateState(declared);
    return declared === preserveState ? state : declared;
  }
  return { plan, advance, validateState, defaultState, preserveState, warnings };
}
