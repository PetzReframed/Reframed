"""Check served startup modules and original STBL loading in a fresh browser."""

import argparse

from playwright.sync_api import sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        context = browser.new_context()
        try:
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(args.url.rstrip("/") + "/tests/renderer")
            result = page.evaluate(r"""async () => {
              const [namesModule, resourcesModule, memoryModule, stateModule, heapModule] = await Promise.all([
                import('/native-pet-state-names.js'), import('/native-state-name-resources.js'),
                import('/native-memory-destruction.js'), import('/native-pet-state.js'), import('/native-runtime-memory.js'),
                import('/native-pet-bootstrap.js'), import('/native-breed-dispatch.js'),
              ]);
              const check = (condition, message) => { if (!condition) throw new Error(message); };
              const provider = await resourcesModule.loadNativeStateNameResources();
              const progress = [];
              const heap = heapModule.createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
              const globals = { field518: provider.module };
              // The same size-agnostic heap owns both receiver bytes and global
              // handles. Production shell/world initialization remains separate.
              const world = {
                ...provider.hostServices,
                ...heap.hostServices,
                getShlGlobals: () => globals,
                updateInitGasGuage(value) { check(value === globals, 'progress owner'); progress.push(value); },
                freeRawMemoryObject: heap.hostServices.freeNativePetConstruction,
              };
              const outcomes = [];
              for (const [id, count] of [[3000, 2], [1000, 86]]) {
                const machine = stateModule.constructNativeStateMachine({});
                namesModule.createNativePetStateNames({}, world).load(machine, id, count);
                const names = heap.resolvePointer(machine.field38), indices = heap.resolvePointer(machine.field3c);
                check(names.fieldc === 0 && indices.fieldc === 0, 'balanced locks');
                check(names instanceof Uint8Array && indices instanceof Uint8Array, 'raw receiver allocations');
                const data = world.globalLock(names.field18), indexBytes = world.globalLock(indices.field18);
                const offsets = new DataView(indexBytes.buffer, indexBytes.byteOffset, indexBytes.byteLength);
                const name = index => {
                  const start = offsets.getUint32(index * 4, true), end = data.indexOf(0, start);
                  check(end >= start, 'terminated name');
                  return String.fromCharCode(...data.subarray(start, end));
                };
                outcomes.push({ id, count, bytes: data.length, first: name(0), last: name(count - 1) });
                world.globalUnlock(names.field18); world.globalUnlock(indices.field18);
                const destruction = memoryModule.createNativeMemoryDestruction(world);
                destruction.deleteMemory(names, 1); destruction.deleteMemory(indices, 1);
              }
              check(Object.values(heap.diagnostics()).every(value => value === 0), 'all shared heap owners released');
              check(progress.length === 4, 'four XMemory constructors');
              const [actors, pets, managers, areas, utilities] = await Promise.all([
                import('/native-actor-storage.js'), import('/native-pet-construction.js'),
                import('/native-oberon-construction.js'),
                import('/native-area-construction.js'), import('/native-pet-utility-sprites.js'),
                import('/native-shell-construction.js'), import('/native-stack-destruction.js'),
              ]);
              const runtimeWorld = { ...heap.hostServices, nextUnixTime: () => 123,
                nextRandom: () => 20, getNativeNullSprite: () => null, getPettingScene: () => null };
              const managerBytes = heap.registerStaticStorage(new Uint8Array(0x64).fill(0xa5));
              const manager = managers.createNativeOberonStorage(heap, managerBytes);
              managers.bindNativeOberonGlobals(runtimeWorld, manager);
              const managerOps = managers.createNativeOberonConstruction(runtimeWorld);
              managerOps.construct(manager);
              check(runtimeWorld.global66a820 === manager.field4.fieldc, 'current scene aliases manager');
              managerOps.destroy(manager);
              check(heap.diagnostics().heapAllocations === 0, 'manager releases four zero allocations');
              const actorBytes = runtimeWorld.allocateNativePetConstruction(0x4be4);
              const actor = actors.createNativeActorStorage(heap, actorBytes, 'pet');
              pets.createNativePetConstruction(actor, runtimeWorld).construct(1);
              const info = actor.execution.field4b64;
              check(info instanceof Uint8Array && info.length === 0x5bc88, 'native PetzInfo owner');
              check(heap.readPointer(actorBytes, 0x4b64) === info, 'actor resource pointer aliases bytes');
              check(info.field1414.field1e274.field118fc === 100, 'adult LnZ constructed and reset');
              check(info.field1414.field3c4e8.field11900 === 130, 'juvenile LnZ constructed and reset');
              const actorStorage = heap.diagnostics();
              managerOps.construct(manager);
              // Platform options and uninitialized native automatic storage are
              // explicit test inputs; all Crib/utility constructors are real.
              const shell = { field4fc: 3, field278: 0, flag2b: 0, field378: 0 };
              const options = new Map();
              Object.assign(runtimeWorld, {
                getScriptCallbackGlobals: () => shell,
                getNativeAreaConstructionScratch: () => new Uint8Array(0x34).fill(0x7d),
                readNativeHostOption(owner, key, cell) { if (options.has(key)) cell.field0 = options.get(key); },
                writeNativeHostOption(owner, key, cell) { options.set(key, cell.field0); },
                getReservedAlpoInitializationIds: () => ({ entries: [], count: 0 }),
                getAlpoInitializationRegistry: () => ({ get actors() { return manager.actors; },
                  get count() { return manager.actorCount; }, minimumId: 100 }),
                resolveReferenceLinkHead: (target, offset) => target.execution[`field${offset.toString(16)}`],
              });
              const crib = areas.createNativeAreaConstruction(runtimeWorld).createCrib();
              utilities.createNativePetUtilitySprites(actor, runtimeWorld).setup();
              check(manager.sceneReferences[0].fieldc === crib, 'constructed Crib registered');
              check(runtimeWorld.global66a820 === null, 'hidden Crib does not become current scene');
              check(manager.actorCount === 3, 'three actual utility actors');
              const utilityIds = manager.actors.slice(0, 3).map((utility, index) => {
                check(heap.pointerWords(crib.field110)[index] === utility, 'Crib holds same actor owner');
                check(actor.execution[`field${(0x4ad0 + index * 16).toString(16)}`].fieldc === utility,
                  'pet intrusive reference holds utility owner');
                return utility.execution.field3694;
              });
              check(heap.stackDiagnostics().frames === 0, 'native construction stack frames released');
              // Actor destruction remains separate work. This isolated browser
              // context ends with a live constructed actor, not simulated cleanup.
              return { outcomes, resources: provider.diagnostics(), actorStorage, utilityIds };
            }""")
            assert result["outcomes"] == [
                {"id": 3000, "count": 2, "bytes": 1125,
                 "first": "++++++++++eCatGS_NOTASTATE", "last": "++++++++++eCatGS_attacking"},
                {"id": 1000, "count": 86, "bytes": 2249,
                 "first": "eCatState_NOTASTATE", "last": "eCatState_jumpInFunnel"},
            ], result
            assert result["resources"] == {
                "sourceBytes": 3374, "resources": 2, "loads": 2, "releases": 2, "outstandingLoads": 0,
            }, result
            assert result["actorStorage"] == {
                "heapAllocations": 1589, "globalAllocations": 0,
                "globalLocks": 0, "allocatedBytes": 403800,
            }, result
            assert result["utilityIds"] == [4000, 4001, 4002], result
            assert not errors, "\n".join(errors)
            print("PASS: startup module graph, original STBL 3000/1000, shared memory release, Oberon, PetSprite/PetzInfo/LnZ, actual Crib and three utility actors")
        finally:
            context.close()
            browser.close()


if __name__ == "__main__":
    main()
