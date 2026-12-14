import test from "node:test";
import assert from "node:assert/strict";
import { createNativePettingCleanup } from "../../web/petz/native-petting-cleanup.js";

function reference(resource = null, address = 0x5b57ec) {
  const record = { field0: { address }, fieldc: resource };
  record.field4 = record; record.field8 = record;
  return record;
}

function plan(index) {
  const token = {};
  for (let i = 4; i <= 0xf0; i += 4) token[`field${i.toString(16)}`] = index;
  Object.assign(token, { field0: { address: 0x5b8824 }, field4: 100 + index,
    field8: reference(), field18: reference(), field34: 1, field38: 5,
    field3c: 0, field40: 0, field44: 19, field48: 19, field4c: -1,
    flag6c: 1, flag6d: 2, flag6e: 3,
    fieldc0: reference(null, 0x5b5a3c), fieldd0: reference(null, 0x5b5a3c),
    fielde4: reference() });
  return token;
}

function goal(index) {
  return { field0: { address: 0x5b8830 }, field4: 20000 + index,
    field8: reference(), field18: reference(), field28: index, field2c: index + 1,
    field30: index + 2, field34: 1, field38: 10 + index, field3c: index,
    field40: plan(index), field134: index + 100, flag138: 0,
    flag139: index + 20, field13c: index + 200 };
}

function fixture() {
  const events = [], cursor = { field128: 0 };
  const fuzz = new Int32Array([3, 4, 5, 99]);
  const actor = { stateMachine: { field4: 34, field8: 35 }, pettingModes: [2],
    execution: { flag4a74: 0, flag4a75: 1, flag4a76: 1, flag4a7c: 1,
      field338c: 0, field3ce0: 7, field3ce4: 0, flag3388: 1, flag3389: 0,
      field3080: { fieldc: { field184: { field8: 2, fieldc: 1, field1da70: fuzz } } } } };
  const gm = { field10: actor, field14: Array.from({ length: 10 }, (_, i) => goal(i)),
    flag20: 1, field168: [], field16c: 0, field170: 10 };
  actor.execution.field3d50 = gm;
  const world = {
    getPettingCursorManager(self) { assert.equal(this, world); assert.equal(self, actor); events.push("cursor"); return cursor; },
    getIsNewborn(self) { assert.equal(this, world); assert.equal(self, actor); assert.deepEqual([...fuzz], [0, 0, 0, 99]); events.push("newborn"); return false; },
    eyesClosed(self) { assert.equal(self, actor); events.push("closed"); },
    resetEyelids(self) { assert.equal(self, actor); events.push("reset"); },
    lookForward(self) { assert.equal(self, actor); events.push("forward"); },
    dispatchPettingPlan(self, token) { assert.equal(this, world); assert.equal(self, gm.field10); events.push(["plan", token.field4, token.field34, token.field38]); },
    dispatchPettingGoal(self, id, token) { assert.equal(this, world); assert.equal(self, gm.field10); assert.equal(id, token.field4); events.push(["goal", id, token.field34]); },
    getPettingGoalTime(self) { assert.equal(self, actor); events.push("time"); return 12345; },
    resolveReferenceLinkHead(resource, offset) { assert.equal(this, world); assert.equal(offset, 0x130); return resource.head; },
    printPettingGoals(self, manager) { assert.equal(self, actor); assert.equal(manager, gm); events.push("print"); },
  };
  return { actor, gm, world, events, fuzz, cursor, cleanup: createNativePettingCleanup(actor, world).cleanUpAfterPetting };
}

test("cleanup resumes the current plan, never invents an idle state or clears ownership flags", () => {
  const f = fixture(), token = f.gm.field14[0], p = token.field40;
  f.cleanup();
  assert.deepEqual(f.events, ["cursor", "newborn", "reset", "forward", ["plan", 100, 1, 4]]);
  assert.equal(p.field38, 5);
  assert.equal(p.field44, 20); assert.equal(p.field3c, 1);
  assert.equal(p.field48, 20); assert.equal(p.field40, 1);
  assert.deepEqual(f.actor.stateMachine, { field4: 34, field8: 35 });
  assert.deepEqual(f.actor.pettingModes, [2]);
  for (const flag of ["flag4a75", "flag4a76", "flag4a7c"]) assert.equal(f.actor.execution[flag], 1);
});

test("newborn uses low byte, eyes precede look forward, and disabled manager still receives plan status", () => {
  for (const [value, eye] of [[0x100, "reset"], [0x101, "closed"], [true, "closed"]]) {
    const f = fixture();
    f.world.getIsNewborn = () => { f.events.push("newborn"); return value; };
    f.gm.flag20 = 0;
    delete f.world.dispatchPettingPlan;
    f.cleanup();
    assert.deepEqual(f.events, ["cursor", "newborn", eye, "forward"]);
    assert.equal(f.gm.field14[0].field40.field34, 2);
    assert.equal(f.gm.field14[0].field40.field44, 19);
  }
});

test("flag138 and actor flag4a74 select deletion versus resume, with reached-only byte validation", () => {
  for (const [goalFlag, actorFlag, deleted] of [[0, undefined, false], [1, 0, true], [255, 1, false]]) {
    const f = fixture(), slots = [...f.gm.field14];
    slots[0].flag138 = goalFlag;
    f.actor.execution.flag4a74 = actorFlag;
    f.gm.flag20 = 0;
    f.cleanup();
    assert.equal(slots[0].field4, deleted ? 20001 : 20000);
    assert.equal(f.gm.field14[0], slots[0]);
    if (!deleted) assert.equal(slots[0].field40.field34, 2);
  }
});

test("deletion copies in-place, retains vtables, reference rings, uncopied plan links and byte139", () => {
  const f = fixture(), slots = [...f.gm.field14], plans = slots.map(g => g.field40);
  const resource = { field130: { field4: 0 }, head: reference() };
  const sourceLink = slots[1].field8;
  sourceLink.fieldc = resource; sourceLink.field4 = resource.head; sourceLink.field8 = resource.head;
  resource.head.field4 = sourceLink; resource.head.field8 = sourceLink;
  slots[0].flag138 = 1;
  plans[1].field98 = 0xff800000;
  plans[1].fielde4.fieldc = resource;
  const retained = plans[0].fieldc0;
  retained.fieldc = resource;
  const retainedD = plans[0].fieldd0;
  const retainedVtable = slots[0].field0;
  f.gm.flag20 = 0;
  f.cleanup();
  assert.equal(slots[0].field0, retainedVtable);
  for (let i = 0; i < 10; i++) {
    assert.equal(f.gm.field14[i], slots[i]); assert.equal(slots[i].field40, plans[i]);
    assert.equal(slots[i].flag139, i + 20);
  }
  for (let i = 0; i < 9; i++) {
    assert.equal(slots[i].field4, 20001 + i);
    assert.equal(plans[i].field4, 101 + i);
  }
  assert.equal(plans[0].fieldc0, retained); assert.equal(retained.fieldc, resource);
  assert.equal(plans[0].fieldd0, retainedD);
  assert.equal(plans[0].field98, 0xff800000);
  assert.equal(plans[0].fielde4.fieldc, resource);
  assert.equal(slots[0].field8.fieldc, resource);
  assert.equal(sourceLink.fieldc, null);
  assert.equal(sourceLink.field4, sourceLink); assert.equal(sourceLink.field8, sourceLink);
  assert.equal(resource.head.field4, plans[0].fielde4);
  assert.equal(resource.head.field8, slots[0].field8);
  assert.equal(slots[0].field8.field4, resource.head);
  assert.equal(slots[0].field8.field8, plans[0].fielde4);
  assert.equal(slots[9].field4, -1); assert.equal(slots[9].flag138, 0);
  assert.equal(plans[9].field4, -1); assert.equal(plans[9].field38, -1);
  assert.equal(plans[9].field4c, -1); assert.equal(plans[9].fielde0, -1);
  assert.equal(plans[9].flag6e, 0);
});

test("goal shifting copies each scalar once in assignment order and preserves the gaps", () => {
  const f = fixture(), [destination, source] = f.gm.field14;
  const events = [];
  function trace(object) {
    return new Proxy(object, {
      get(target, key) {
        if (typeof target[key] === "number") events.push("read " + key);
        return target[key];
      },
      set(target, key, value) {
        events.push("write " + key);
        target[key] = value;
        return true;
      },
    });
  }
  const original = destination.field40;
  original.flag6f = 90;
  destination.field40 = trace(original);
  source.field40 = trace(source.field40);
  createNativePettingCleanup(f.actor, f.world).copyGoalToken(destination, source);
  const fields = ["field4"];
  for (let offset = 0x28; offset <= 0x68; offset += 4) fields.push("field" + offset.toString(16));
  fields.push("flag6c", "flag6d", "flag6e");
  for (let offset = 0x70; offset <= 0xbc; offset += 4) {
    if (offset === 0x94 || offset === 0xa4) {
      fields.push("field" + (offset + 4).toString(16), "field" + offset.toString(16));
      offset += 4;
    } else fields.push("field" + offset.toString(16));
  }
  fields.push("fielde0");
  assert.deepEqual(events, fields.flatMap(key => ["read " + key, "write " + key]));
  assert.equal(original.flag6f, 90);
});

test("goal shifting reads each plan component after the preceding destination write", () => {
  const f = fixture(), [destination, source] = f.gm.field14;
  const from = source.field40, to = destination.field40;
  Object.defineProperty(to, "field98", { set(value) { from.field94 = value + 8; } });
  from.field98 = 41;
  from.fielda8 = -7;
  from.fielda4 = NaN;
  assert.throws(() => createNativePettingCleanup(f.actor, f.world).copyGoalToken(destination, source),
    /DWORD fielda4/);
  assert.equal(to.field94, 49);
  assert.equal(to.fielda8, -7);
  assert.equal(to.fielda4, 0);
  assert.equal(destination.field134, 100);
});

test("deletion prints before updating and reloads the actor's manager after the print callback", () => {
  const f = fixture(), replacement = { field10: f.actor, field14: Array.from({ length: 10 }, (_, i) => goal(i + 30)), flag20: 0 };
  f.gm.field14[0].flag138 = 1; f.actor.execution.field3ce4 = 1;
  f.world.printPettingGoals = function (self, gm) {
    assert.equal(self, f.actor); assert.equal(gm, f.gm);
    assert.equal(gm.field14[0].field4, 20001);
    f.actor.execution.field3d50 = replacement; f.events.push("print");
  };
  delete f.world.dispatchPettingPlan;
  f.cleanup();
  assert.deepEqual(f.events, ["cursor", "newborn", "reset", "forward", "print"]);
  assert.equal(replacement.field14[0].field40.field34, 1);
});

test("manager owner is not implicitly the petted actor; pending downloaded action flags are real", () => {
  const f = fixture(), owner = { execution: { field338c: 4, field3ce0: 7,
    flag3388: 1, flag3389: 0, field3ce4: 0 } };
  f.gm.field10 = owner;
  f.gm.field14[0].field38 = 60;
  f.cleanup();
  assert.deepEqual(owner.execution, { field338c: 4, field3ce0: -1, flag3388: 0, flag3389: 1, field3ce4: 0 });
  assert.equal(f.gm.field14[0].field38, 75);
  assert.equal(f.actor.execution.flag3389, 0);
});

test("suspended goal resumes its saved plan position and clears only native step clocks", () => {
  const f = fixture(), g = f.gm.field14[0], p = g.field40;
  g.field34 = 2; p.field4c = 11;
  f.cleanup();
  assert.equal(g.field34, 1); assert.equal(p.field34, 1);
  assert.equal(p.field38, 11); assert.equal(p.field48, 0); assert.equal(p.field40, 0);
  assert.equal(p.field44, 20);
});

test("new goal initializes and assigns the plan, records time, then goal dispatch then plan dispatch", () => {
  const f = fixture(), g = f.gm.field14[0], p = g.field40;
  g.field34 = 0;
  f.world.dispatchPettingGoal = function (owner, id, active) {
    assert.equal(this, f.world); assert.equal(owner, f.actor); assert.equal(active, g);
    assert.equal(p.field4, -1); assert.equal(p.field38, -1);
    assert.equal(p.flag6c, 0); assert.equal(p.field4c, -1);
    assert.equal(f.gm.field168[0].field8, 12345);
    f.events.push(["goal", id, active.field34]); p.field4 = 123;
  };
  f.cleanup();
  assert.deepEqual(f.events, ["cursor", "newborn", "reset", "forward", "time",
    ["goal", 20000, 0], ["plan", 123, 0, 0]]);
  assert.equal(g.field34, 1); assert.equal(p.field38, 1);
  assert.deepEqual(f.gm.field168, [{ field0: { address: 0x5bf1e4 }, field4: 20000, field8: 12345 }]);
  assert.equal(f.gm.field16c, 1);
});

test("history updates existing entry without growing, but new entry requires actual growth when full", () => {
  const f = fixture(), entry = { field4: 20000, field8: 1 };
  f.gm.field14[0].field34 = 0; f.gm.field168 = [entry]; f.gm.field16c = 1; f.gm.field170 = 1;
  f.cleanup();
  assert.equal(f.gm.field168[0], entry); assert.equal(entry.field8, 12345);
  const second = fixture();
  second.gm.field14[0].field34 = 0; second.gm.field170 = 0;
  assert.throws(second.cleanup, /growPettingGoalHistory/);
  second.world.growPettingGoalHistory = (actor, gm, count) => {
    assert.equal(actor, second.actor); assert.equal(count, 1); gm.field168 = []; gm.field170 = 4;
  };
  second.cleanup(); assert.equal(second.gm.field16c, 1);
});

test("completed goal deletes before MaybeAddPauseGoal and recursively updates the next real goal", () => {
  const f = fixture(), g = f.gm.field14[0];
  g.field34 = 5;
  f.world.maybeAddPettingPauseGoal = function (owner, id) {
    assert.equal(this, f.world); assert.equal(owner, f.actor); assert.equal(id, 20000);
    assert.equal(g.field4, 20001); f.events.push("pause");
  };
  f.cleanup();
  assert.deepEqual(f.events, ["cursor", "newborn", "reset", "forward",
    ["goal", 20000, 5], "pause", ["plan", 101, 1, 5]]);
});

test("empty active slot requires the real goal generator, then sees its updated token", () => {
  const f = fixture(), g = f.gm.field14[0];
  g.field4 = -1;
  assert.throws(f.cleanup, /generatePettingGoal/);
  f.world.generatePettingGoal = function (owner) {
    assert.equal(this, f.world); assert.equal(owner, f.actor); g.field4 = 20105;
  };
  f.cleanup(); assert.equal(g.field4, 20105);
});

test("goal dispatch can replace the active token; subsequent update reads live storage", () => {
  const f = fixture(), next = goal(7);
  f.gm.field14[0].field34 = 3;
  f.world.dispatchPettingGoal = () => { f.gm.field14[0] = next; };
  f.cleanup();
  assert.equal(f.events.at(-1)[1], 107);
  assert.equal(next.field40.field44, 20);
});

test("plan phases follow the original jump table and post-dispatch phase normalization", () => {
  for (const [status, initial, dispatched, final] of [[0, 9, 0, 1], [1, 9, 9, 9],
    [3, 9, 10, 10], [4, 9, 11, 11], [5, 9, 12, 13], [-1, -4, -4, -3]]) {
    const f = fixture();
    f.gm.field14[0].flag138 = 1;
    const p = f.gm.field14[1].field40;
    p.field34 = status; p.field38 = initial;
    f.cleanup();
    assert.equal(f.events.at(-1)[3], dispatched);
    assert.equal(f.gm.field14[0].field40.field38, final);
  }
});

test("unknown token virtuals and nonzero diagnostic output require concrete services", () => {
  const f = fixture();
  f.gm.field14[0].flag138 = 1; f.gm.field14[9].field0 = { address: 1 };
  assert.throws(f.cleanup, /initializePettingGoalToken/);
  const p = fixture();
  p.gm.field14[0].field34 = 0; p.gm.field14[0].field40.field0 = { address: 2 };
  assert.throws(p.cleanup, /initializePettingPlanToken/);
  const d = fixture();
  d.actor.execution.field3ce4 = 1; d.gm.field14[0].flag138 = 1;
  delete d.world.printPettingGoals;
  assert.throws(d.cleanup, /printPettingGoals/);
});

test("missing or async services fail at the reached boundary without claiming successful cleanup", () => {
  for (const name of ["getPettingCursorManager", "getIsNewborn", "resetEyelids", "lookForward", "dispatchPettingPlan"]) {
    const f = fixture(); delete f.world[name];
    assert.throws(f.cleanup, new RegExp(name));
    const async = fixture(); async.world[name] = () => Promise.resolve();
    assert.throws(async.cleanup, new RegExp(`synchronous ${name}`));
  }
  const f = fixture();
  delete f.world.dispatchPettingPlan;
  assert.throws(f.cleanup, /dispatchPettingPlan/);
  assert.deepEqual([...f.fuzz], [0, 0, 0, 99]);
  assert.equal(f.gm.field14[0].field40.field38, 4);
  assert.equal(f.gm.field14[0].field40.field34, 1);
});

test("goal-registry, time and history consumers cannot silently complete or return promises", () => {
  for (const name of ["dispatchPettingGoal", "getPettingGoalTime", "generatePettingGoal",
    "maybeAddPettingPauseGoal", "growPettingGoalHistory", "printPettingGoals"]) {
    for (const async of [false, true]) {
      const f = fixture();
      const g = f.gm.field14[0];
      if (name === "generatePettingGoal") g.field4 = -1;
      else if (name === "maybeAddPettingPauseGoal") g.field34 = 5;
      else if (name === "printPettingGoals") { g.flag138 = 1; f.actor.execution.field3ce4 = 1; }
      else { g.field34 = 0; if (name === "growPettingGoalHistory") f.gm.field170 = 0; }
      if (async) f.world[name] = () => Promise.resolve();
      else delete f.world[name];
      assert.throws(f.cleanup, new RegExp(`${async ? "synchronous " : ""}${name}`));
    }
  }
});

test("zero fuzz count does not dereference its buffer and nonzero added/base fuzz is zeroed in place", () => {
  const f = fixture(), parameters = f.actor.execution.field3080.fieldc.field184;
  parameters.field8 = 0; parameters.fieldc = 0; delete parameters.field1da70;
  f.world.getIsNewborn = () => false;
  f.cleanup();
  assert.deepEqual([...f.fuzz], [3, 4, 5, 99]);
  const override = fixture();
  override.world.clearPettingFuzz = function (actor) {
    assert.equal(this, override.world); assert.equal(actor, override.actor);
    override.fuzz.fill(0, 0, 3); override.events.push("fuzz");
  };
  override.cleanup();
  assert.deepEqual(override.events.slice(0, 3), ["cursor", "fuzz", "newborn"]);
});


test("pending plan dispatch retains counters and previous phase until one commit resumes the goal update",()=>{
 const f=fixture(),token=f.gm.field14[0].field40;token.field38=44;f.actor.execution.field3ce4=1;
 let calls=0;f.world.dispatchPettingPlanTask=function*(actor,plan){assert.equal(actor,f.actor);assert.equal(plan,token);calls++;assert.equal(plan.field44,20);yield 'save';plan.field38=48;};
 const task=createNativePettingCleanup(f.actor,f.world).updateGoalsTask(f.gm);
 assert.deepEqual(task.next(),{done:false,value:'save'});assert.equal(token.field38,44);assert.equal(token.field44,20);assert.deepEqual(f.events,[]);
 assert.deepEqual(task.next(),{done:true,value:undefined});assert.equal(token.field38,49);assert.equal(token.field44,20);assert.equal(token.field48,20);assert.equal(calls,1);assert.deepEqual(f.events,['print']);
});

test("failed pending plan leaves its phase and completed counters without printing or replay",()=>{
 const f=fixture(),token=f.gm.field14[0].field40,error={nativeCode:19};token.field38=44;f.actor.execution.field3ce4=1;
 f.world.dispatchPettingPlanTask=function*(){yield 'save';throw error;};
 const task=createNativePettingCleanup(f.actor,f.world).updatePlanTask(f.gm,token);task.next();assert.throws(()=>task.next(),e=>e===error);
 assert.equal(token.field38,44);assert.equal(token.field44,20);assert.deepEqual(f.events,[]);
});

for(const failure of [false,true])test('empty goal generation waits before reading replacement active token '+(failure?'on failure':'until commit'),()=>{
 const f=fixture(),old=f.gm.field14[0],replacement=goal(7),intent={kind:'durable-save'},error={nativeCode:19};let calls=0;old.field4=-1;
 f.world.generatePettingGoalTask=function*(actor){assert.equal(actor,f.actor);calls++;yield intent;f.gm.field14[0]=replacement;};
 const task=createNativePettingCleanup(f.actor,f.world).updateGoalsTask(f.gm);assert.equal(task.next().value,intent);assert.equal(f.gm.field14[0],old);assert.deepEqual(f.events,[]);
 if(failure){assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.gm.field14[0],old);assert.deepEqual(f.events,[]);}else{assert.equal(task.next().done,true);assert.equal(f.gm.field14[0],replacement);assert.equal(f.events.at(-1)[1],107);}
 assert.equal(calls,1);
});

for(const failure of [false,true])test('completed goal pauses before processing the shifted queue '+(failure?'on failure':'until insertion returns'),()=>{
 const f=fixture(),intent={kind:'durable-save'},error={nativeCode:19},finished=f.gm.field14[0].field4;let calls=0;f.gm.field14[0].field34=5;
 f.world.maybeAddPettingPauseGoalTask=function*(owner,id){assert.equal(owner,f.actor);assert.equal(id,finished);calls++;yield intent;};
 const task=createNativePettingCleanup(f.actor,f.world).updateGoalsTask(f.gm);assert.equal(task.next().value,intent);assert.equal(calls,1);assert.equal(f.gm.field14[0].field4,20001);assert.equal(f.events.some(e=>Array.isArray(e)&&e[0]==='plan'),false);
 if(failure){assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.events.some(e=>Array.isArray(e)&&e[0]==='plan'),false);}else{assert.equal(task.next().done,true);assert.equal(f.events.at(-1)[1],101);}
 assert.equal(calls,1);assert.equal(f.gm.field14[0].field4,20001);
});
