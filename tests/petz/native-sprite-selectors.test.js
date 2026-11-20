import { createNativeSpriteSelectors } from "/petz/native-sprite-selectors.js";

export default async function (test, equal, assert) {
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `${text}: ${message}`);
  };
  const fixture = () => {
    const actor = { execution: { field3cdc: null }, scriptReferences: { nodes: {} } };
    const nodes = actor.scriptReferences.nodes, events = [];
    const sprites = { a: { field3694: 100 }, b: { field3694: 101 },
      cursor: { field3694: 1 }, case: { field3694: 2 } };
    for (const name of Object.keys(sprites)) {
      nodes[`head:${name}`] = { field4: `head:${name}`, field8: `head:${name}` };
    }
    const registry = { entries: ["a", "b"], count: 2 };
    const observation = { candidates: ["a", "b"], success: true, busy: {}, pet: true };
    let next = 0, api, lastArray;
    const detach = id => {
      const node = nodes[id];
      if (node.field4 === id) return;
      nodes[node.field4].field8 = node.field8;
      nodes[node.field8].field4 = node.field4;
      node.field8 = id; node.field4 = id;
      events.push(`detach:${id}`);
    };
    const world = {
      allocateScriptTemporaryReference(value, purpose) {
        assert(this === world); assert(value === actor);
        const id = `${purpose}:${next++}`;
        nodes[id] = { field4: id, field8: id, fieldc: null };
        events.push(`allocate:${id}`);
        return id;
      },
      readScriptReference(value, id) { assert(value === actor); return nodes[id].fieldc; },
      assignScriptReference(value, id, target) {
        assert(value === actor);
        const node = nodes[id];
        if (node.fieldc === target) return;
        detach(id);
        node.fieldc = target;
        events.push(`store:${id}:${target}`);
        if (target !== null) {
          const head = `head:${target}`, previous = nodes[head].field4;
          node.field4 = previous; nodes[previous].field8 = id;
          node.field8 = head; nodes[head].field4 = id;
          events.push(`attach:${id}:${target}`);
        }
      },
      releaseScriptTemporaryReference(value, id, destruct) {
        assert(value === actor);
        if (destruct) detach(id);
        else { equal(nodes[id].field4, id); equal(nodes[id].fieldc, null); }
        events.push(`${destruct ? "destroy" : "retire"}:${id}`);
        delete nodes[id];
      },
      allocateScriptCandidateArray(value) {
        assert(value === actor); events.push("allocate-array:0");
        lastArray = { entries: [], count: 0 };
        return lastArray;
      },
      enumerateSuitablePetCandidates(value, array, chrz) {
        assert(value === actor); assert(array === lastArray); equal(chrz, -1);
        events.push("virtual420");
        array.entries = observation.candidates.map(target => {
          const id = world.allocateScriptTemporaryReference(actor, "candidate");
          world.assignScriptReference(actor, id, target);
          return id;
        });
        array.count = array.entries.length;
        return observation.success;
      },
      freeScriptCandidateArray(value, array, clearPointer) {
        assert(value === actor); assert(array === lastArray);
        events.push(`free-array:${clearPointer}`);
        for (const id of array.entries) assert(!nodes[id]);
        if (clearPointer) array.entries = null;
      },
      getOtherSuitablePet(value, id, chrz) {
        assert(value === actor); equal(chrz, -1); events.push("virtual424");
        return api.getOtherSuitablePet(id, chrz);
      },
      isScriptSpritePet(value, target) {
        assert(value === actor); events.push(`pet:${target}`); return observation.pet;
      },
      isScriptSpriteBusy(value, target) {
        assert(value === actor); events.push(`busy:${target}`);
        return observation.busy[target] ?? false;
      },
      getCursorSprite(value) { assert(value === actor); events.push("cursor"); return "cursor"; },
      getCaseSprite(value) { assert(value === actor); events.push("case"); return "case"; },
      getScriptSpriteRegistry(value) { assert(value === actor); return registry; },
      getScriptSprite(value, target) { assert(value === actor); return sprites[target]; },
    };
    api = createNativeSpriteSelectors(actor, world);
    const balanced = () => {
      for (const [id, node] of Object.entries(nodes)) {
        assert(id.startsWith("head:"));
        equal(node.field4, id); equal(node.field8, id);
      }
      assert(actor.scriptReferences.nodes === nodes);
    };
    const output = target => {
      const id = world.allocateScriptTemporaryReference(actor, "output");
      world.assignScriptReference(actor, id, target);
      return id;
    };
    return { actor, nodes, world, events, sprites, registry, observation, api, balanced, output };
  };

  await test("Native selector exposes lazy factory and requires actual ownership callbacks", () => {
    equal(Object.keys(createNativeSpriteSelectors()).sort(),
      ["getOtherSuitablePet", "getSpritePtrFromGenericType"]);
    fails(() => createNativeSpriteSelectors().getSpritePtrFromGenericType(0),
      "allocateScriptTemporaryReference");
  });
  await test("Negative and unknown tokens return NULL without singleton or virtual calls", () => {
    for (const token of [-0x80000000, -1, 0, 4, 6, 7, 99]) {
      const f = fixture();
      equal(f.api.getSpritePtrFromGenericType(token), null);
      equal(f.events, ["allocate:generic:0", "retire:generic:0"]); f.balanced();
    }
  });
  await test("Cursor selector destroys its outer local without attaching cursor", () => {
    const f = fixture();
    equal(f.api.getSpritePtrFromGenericType(1), "cursor");
    equal(f.events, ["allocate:generic:0", "cursor", "destroy:generic:0"]); f.balanced();
  });
  await test("Case selector constructs attaches reads and detaches returned smart reference", () => {
    const f = fixture();
    equal(f.api.getSpritePtrFromGenericType(2), "case");
    equal(f.events, ["allocate:generic:0", "allocate:case:1", "case", "store:case:1:case",
      "attach:case:1:case", "detach:case:1", "destroy:case:1", "destroy:generic:0"]);
    f.balanced();
  });
  await test("NULL singletons preserve empty references", () => {
    for (const token of [1, 2]) {
      const f = fixture();
      f.world.getCursorSprite = f.world.getCaseSprite = () => null;
      equal(f.api.getSpritePtrFromGenericType(token), null); f.balanced();
      assert(!f.events.some(event => event.startsWith("attach:")));
    }
  });
  await test("Registry compares low words and returns first match", () => {
    for (const [stored, token] of [[100, 100], [-1, 65535], [65535, 131071],
      [-32768, 32768], [0x12340064, 100]]) {
      const f = fixture(); f.sprites.a.field3694 = stored; f.sprites.b.field3694 = stored;
      equal(f.api.getSpritePtrFromGenericType(token), "a"); f.balanced();
    }
  });
  await test("Registry negative or zero count does not read pointer", () => {
    for (const count of [-1, 0]) {
      const f = fixture(); f.registry.count = count;
      Object.defineProperty(f.registry, "entries", { get() { throw Error("pointer read"); } });
      equal(f.api.getSpritePtrFromGenericType(100), null); f.balanced();
    }
  });
  await test("Registry captures count then pointer and retains both across sprite reads", () => {
    const f = fixture(), order = [], captured = ["a", "b"];
    Object.defineProperties(f.registry, {
      count: { get() { order.push("count"); return 2; }, configurable: true },
      entries: { get() { order.push("entries"); return captured; }, configurable: true },
    });
    f.world.getScriptSprite = (value, target) => {
      order.push(target);
      Object.defineProperties(f.registry, {
        count: { value: 0, configurable: true }, entries: { value: [], configurable: true },
      });
      return f.sprites[target];
    };
    equal(f.api.getSpritePtrFromGenericType(101), "b");
    equal(order, ["count", "entries", "a", "b"]); f.balanced();
  });
  await test("Registry match reloads the captured slot instead of cached candidate key", () => {
    const f = fixture();
    f.world.getScriptSprite = () => { f.registry.entries[0] = "b"; return f.sprites.a; };
    equal(f.api.getSpritePtrFromGenericType(100), "b"); f.balanced();
  });
  await test("Selector3 invokes virtual424, uses result byte, and captures pointer before destruction", () => {
    for (const result of [0, 1, 255]) {
      const f = fixture();
      f.world.getOtherSuitablePet = (value, id, chrz) => {
        assert(value === f.actor); equal(chrz, -1);
        f.world.assignScriptReference(value, id, "b"); return result;
      };
      equal(f.api.getSpritePtrFromGenericType(3), result ? "b" : null); f.balanced();
    }
  });
  await test("Peer chooses first nonbusy candidate and destroys all array elements in order", () => {
    const f = fixture(); f.observation.busy.a = true;
    equal(f.api.getSpritePtrFromGenericType(3), "b");
    equal(f.events.filter(event => event.startsWith("busy:")), ["busy:a", "busy:b"]);
    equal(f.events.filter(event => /^(destroy|free-array)/.test(event)),
      ["destroy:candidate:1", "destroy:candidate:2", "free-array:false", "destroy:generic:0"]);
    f.balanced();
  });
  await test("Preferred valid peer wins without candidate membership or busy check", () => {
    const f = fixture(); f.actor.execution.field3cdc = "case";
    equal(f.api.getSpritePtrFromGenericType(3), "case");
    assert(!f.events.some(event => event.startsWith("busy:")));
    assert(f.events.includes("free-array:true")); f.balanced();
  });
  await test("Preferred pointer reload follows virtual10 mutation, even to NULL", () => {
    for (const replacement of ["b", null]) {
      const f = fixture(); f.actor.execution.field3cdc = "a";
      f.world.isScriptSpritePet = () => {
        f.actor.execution.field3cdc = replacement; return true;
      };
      const id = f.output(null);
      equal(f.api.getOtherSuitablePet(id, 123456), true);
      equal(f.world.readScriptReference(f.actor, id), replacement);
      f.world.releaseScriptTemporaryReference(f.actor, id, true); f.balanced();
    }
  });
  await test("Invalid preferred virtual10 falls through to candidates", () => {
    const f = fixture(); f.actor.execution.field3cdc = "case"; f.observation.pet = false;
    equal(f.api.getSpritePtrFromGenericType(3), "a");
    equal(f.events.filter(event => /^(pet|busy):/.test(event)), ["pet:case", "busy:a"]);
    f.balanced();
  });
  await test("False enumeration skips preferred and still destroys constructed candidate refs", () => {
    const f = fixture(); f.observation.success = false; f.actor.execution.field3cdc = "case";
    const id = f.output("b");
    equal(f.api.getOtherSuitablePet(id), false); equal(f.nodes[id].fieldc, null);
    assert(!f.events.some(event => /^(pet|busy):/.test(event)));
    assert(f.events.includes("destroy:peer-empty:3"));
    assert(f.events.indexOf("destroy:peer-empty:3") < f.events.indexOf("destroy:candidate:1"));
    f.world.releaseScriptTemporaryReference(f.actor, id, true); f.balanced();
  });
  await test("All busy and empty successful lists clear existing output", () => {
    for (const candidates of [[], ["a", "b"]]) {
      const f = fixture(); f.observation.candidates = candidates;
      f.observation.busy = { a: true, b: true };
      const id = f.output("case");
      equal(f.api.getOtherSuitablePet(id), false); equal(f.nodes[id].fieldc, null);
      assert(f.events.includes("free-array:false"));
      f.world.releaseScriptTemporaryReference(f.actor, id, true); f.balanced();
    }
  });
  await test("Same-target assignment preserves existing output link identity", () => {
    const f = fixture(), id = f.output("a"), node = f.nodes[id];
    equal(f.api.getOtherSuitablePet(id), true);
    assert(f.nodes[id] === node);
    equal(f.events.filter(event => event === `attach:${id}:a`).length, 1);
    assert(!f.events.includes(`detach:${id}`));
    f.world.releaseScriptTemporaryReference(f.actor, id, true); f.balanced();
  });
  await test("Nonbusy predicate can change current element target before output reload", () => {
    const f = fixture();
    f.world.isScriptSpriteBusy = () => {
      f.world.assignScriptReference(f.actor, "candidate:1", "case"); return false;
    };
    equal(f.api.getSpritePtrFromGenericType(3), "case"); f.balanced();
  });
  await test("Busy predicate reloads live count and array pointer", () => {
    const f = fixture(), enumerate = f.world.enumerateSuitablePetCandidates;
    let array;
    f.world.enumerateSuitablePetCandidates = (value, list, chrz) => {
      array = list; return enumerate(value, list, chrz);
    };
    f.world.isScriptSpriteBusy = (value, target) => {
      if (target === "a") {
        const id = f.world.allocateScriptTemporaryReference(value, "extra");
        f.world.assignScriptReference(value, id, "case");
        array.entries = [...array.entries, id]; array.count = 3;
      }
      return target !== "case";
    };
    equal(f.api.getSpritePtrFromGenericType(3), "case"); f.balanced();
  });
  await test("Array destruction captures count and buffer but free observes live pointer", () => {
    const f = fixture(), enumerate = f.world.enumerateSuitablePetCandidates;
    let array, old;
    f.world.enumerateSuitablePetCandidates = (value, list, chrz) => {
      array = list; const result = enumerate(value, list, chrz); old = list.entries; return result;
    };
    const release = f.world.releaseScriptTemporaryReference;
    f.world.releaseScriptTemporaryReference = (value, id, destruct) => {
      release(value, id, destruct);
      if (id === "candidate:1") { array.entries = []; array.count = 0; }
    };
    const free = f.world.freeScriptCandidateArray;
    f.world.freeScriptCandidateArray = (value, list, clear) => {
      assert(list.entries !== old); assert(!f.nodes[old[1]]); free(value, list, clear);
    };
    equal(f.api.getSpritePtrFromGenericType(3), "a"); f.balanced();
  });
  await test("Missing predicate fails after array construction and unwinds actual links", () => {
    const f = fixture(); delete f.world.isScriptSpriteBusy;
    fails(() => f.api.getSpritePtrFromGenericType(3), "isScriptSpriteBusy"); f.balanced();
    assert(f.events.includes("destroy:candidate:2"));
  });
  await test("Invalid token and asynchronous callbacks are rejected rather than normalized", () => {
    const f = fixture();
    for (const token of [undefined, 1.5, 0x80000000, "3"]) {
      fails(() => f.api.getSpritePtrFromGenericType(token), "signed i32 sprite token");
    }
    equal(f.events, []);
    f.world.getCursorSprite = () => Promise.resolve("cursor");
    fails(() => f.api.getSpritePtrFromGenericType(1), "synchronous getCursorSprite"); f.balanced();
  });
}
