import { createNativeSpeciesPoseMods } from "/petz/native-species-pose-mods.js";

export default async function runNativeSpeciesPoseModsTests(test, equal, assert) {
  const fixture = species => {
    const calls = [], actor = {}, frame = {}, node = { fieldc: { field184: { field18: species } } };
    const world = { getRawFrameNode: (received, key) => {
      equal(received, actor); equal(key, "base"); return node;
    } };
    for (const name of ["extendCatLegs", "extendDogLegs"]) world[name] = (received, key, output, fore, hind) => {
      equal(received, actor); equal(output, frame); calls.push({ name, key, fore, hind });
    };
    return { calls, node, world, frame, api: createNativeSpeciesPoseMods(actor, world) };
  };
  for (const [species, name] of [[1, "extendCatLegs"], [2, "extendDogLegs"]]) {
    await test(`native species pose dispatch ${species} routes signed extension arguments`, () => {
      const f = fixture(species);
      f.api.apply("base", f.frame, { field1c: -2147483648, field20: 2147483647 });
      equal(f.calls, [{ name, key: "base", fore: -2147483648, hind: 2147483647 }]);
    });
    await test(`native species pose dispatch ${species} skips both-zero extensions`, () => {
      const f = fixture(species); delete f.world[name];
      f.api.apply("base", null, { field1c: 0, field20: 0 });
      equal(f.calls, []);
    });
    await test(`native species pose dispatch ${species} rereads the second argument after its gate`, () => {
      const f = fixture(species); let reads = 0;
      f.api.apply("base", f.frame, { field1c: 0, get field20() { return ++reads; } });
      equal(f.calls, [{ name, key: "base", fore: 0, hind: 2 }]); equal(reads, 2);
    });
    await test(`native species pose dispatch ${species} captures the first argument once`, () => {
      const f = fixture(species); let reads = 0;
      f.api.apply("base", f.frame, { get field1c() { return ++reads; }, field20: -4 });
      equal(f.calls, [{ name, key: "base", fore: 1, hind: -4 }]); equal(reads, 1);
    });
  }
  await test("native species pose dispatch ignores unsupported species without reading BallState", () => {
    const f = fixture(0); f.api.apply("base", null, null); equal(f.calls, []);
  });
  await test("native species pose dispatch takes species from the owner, not the receiver parameters", () => {
    const f = fixture(2); f.node.field184 = { field18: 1 };
    f.api.apply("base", f.frame, { field1c: 1, field20: 0 });
    equal(f.calls[0].name, "extendDogLegs");
  });
  await test("native species pose dispatch rejects missing callbacks and asynchronous mutations explicitly", () => {
    const f = fixture(1);
    const reject = action => {
      let message = "";
      try { action(); } catch (cause) { message = cause.message; }
      assert(message.startsWith("Native species pose modifiers requires"), message || "Expected error");
    };
    delete f.world.extendCatLegs;
    reject(() => f.api.apply("base", f.frame, { field1c: 1, field20: 0 }));
    f.world.extendCatLegs = () => Promise.resolve();
    reject(() => f.api.apply("base", f.frame, { field1c: 1, field20: 0 }));
    reject(() => f.api.apply("base", f.frame, { field1c: 1.5, field20: 0 }));
  });
}
